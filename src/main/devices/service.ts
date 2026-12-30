import { createHash } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { DevicesPreview, DevicesView } from '../../shared/api'
import { fromBase64, newCode, normalizeCode, openBytes, pairingFrom, randomHex, randomKey, sealBytes, sha256Hex, toBase64 } from '../../shared/mobile/crypto'
import { linkContext, PAIRING_MS } from '../../shared/mobile/protocol'
import { DEVICE_CODE_LENGTH, deviceContext, MAX_DATA_BYTES, MAX_LINKED, mediaContext, type DeviceInvite, type MediaSlot } from '../../shared/devices/protocol'
import type { Db } from '../db/database'
import type { Cipher, SecretStore } from '../secrets'
import type { Access, DeviceClient, Refusal, RemoteDevice, Stored } from './client'
import { exportPrefs, heldMedia, looksShared, mergePrefs, originOf, placeMedia, shareLooks, undoPrefs, wantedMedia, type MediaFiles, type PrefsContext } from './prefs'
import { DATA_VERSION, exportData, importData, previewImport, undoImports, type DeviceData, type DeviceKind } from './merge'

const FILE = 'aparelhos.bin'
/** troca normal, depois de falhar a rede, e o mínimo entre trocas pedidas ao acordar ou ao voltar à janela */
const EVERY_MS = 5 * 60_000
const RETRY_MS = 60_000
const SOON_MS = 30_000
/** sem novidades, envia na mesma de vez em quando, para o servidor não apagar a conta (90 dias sem uso) */
const KEEP_ALIVE_MS = 30 * 86_400_000
/** IV e etiqueta do AES-GCM */
const SEAL_BYTES = 28
/** o que se aceita depois de descomprimir */
const MAX_PLAIN_BYTES = 200 * 1024 * 1024

/** muda quando se passa a juntar mais coisas: os dados já lidos por uma versão antiga leem-se outra vez */
const READER = 4

/** steam = tem a conta Steam ligada */
interface Other { name: string; kind: DeviceKind; version: number; reader?: number; steam?: boolean }
interface Link {
  account: string
  token: string
  /** chave da conta, em base64 */
  key: string
  /** os outros aparelhos: nome e a última versão já junta */
  others: Record<string, Other>
  sentHash: string
  sentAt: number
  syncedAt: number | null
}
/** Guardado cifrado (safeStorage), como a chave da Steam. O id não muda ao desligar, para nada se contar duas vezes ao voltar a ligar. */
interface State { id: string; link: Link | null }

export interface DeviceDeps {
  db: Db
  store: SecretStore
  cipher: Cipher
  client: DeviceClient
  me: { name: string; kind: DeviceKind }
  /** cópia de segurança antes de juntar um aparelho novo; lança se não ficar boa */
  backup(): void
  now(): number
  log(...args: unknown[]): void
  /** imagens do perfil e som dos avisos */
  media?: MediaFiles
  /** entraram ou saíram dados; look = mudou também a aparência ou os avisos */
  changed(look?: boolean): void
}

/** Comprime até max bytes. Se não couber, os jogos com mais conquistas por fazer deixam de levar a lista toda. */
export function packData(data: DeviceData, max: number): Uint8Array<ArrayBuffer> {
  const pack = (d: DeviceData): Uint8Array<ArrayBuffer> => new Uint8Array(gzipSync(JSON.stringify(d)))
  let out = pack(data)
  if (out.length <= max) return out
  const bySize = [...data.games].sort((a, b) => b.achievements.length - a.achievements.length)
  for (let n = 16; ; n *= 4) {
    const cut = new Set(bySize.slice(0, n))
    out = pack({ ...data, games: data.games.map((g) => (cut.has(g) ? { ...g, partial: true as const, achievements: g.achievements.filter((a) => a.unlock) } : g)) })
    if (out.length <= max) return out
    if (n >= bySize.length) throw new Error('O histórico deste aparelho é grande demais para enviar')
  }
}

class NewerVersion extends Error {}
/** o pedido falhou; os outros erros são dos dados */
class NoAnswer extends Error {}

/** O mesmo Ourox em vários aparelhos: liga-os por um código e troca o histórico, cifrado, pelo servidor. */
export class DeviceService {
  private state: State | null
  private seen: RemoteDevice[] = []
  private pairing: { id: string; code: string; until: number; known: Set<string> } | null = null
  /** código já lido: a ligação só fica guardada depois do sim */
  private pending: { link: Link; from: { id: string; version: number; data: DeviceData }[]; preview: DevicesPreview } | null = null
  /** código já trocado pelo acesso (só serve uma vez): se a rede falhar a seguir, escrevê-lo outra vez continua daqui */
  private claimed: { code: string; link: Link } | null = null
  private triedAt = Number.NEGATIVE_INFINITY
  private problem: DevicesView['problem'] = null
  /** ligação aberta ao servidor, que avisa quando outro aparelho envia alguma coisa */
  private ear: { account: string; close(): void } | null = null
  private newsWaiting = false
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly deps: DeviceDeps) {
    this.state = this.load()
  }

  view(): DevicesView {
    const link = this.state?.link ?? null
    const p = this.pairing && this.pairing.until > this.deps.now() ? this.pairing : null
    const ids = new Set([...Object.keys(link?.others ?? {}), ...this.seen.map((d) => d.id)])
    ids.delete(this.state?.id ?? '')
    return {
      available: this.available(),
      linked: link !== null,
      sameLook: looksShared(this.deps.db),
      devices: link === null ? [] : [...ids].map((id) => {
        const o = link.others[id]
        const version = this.seen.find((d) => d.id === id)?.version ?? o?.version ?? 0
        return { id, name: o?.name ?? null, kind: o?.kind ?? null, sentAt: version || null }
      }),
      full: ids.size + 1 >= MAX_LINKED,
      pairing: p ? { code: p.code, until: p.until } : null,
      preview: this.pending?.preview ?? null,
      syncedAt: link?.syncedAt ?? null,
      problem: this.problem
    }
  }

  /** O aparelho de onde vêm os dados da Steam quando este não tem a conta: só quem a tem envia o nome dela. */
  steamFrom(): string | null {
    return Object.values(this.state?.link?.others ?? {}).find((o) => o.steam)?.name ?? null
  }

  /** Nome de cada um dos outros aparelhos ligados, pelo id. */
  names(): Map<string, string> {
    return new Map(Object.entries(this.state?.link?.others ?? {}).map(([id, o]) => [id, o.name]))
  }

  /** Mostra um código para escrever no outro aparelho. O primeiro cria a conta. */
  startPairing(): Promise<DevicesView> {
    return this.serial(async () => {
      if (!this.available()) return
      await this.dropPairing()
      await this.dropPending()
      const fresh = !this.state?.link
      const s = this.identity()
      const link = (s.link ??= { account: randomHex(16), token: randomHex(32), key: toBase64(randomKey()), others: {}, sentHash: '', sentAt: 0, syncedAt: null })
      this.problem = null
      // o outro aparelho tem de encontrar já o histórico deste
      if (await this.exchange()) {
        const token = randomHex(32)
        const invited = await this.deps.client.invite(this.access(link), await sha256Hex(token))
        if (invited.ok) {
          const code = newCode(DEVICE_CODE_LENGTH)
          const keys = await pairingFrom(code)
          const invite: DeviceInvite = { kind: 'aparelho', account: link.account, token, key: link.key }
          const sealed = toBase64(await sealBytes(keys.key, new TextEncoder().encode(JSON.stringify(invite)), linkContext(keys.id)))
          if (await this.deps.client.offer(keys.id, sealed)) {
            this.pairing = { id: keys.id, code, until: this.deps.now() + PAIRING_MS, known: new Set(this.seen.map((d) => d.id)) }
            return
          }
          this.problem = 'rede'
        } else this.refused(invited.why)
      }
      if (fresh && this.state?.link === link) {
        s.link = null
        this.save()
      }
    })
  }

  cancelPairing(): Promise<DevicesView> {
    return this.serial(async () => {
      await this.dropPairing()
      await this.leaveIfAlone()
    })
  }

  /** Lê o código do outro aparelho e mostra o que vai mudar. Ainda não mexe em nada. */
  enterCode(raw: string): Promise<DevicesView> {
    return this.serial(async () => {
      if (!this.available() || this.state?.link) return
      await this.dropPending()
      this.problem = null
      const code = normalizeCode(raw, DEVICE_CODE_LENGTH)
      if (!code) { this.problem = 'codigo'; return }
      if (this.claimed?.code !== code) {
        await this.dropClaimed()
        const keys = await pairingFrom(code)
        const got = await this.deps.client.claim(keys.id)
        if (!got.ok) { this.problem = 'rede'; return }
        const invite = got.value === null ? null : await this.readInvite(keys.key, keys.id, got.value)
        if (!invite) { this.problem = 'codigo'; return }
        this.claimed = { code, link: { account: invite.account, token: invite.token, key: invite.key, others: {}, sentHash: '', sentAt: 0, syncedAt: null } }
      }
      const { link } = this.claimed
      const { id } = this.identity()
      const list = await this.deps.client.list(this.access(link))
      if (!list.ok) {
        if (list.why !== 'rede') this.claimed = null
        this.refused(list.why)
        return
      }
      try {
        const { from, error } = await this.fetchNew(link, list.value.devices)
        if (error) throw error
        this.seen = list.value.devices
        const { games, sessions, seconds, unlocks, appUnlocks, levelNow, levelAfter } = previewImport(this.deps.db, id, from, this.nowSec())
        this.pending = { link, from, preview: { from: from.map((f) => f.data.name), games, sessions, seconds, unlocks, appUnlocks, levelNow, levelAfter } }
        this.claimed = null
      } catch (e) {
        this.failed(e)
        if (!(e instanceof NoAnswer)) await this.dropClaimed()
      }
    })
  }

  /** O sim: guarda uma cópia, junta e envia o que este tem. */
  confirm(): Promise<DevicesView> {
    return this.serial(async () => {
      const p = this.pending
      if (!p) return
      this.problem = null
      try {
        if (this.merge(p.link, p.from) === null) return
      } catch (e) {
        this.failed(e)
        return
      }
      this.pending = null
      this.identity().link = p.link
      this.save()
      this.deps.changed(true)
      await this.exchange()
    })
  }

  cancelLink(): Promise<DevicesView> {
    return this.serial(async () => {
      this.problem = null
      await this.dropPending()
      await this.dropClaimed()
    })
  }

  /** O jogador mudou alguma coisa: guarda já a hora, porque a troca pode ser só daqui a dias, quando houver rede. */
  noticeChanges(): void {
    if (!this.state?.link) return
    try {
      exportPrefs(this.prefs())
    } catch (e) {
      this.deps.log('Aparelhos: não deu para ver o que mudou', e)
    }
  }

  /** De minuto a minuto: troca de 5 em 5, ou logo no seguinte se a última falhou. */
  async tick(): Promise<void> {
    this.listen()
    const wait = this.problem === 'rede' ? RETRY_MS : EVERY_MS
    if (this.state?.link && this.deps.now() - this.triedAt >= wait) await this.sync()
  }

  /** O aparelho acordou ou voltou-se à janela: troca já, se não o fez há instantes. */
  async soon(): Promise<void> {
    if (this.state?.link && (this.problem === 'rede' || this.deps.now() - this.triedAt >= SOON_MS)) await this.sync()
  }

  /** Recebe o que os outros têm de novo e envia o que mudou neste. */
  sync(): Promise<DevicesView> {
    return this.serial(async () => {
      if (!this.state?.link) return
      if (this.pairing && this.pairing.until <= this.deps.now()) this.pairing = null
      const together = Object.keys(this.state.link.others).length > 0
      const ok = await this.exchange()
      // o código já foi lido: há um aparelho que não estava
      if (this.pairing && this.seen.some((d) => !this.pairing?.known.has(d.id))) this.pairing = null
      if (!ok || this.pairing) return
      await this.leaveIfAlone()
      // os outros desligaram-se: a conta acabou
      if (together && !this.state.link) {
        this.problem = 'removido'
        this.deps.changed()
      }
    })
  }

  /** Desliga este aparelho. Com undo, sai também o que veio dos outros. */
  unlink(undo: boolean): Promise<DevicesView> {
    return this.serial(async () => {
      const s = this.state
      if (!s?.link) return
      this.problem = null
      await this.dropPairing()
      if (undo) {
        try {
          this.deps.backup()
          undoPrefs(this.prefs())
          undoImports(this.deps.db, this.nowSec())
        } catch (e) {
          this.deps.log('Aparelhos: não deu para desfazer', e)
          this.problem = 'copia'
          return
        }
      }
      // sem rede, os dados cifrados deste aparelho saem do servidor ao fim de 90 dias, ou quando outro o tirar
      await this.deps.client.remove(this.access(s.link), s.id)
      s.link = null
      this.seen = []
      this.save()
      this.deps.changed(undo)
    })
  }

  /** A aparência e os avisos iguais aos dos outros aparelhos, ou só deste. */
  setSameLook(on: boolean): Promise<DevicesView> {
    return this.serial(async () => {
      shareLooks(this.prefs(), on)
      if (!on || !this.state?.link) return
      // os dados já lidos dos outros leem-se outra vez, para vir a aparência deles
      for (const o of Object.values(this.state.link.others)) delete o.reader
      await this.exchange()
    })
  }

  /** Tira outro aparelho da conta. O que ele já enviou fica. */
  remove(id: string): Promise<DevicesView> {
    return this.serial(async () => {
      const link = this.state?.link
      if (!link || id === this.state?.id) return
      const r = await this.deps.client.remove(this.access(link), id)
      if (!r.ok) { this.refused(r.why); return }
      this.problem = null
      delete link.others[id]
      this.seen = this.seen.filter((d) => d.id !== id)
      this.save()
    })
  }

  // ---------- por dentro ----------

  /** Um pedido de cada vez. */
  private async serial(job: () => Promise<void>): Promise<DevicesView> {
    const run = this.queue.then(job)
    this.queue = run.catch(() => undefined)
    await run
    this.listen()
    return this.view()
  }

  /** Enquanto houver ligação a outro aparelho, está à escuta; se cair, volta a tentar no minuto seguinte. */
  private listen(): void {
    const link = this.state?.link ?? null
    if (this.ear && this.ear.account !== link?.account) {
      this.ear.close()
      this.ear = null
    }
    if (!link || this.ear || !this.deps.client.listen) return
    const ear = { account: link.account, close: (): void => undefined }
    this.ear = ear
    ear.close = this.deps.client.listen(this.access(link), {
      news: () => this.heardNews(),
      closed: () => { if (this.ear === ear) this.ear = null }
    }).close
  }

  /** Vários avisos seguidos dão uma só troca. */
  private heardNews(): void {
    if (this.newsWaiting) return
    this.newsWaiting = true
    void this.serial(async () => {
      this.newsWaiting = false
      await this.exchange()
    }).catch((e) => this.deps.log('Aparelhos: troca falhou', e))
  }

  private available(): boolean {
    return this.deps.cipher.isAvailable() && this.deps.store.isAvailable()
  }
  private nowSec(): number {
    return Math.floor(this.deps.now() / 1000)
  }
  private prefs(): PrefsContext {
    const { db, media, me } = this.deps
    return { db, media, me: originOf(me.kind, this.identity().id), nowMs: this.deps.now() }
  }
  private identity(): State {
    return (this.state ??= { id: randomHex(8), link: null })
  }
  private access(link: Link): Access {
    return { account: link.account, token: link.token, device: this.identity().id }
  }

  private async exchange(): Promise<boolean> {
    const link = this.state?.link
    if (!link) return false
    this.triedAt = this.deps.now()
    this.noticeChanges()
    try {
      let missed: unknown = null
      const list = await this.deps.client.list(this.access(link))
      // a conta ainda não existe (ou apagou-se por falta de uso): o envio cria-a
      if (!list.ok && list.why !== 'conta') { this.refused(list.why); return false }
      if (list.ok) {
        this.seen = list.value.devices
        const { from, error } = await this.fetchNew(link, list.value.devices)
        missed = error
        if (from.length > 0) {
          const look = this.merge(link, from)
          if (look === null) return false
          this.save()
          this.deps.changed(look)
        }
        if (!missed) await this.tradeFiles(link, list.value.files)
        const live = new Set(list.value.devices.map((d) => d.id))
        for (const id of Object.keys(link.others)) if (!live.has(id)) delete link.others[id]
      }
      const now = this.deps.now()
      const data: DeviceData = { ...exportData(this.deps.db, this.deps.me), prefs: exportPrefs(this.prefs()) }
      const hash = createHash('sha256').update(JSON.stringify(data)).digest('hex')
      if (!list.ok || hash !== link.sentHash || now - link.sentAt >= KEEP_ALIVE_MS) {
        const sealed = await sealBytes(fromBase64(link.key), packData(data, MAX_DATA_BYTES - SEAL_BYTES), deviceContext(link.account, this.identity().id))
        const sent = await this.deps.client.send(this.access(link), sealed)
        if (!sent.ok) { this.refused(sent.why); return false }
        Object.assign(link, { sentHash: hash, sentAt: now })
      }
      // um aparelho que não se conseguiu ler não impede a troca com os outros
      if (missed) {
        this.save()
        this.failed(missed)
        return false
      }
      link.syncedAt = now
      this.problem = null
      this.save()
      return true
    } catch (e) {
      this.failed(e)
      return false
    }
  }

  /** Os dados dos outros aparelhos que mudaram desde a última vez, e o que correu mal com os que faltam. */
  private async fetchNew(link: Link, list: RemoteDevice[]): Promise<{ from: { id: string; version: number; data: DeviceData }[]; error: unknown }> {
    const from: { id: string; version: number; data: DeviceData }[] = []
    let error: unknown = null
    for (const d of list) {
      if (d.id === this.state?.id || d.version === 0) continue
      const known = link.others[d.id]
      if (known?.version === d.version && known.reader === READER) continue
      try {
        const r = await this.deps.client.read(this.access(link), d.id)
        if (!r.ok) throw new NoAnswer(`o servidor não deu os dados (${r.why})`)
        const plain = await openBytes(fromBase64(link.key), r.value, deviceContext(link.account, d.id))
        const data = JSON.parse(gunzipSync(plain, { maxOutputLength: MAX_PLAIN_BYTES }).toString()) as DeviceData
        if (data.v > DATA_VERSION) throw new NewerVersion()
        from.push({ id: d.id, version: d.version, data })
      } catch (e) {
        error ??= e
      }
    }
    return { from, error }
  }

  /** Junta; antes de entrar um aparelho novo, guarda uma cópia. null = não se mexeu em nada; true = mudou a aparência. */
  private merge(link: Link, from: { id: string; version: number; data: DeviceData }[]): boolean | null {
    if (from.some((f) => !link.others[f.id])) {
      try {
        this.deps.backup()
      } catch (e) {
        this.deps.log('Aparelhos: a cópia de segurança falhou', e)
        this.problem = 'copia'
        return null
      }
    }
    importData(this.deps.db, this.identity().id, from, this.nowSec())
    // depois do histórico, para os jogos de que o perfil fala já cá estarem
    const { look } = mergePrefs(this.prefs(), from.map((f) => f.data.prefs))
    for (const f of from) link.others[f.id] = { name: f.data.name, kind: f.data.kind, version: f.version, reader: READER, steam: f.data.profile !== undefined }
    return look
  }

  /** Traz as imagens e o som escolhidos noutro aparelho e deixa no servidor os que só este tem. O que falhar tenta-se na troca seguinte. */
  private async tradeFiles(link: Link, stored: Stored): Promise<void> {
    const key = fromBase64(link.key)
    const idOf = async (hash: string): Promise<string> => (await sha256Hex(`${link.key}:${hash}`)).slice(0, 32)
    const access = this.access(link)
    try {
      for (const { slot, hash } of wantedMedia(this.prefs())) {
        const id = await idOf(hash)
        const total = stored[slot]?.id === id ? stored[slot].total : 0
        const parts: Uint8Array[] = []
        for (let n = 0; n < total; n++) {
          const part = await this.deps.client.readPart(access, slot, id, n, total)
          if (!part.ok) break
          parts.push(part.value)
        }
        if (total === 0 || parts.length < total) continue
        const bytes = await openBytes(key, new Uint8Array(Buffer.concat(parts)), mediaContext(link.account, slot))
        if ( createHash('sha256').update(bytes).digest('hex') === hash && placeMedia(this.prefs(), slot, hash, bytes)) this.deps.changed(slot === 'som')
      }
      for (const { slot, hash } of heldMedia(this.prefs())) {
        const id = await idOf(hash)
        const bytes = stored[slot]?.id === id ? null : this.deps.media?.read(slot)
        if (!bytes) continue
        const sealed = await sealBytes(key, new Uint8Array(bytes), mediaContext(link.account, slot))
        const total = Math.ceil(sealed.length / MAX_DATA_BYTES)
        for (let n = 0; n < total; n++) {
          const sent = await this.deps.client.sendPart(access, slot, id, n, total, sealed.slice(n * MAX_DATA_BYTES, (n + 1) * MAX_DATA_BYTES))
          if (!sent.ok) break
        }
      }
    } catch (e) {
      this.deps.log('Aparelhos: um ficheiro do perfil não passou', e)
    }
  }

  private async readInvite(key: Uint8Array<ArrayBuffer>, id: string, sealed: string): Promise<DeviceInvite | null> {
    try {
      const v = JSON.parse(new TextDecoder().decode(await openBytes(key, fromBase64(sealed), linkContext(id)))) as DeviceInvite
      return v.kind === 'aparelho' && /^[0-9a-f]{32}$/.test(v.account) && /^[0-9a-f]{64}$/.test(v.token) && typeof v.key === 'string' ? v : null
    } catch {
      return null
    }
  }

  private refused(why: Refusal): void {
    if (why === 'acesso' && this.state?.link) {
      // outro aparelho tirou este da conta: o que já se juntou fica
      this.state.link = null
      this.seen = []
      this.pairing = null
      this.save()
      this.problem = 'removido'
      this.deps.changed()
    } else this.problem = why === 'cheio' ? 'cheio' : why === 'acesso' || why === 'conta' ? 'codigo' : 'rede'
  }

  private failed(e: unknown): void {
    this.problem = e instanceof NewerVersion ? 'versao' : e instanceof NoAnswer ? 'rede' : 'dados'
    this.deps.log('Aparelhos: troca falhou', e)
  }

  private async dropPairing(): Promise<void> {
    const p = this.pairing
    this.pairing = null
    if (p) await this.deps.client.withdraw(p.id)
  }

  private async dropPending(): Promise<void> {
    const p = this.pending
    this.pending = null
    if (p) await this.deps.client.remove(this.access(p.link), this.identity().id)
  }

  /** Desistiu-se depois de o código ter sido trocado: o outro aparelho deixa de esperar por este. */
  private async dropClaimed(): Promise<void> {
    const c = this.claimed
    this.claimed = null
    if (c) await this.deps.client.remove(this.access(c.link), this.identity().id)
  }

  /** O código não chegou a servir e não há mais ninguém: nada fica no servidor. */
  private async leaveIfAlone(): Promise<void> {
    const s = this.state
    if (!s?.link || Object.keys(s.link.others).length > 0) return
    const list = await this.deps.client.list(this.access(s.link))
    // sem resposta não se sabe se alguém entrou entretanto
    if (!list.ok || list.value.devices.some((d) => d.id !== s.id)) return
    await this.deps.client.remove(this.access(s.link), s.id)
    s.link = null
    this.seen = []
    this.save()
  }

  private load(): State | null {
    if (!this.available()) return null
    const data = this.deps.store.read(FILE)
    if (!data) return null
    try {
      const s = JSON.parse(this.deps.cipher.decrypt(data)) as State
      return typeof s.id === 'string' && (s.link === null || (typeof s.link?.account === 'string' && typeof s.link.key === 'string')) ? s : null
    } catch {
      return null
    }
  }

  private save(): void {
    if (this.state && this.available()) this.deps.store.write(FILE, this.deps.cipher.encrypt(JSON.stringify(this.state)))
  }
}
