import { createHash } from 'node:crypto'
import type { MobileView } from '../../shared/api'
import {
  fromBase64, linkFor, newCode, pairingFrom, randomHex, randomKey, sealBytes, sha256Hex, toBase64, type LinkPayload
} from '../../shared/mobile/crypto'
import { dataContext, keyContext, linkContext, MAX_DEVICES, MAX_SNAPSHOT_BYTES, PAIRING_MS } from '../../shared/mobile/protocol'
import type { MobileSnapshot } from '../../shared/mobile/snapshot'
import type { Cipher, SecretStore } from '../secrets'
import type { MobileClient } from './client'
import { packSnapshot } from './snapshot'

export const SEND_EVERY_MS = 30 * 60_000
const RETRY_MS = 5 * 60_000
/** sem novidades, envia na mesma de vez em quando, para o servidor não apagar a conta (90 dias sem uso) */
const KEEP_ALIVE_MS = 30 * 86_400_000
/** folga para um código lido no último segundo */
const PAIRING_GRACE_MS = 60_000
/** IV e etiqueta do AES-GCM */
const SEAL_BYTES = 28
const FILE = 'telemoveis.bin'

interface Device {
  id: string
  hash: string
  /** chave do telemóvel, em base64 */
  key: string
  createdAt: number
  name: string | null
  /** null enquanto o telemóvel não recebeu os primeiros dados */
  linkedAt: number | null
  seenAt: number | null
}
/** Guardado cifrado no PC (safeStorage), como a chave da Steam. */
interface State {
  account: string
  write: string
  devices: Device[]
  sentAt: number
  sentHash: string
  /** a lista de telemóveis mudou e o servidor ainda não sabe */
  stale: boolean
}

export interface MobileDeps {
  store: SecretStore
  cipher: Cipher
  client: MobileClient
  /** endereço da app do telemóvel (vai no QR) */
  site: string
  build(): Promise<MobileSnapshot>
  now(): number
  log(...args: unknown[]): void
  /** a lista de telemóveis mudou */
  changed(): void
}

/** Ourox no telemóvel, do lado do PC: liga e desliga telemóveis e envia-lhes o resumo cifrado. */
export class MobileService {
  private state: State | null
  private pairing: { id: string; device: string; code: string; until: number } | null = null
  private problem: MobileView['problem'] = null
  private dirty = true
  private nextTry = 0
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly deps: MobileDeps) {
    this.state = this.load()
  }

  view(): MobileView {
    const p = this.pairing
    return {
      available: this.available(),
      devices: (this.state?.devices ?? []).flatMap((d) => (d.linkedAt === null ? [] : [{ id: d.id, name: d.name, linkedAt: d.linkedAt, seenAt: d.seenAt }])),
      full: (this.state?.devices.filter((d) => d.linkedAt !== null).length ?? 0) >= MAX_DEVICES,
      pairing: p ? { code: p.code, link: linkFor(this.deps.site, p.code), until: p.until } : null,
      problem: this.problem
    }
  }

  /** Algo mudou na app: o próximo envio leva-o. */
  changed(): void {
    this.dirty = true
  }

  /** Cria um código novo (o anterior deixa de servir) e envia já os dados, para o telemóvel os encontrar. */
  startPairing(): Promise<MobileView> {
    return this.serial(async () => {
      if (!this.available()) return
      await this.check()
      await this.dropPairing()
      const s = (this.state ??= { account: randomHex(16), write: randomHex(32), devices: [], sentAt: 0, sentHash: '', stale: false })
      s.devices = s.devices.filter((d) => d.linkedAt !== null)
      if (s.devices.length >= MAX_DEVICES) return
      const token = randomHex(32)
      const key = toBase64(randomKey())
      const device: Device = { id: randomHex(8), hash: await sha256Hex(token), key, createdAt: this.deps.now(), name: null, linkedAt: null, seenAt: null }
      s.devices.push(device)
      this.save()
      const code = newCode()
      const keys = await pairingFrom(code)
      const payload: LinkPayload = { account: s.account, device: device.id, token, key }
      const sealed = toBase64(await sealBytes(keys.key, new TextEncoder().encode(JSON.stringify(payload)), linkContext(keys.id)))
      if ((await this.push(true)) && (await this.deps.client.offer(keys.id, sealed))) {
        this.pairing = { id: keys.id, device: device.id, code, until: this.deps.now() + PAIRING_MS }
        this.problem = null
        return
      }
      this.problem = 'rede'
      this.forget(device.id)
    })
  }

  cancelPairing(): Promise<MobileView> {
    return this.serial(async () => {
      await this.check()
      await this.dropPairing()
    })
  }

  /** Vê se o telemóvel já leu o código e quando é que cada um recebeu dados. */
  refresh(): Promise<MobileView> {
    return this.serial(() => this.check())
  }

  unlink(id: string): Promise<MobileView> {
    return this.serial(async () => {
      if (!this.state?.devices.some((d) => d.id === id)) return
      this.forget(id)
      this.problem = (await this.push(true)) ? null : 'rede'
    })
  }

  /** De minuto a minuto. */
  async tick(): Promise<void> {
    await this.serial(async () => {
      const s = this.state
      if (!s) return
      if (s.devices.some((d) => d.linkedAt === null)) await this.check()
      const now = this.deps.now()
      if (now < this.nextTry) return
      if (s.stale) await this.push(true)
      else if (s.devices.length > 0 && now - s.sentAt >= SEND_EVERY_MS && (this.dirty || now - s.sentAt >= KEEP_ALIVE_MS)) await this.push(false)
    })
  }

  /** Um pedido de cada vez, para dois envios não trocarem a lista de telemóveis. */
  private async serial(job: () => Promise<void>): Promise<MobileView> {
    const run = this.queue.then(job)
    this.queue = run.catch(() => undefined)
    await run
    return this.view()
  }

  private available(): boolean {
    return this.deps.cipher.isAvailable() && this.deps.store.isAvailable()
  }

  private async check(): Promise<void> {
    const s = this.state
    if (!s || s.devices.length === 0) return
    const seen = await this.deps.client.seen(s.account, s.write)
    const now = this.deps.now()
    // para lá do prazo o servidor já recusa o código: não vale a pena mostrá-lo
    if (this.pairing && now > this.pairing.until) this.pairing = null
    if (!seen) return
    const before = JSON.stringify(s.devices)
    for (const d of s.devices) {
      const r = seen.find((x) => x.id === d.id)
      if (!r || r.seenAt === null) continue
      d.name = r.name ?? d.name
      d.seenAt = r.seenAt
      d.linkedAt ??= r.seenAt
      if (this.pairing?.device === d.id) this.pairing = null
    }
    const late = s.devices.filter((d) => d.linkedAt === null && now > d.createdAt + PAIRING_MS + PAIRING_GRACE_MS)
    for (const d of late) this.forget(d.id)
    if (JSON.stringify(s.devices) === before) return
    this.save()
    this.deps.changed()
  }

  private async dropPairing(): Promise<void> {
    const p = this.pairing
    if (!p) return
    this.pairing = null
    this.forget(p.device)
    await this.deps.client.withdraw(p.id)
  }

  private forget(id: string): void {
    const s = this.state
    if (!s) return
    s.devices = s.devices.filter((d) => d.id !== id)
    s.stale = true
    this.save()
  }

  /** Cifra e envia. A chave é nova em cada envio: quem saiu da lista não abre o que vier depois. */
  private async push(force: boolean): Promise<boolean> {
    const s = this.state
    if (!s) return false
    const now = this.deps.now()
    try {
      let data: Uint8Array<ArrayBuffer> = new Uint8Array()
      let hash = ''
      const contentKey = randomKey()
      if (s.devices.length > 0) {
        this.dirty = false
        const snapshot = await this.deps.build()
        hash = createHash('sha256').update(JSON.stringify({ ...snapshot, sentAt: 0 })).digest('hex')
        if (!force && hash === s.sentHash && now - s.sentAt < KEEP_ALIVE_MS) {
          this.nextTry = now + SEND_EVERY_MS
          return true
        }
        data = await sealBytes(contentKey, packSnapshot(snapshot, MAX_SNAPSHOT_BYTES - SEAL_BYTES), dataContext(s.account))
      }
      const devices = await Promise.all(s.devices.map(async (d) => ({
        id: d.id, hash: d.hash, key: toBase64(await sealBytes(fromBase64(d.key), contentKey, keyContext(s.account, d.id)))
      })))
      if (!(await this.deps.client.send(s.account, s.write, devices, data))) throw new Error('o servidor não aceitou os dados')
      Object.assign(s, { sentAt: now, sentHash: hash, stale: false })
      this.nextTry = 0
      this.save()
      return true
    } catch (e) {
      this.dirty = true
      this.nextTry = now + RETRY_MS
      this.deps.log('Telemóvel: envio falhou', e)
      return false
    }
  }

  private load(): State | null {
    if (!this.available()) return null
    const data = this.deps.store.read(FILE)
    if (!data) return null
    try {
      const s = JSON.parse(this.deps.cipher.decrypt(data)) as State
      return typeof s.account === 'string' && typeof s.write === 'string' && Array.isArray(s.devices) ? s : null
    } catch {
      return null
    }
  }

  private save(): void {
    if (this.state && this.available()) this.deps.store.write(FILE, this.deps.cipher.encrypt(JSON.stringify(this.state)))
  }
}
