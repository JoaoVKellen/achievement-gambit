import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type {
  ChatMessage, CodeResult, DiscordSettings, DiscordStatus, DiscordView, FriendProfile, FriendView, MediaKind, OwnerPanel, Reaction, ReactionKind, ReactionResult,
  SecretInfo, SecretListItem, SendMessageResult, SceneFiles, SceneItem, ThemeFiles
} from '../../shared/api'
import type { DiscordSocial } from './social'
import type { ExtrasServer } from './extrasServer'
import { OWN_THEMES, type OwnThemeKey } from '../../shared/appStyle'
import { CARD_SCENES, cleanSecretSet, type ScenePart } from '../../shared/cosmetics'
import { CARD_IMAGES, KNIGHT_SCENE, type CardImageKind, type KnightPose } from '../../shared/cardFree'
import type { SceneFileStore } from '../sceneFiles'
import { REACTION_KINDS } from '../../shared/reactions'
import { friendKeys, type ProfilePayload, type ProfileServer } from './profileServer'
import { PAGE_IMAGES, PAGE_MEDIA, type FriendPage } from '../../shared/friendPage'
import { plateImageOf } from '../../shared/profileCustom'
import { imageDataUrl } from '../profileMedia'
import { openWithCode } from '../pet/unlocks'

export const SETTINGS_KEY = 'discord_settings'
const DEFAULTS: DiscordSettings = { presence: true, shareProfile: true, notifyMessages: true, reactions: true }
/**
 * O perfil só segue quando muda. Os números (horas, conquistas) esperam 2 min; o jogo aberto, os amigos novos
 * e o que se muda no perfil passam à frente, com 10 s de intervalo.
 */
export const PUSH_EVERY_MS = 2 * 60_000
const URGENT_GAP_MS = 10_000
/** depois de mexer no perfil espera-se um pouco, para várias escolhas seguidas irem num só envio */
export const LOOK_DELAY_MS = 3_000
/** perfis dos amigos: pedem-se de minuto a minuto (um pouco menos, para o tick de 60 s não falhar um) */
export const FRIENDS_EVERY_MS = 55_000
/** com os amigos no ecrã pedem-se mais vezes (o ecrã pede de 15 em 15 s) */
const LIVE_GAP_MS = 5_000
/** um "a jogar" com mais de 15 min sem o perfil ser atualizado já não conta */
const PLAYING_STALE_MS = 15 * 60_000
/** enquanto se joga, o perfil volta a seguir de 10 em 10 min para não passar a "velho" nos amigos */
const PLAYING_REFRESH_MS = 10 * 60_000
/** a página do perfil (imagens e secções) só segue quando muda, e no máximo a cada 10 min; o que se muda no perfil segue logo */
export const PAGE_EVERY_MS = 10 * 60_000
/** a página de um amigo só se volta a pedir quando muda; se o servidor não disser quando mudou, ao fim de 5 min */
const FRIEND_PAGE_TTL_MS = 5 * 60_000
/** imagens inteiras dos amigos guardadas em memória (cada uma pode ter 8 MB) */
const MAX_IMAGES = 6
/** reações dos amigos: procuram-se de 3 em 3 min */
export const REACTIONS_EVERY_MS = 3 * 60_000
/** conjuntos com código que já abri: { [ID do Discord]: chaves } */
const SETS_KEY = 'secret_sets'
const SCENES_KEY = 'card_scenes'
/** temas da app que são só meus: { [ID do Discord]: chaves } */
const THEMES_KEY = 'own_themes'
/** o conjunto e as imagens dele, para o meu perfil não depender da rede */
const setKey = (key: string): string => `secret_set:${key}`
export const MAX_MESSAGE = 2000

export interface DiscordServiceDeps {
  db: Db
  social: DiscordSocial
  /** null enquanto o servidor de perfis não está configurado */
  server: ProfileServer | null
  /** conjuntos com código e reações (o mesmo servidor) */
  extras?: ExtrasServer | null
  /** onde ficam os vídeos das cenas do cartão que já desceram */
  sceneFiles?: SceneFileStore
  /** milissegundos */
  now(): number
  /** o perfil Ourox atual, para partilhar */
  buildProfile(): ProfilePayload
  /** a página do perfil (personalização, imagens pequenas e secções), para os amigos verem o perfil inteiro */
  buildPage?(): FriendPage
  /** muda quando o jogador muda o aspeto do perfil (escolhas, textos, imagens): é barato, chama-se muitas vezes */
  lookKey?(): string
  /** os bytes de uma imagem do perfil, para as que seguem inteiras (page.images) */
  readImage?(kind: MediaKind): Uint8Array<ArrayBuffer> | null
  log(m: string): void
  /** amigos, estado ou mensagens mudaram (o ecrã volta a ler) */
  changed?(): void
  /** chegou uma mensagem de um amigo (ou uma minha, escrita noutro sítio) */
  onMessage?(friendId: string): void
}

/** o máximo que o Discord dá por conversa (e só das últimas 72 horas) */
const MAX_HISTORY = 200

export class DiscordService {
  private status: DiscordStatus = 'desligado'
  private detail: string | null = null
  private friendProfiles = new Map<string, FriendProfile>()
  private friendsAt = 0
  /** o que os ecrãs já mostram dos amigos: só se avisa quando muda */
  private friendsSeen = ''
  /** última leitura de cada conversa, só em memória */
  private lastChats = new Map<string, ChatMessage[]>()
  private lastPush = { at: 0, hash: '', friends: '' }
  private lastPage = { at: 0, hash: '' }
  /** o envio da página em curso (com imagens grandes pode levar minutos) */
  private pageRun: Promise<void> | null = null
  /** muda quando o envio em curso deixa de valer (partilha desligada ou saída do Discord) */
  private pageTurn = 0
  private friendPages = new Map<string, { at: number; version: number | null; page: FriendPage | null }>()
  /** imagens inteiras dos amigos, por "id:tipo:versão" */
  private friendImages = new Map<string, string>()
  private playing: { name: string; since: number; state?: string } | null = null
  /** o jogo aberto mudou mas o envio ficou para depois (intervalo de 30 s): o tick seguinte envia */
  private playingPending = false
  /** o aspeto do perfil que já seguiu */
  private sentLook = ''
  private lookTimer: ReturnType<typeof setTimeout> | null = null
  /** o envio do perfil que está a caminho */
  private putting: Promise<unknown> | null = null
  private reactionsAt = 0
  private reactions: Reaction[] = []

  constructor(private deps: DiscordServiceDeps) {
    const reason = deps.social.unavailableReason()
    if (reason) {
      this.status = 'indisponivel'
      this.detail = reason
    }
    deps.social.onChange((kind, userId) => {
      deps.changed?.()
      // "Avisar quando chega uma mensagem" desligado: a conversa atualiza-se, mas nada aparece por cima do jogo
      if (kind === 'message' && userId && userId !== deps.social.me()?.id && this.settings().notifyMessages) deps.onMessage?.(userId)
    })
  }

  settings(): DiscordSettings {
    try {
      const raw = JSON.parse(repo.getSyncState(this.deps.db, SETTINGS_KEY) ?? '{}') as Partial<DiscordSettings>
      return {
        presence: typeof raw.presence === 'boolean' ? raw.presence : DEFAULTS.presence,
        shareProfile: typeof raw.shareProfile === 'boolean' ? raw.shareProfile : DEFAULTS.shareProfile,
        notifyMessages: typeof raw.notifyMessages === 'boolean' ? raw.notifyMessages : DEFAULTS.notifyMessages,
        reactions: typeof raw.reactions === 'boolean' ? raw.reactions : DEFAULTS.reactions
      }
    } catch {
      return { ...DEFAULTS }
    }
  }

  async setSettings(p: Partial<DiscordSettings>): Promise<DiscordSettings> {
    const cur = this.settings()
    const next: DiscordSettings = {
      presence: typeof p.presence === 'boolean' ? p.presence : cur.presence,
      shareProfile: typeof p.shareProfile === 'boolean' ? p.shareProfile : cur.shareProfile,
      notifyMessages: typeof p.notifyMessages === 'boolean' ? p.notifyMessages : cur.notifyMessages,
      reactions: typeof p.reactions === 'boolean' ? p.reactions : cur.reactions
    }
    repo.setSyncState(this.deps.db, SETTINGS_KEY, JSON.stringify(next))
    if (cur.presence && !next.presence) await this.deps.social.setActivity(null).catch(() => undefined)
    if (!cur.presence && next.presence) await this.applyActivity()
    const token = this.deps.social.accessToken()
    if (cur.shareProfile && !next.shareProfile && token && this.deps.server) {
      // partilha desligada: o perfil sai do servidor, e o envio em curso para
      this.pageTurn++
      const server = this.deps.server
      // o pedido que já ia a caminho pode chegar depois de apagar: apaga outra vez no fim
      if (this.pageRun || this.putting) void Promise.allSettled([this.pageRun, this.putting]).then(() => (this.settings().shareProfile ? undefined : server.remove(token)))
        .catch((e) => this.deps.log(`Discord: perfil não apagado (${String(e)})`))
      await server.remove(token)
      this.lastPush = { at: 0, hash: '', friends: '' }
      this.lastPage = { at: 0, hash: '' }
    }
    if (!cur.shareProfile && next.shareProfile) {
      await this.pushProfile(true)
      this.pushPageLater()
    }
    return next
  }

  /** ao abrir a app: volta a ligar com o acesso guardado */
  async start(): Promise<void> {
    if (this.status === 'indisponivel') return
    try {
      if (await this.deps.social.resume()) {
        this.status = 'ligado'
        await this.afterConnect()
      }
    } catch (e) {
      this.deps.log(`Discord: não voltou a ligar (${String(e)})`)
    }
  }

  async connect(): Promise<DiscordView> {
    if (this.status === 'indisponivel') return this.view()
    this.status = 'a-ligar'
    this.detail = null
    this.deps.changed?.()
    try {
      await this.deps.social.connect()
      this.status = 'ligado'
      await this.afterConnect()
    } catch (e) {
      this.status = 'erro'
      this.detail = e instanceof Error ? e.message : String(e)
    }
    return this.view()
  }

  async disconnect(): Promise<DiscordView> {
    if (this.status === 'indisponivel') return this.view()
    await this.deps.social.setActivity(null).catch(() => undefined)
    await this.deps.social.disconnect().catch(() => undefined)
    this.pageTurn++
    if (this.lookTimer) clearTimeout(this.lookTimer)
    this.lookTimer = null
    this.status = 'desligado'
    this.detail = null
    this.friendProfiles.clear()
    this.friendsAt = 0
    this.friendsSeen = ''
    this.lastPush = { at: 0, hash: '', friends: '' }
    this.lastPage = { at: 0, hash: '' }
    this.friendPages.clear()
    this.friendImages.clear()
    this.reactions = []
    this.reactionsAt = 0
    return this.view()
  }

  private async afterConnect(): Promise<void> {
    this.sentLook = this.deps.lookKey?.() ?? ''
    await this.applyActivity()
    await this.pushProfile(true)
    // sem esperar: uma imagem grande numa ligação lenta não atrasa os perfis dos amigos
    this.pushPageLater()
    await this.refreshFriendProfiles(true)
    await this.checkReactions(true)
  }

  view(): DiscordView {
    const connected = this.status === 'ligado'
    const now = this.deps.now()
    const friends: FriendView[] = connected
      ? this.deps.social.friends().map((f) => {
          const p = this.friendProfiles.get(f.id)
          const fresh = p?.playing && f.status !== 'offline' && now - p.updatedAt < PLAYING_STALE_MS ? p.playing : null
          return { id: f.id, name: f.name, avatarUrl: f.avatarUrl, status: f.status, playing: fresh, hasOurox: !!p, look: p?.look ?? null }
        })
      : []
    const rank = (f: FriendView): number => (f.playing ? 0 : f.status === 'offline' ? 2 : 1)
    friends.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'pt'))
    return { status: this.status, detail: this.detail, me: connected ? this.deps.social.me() : null, friends, settings: this.settings() }
  }

  /** um jogo abriu (com nome e conquistas) ou fechou (null) */
  async setPlaying(game: { name: string; unlocked?: number; total?: number } | null): Promise<void> {
    this.playing = game
      ? { name: game.name, since: this.deps.now(), state: game.total ? `${game.unlocked ?? 0}/${game.total} conquistas` : undefined }
      : null
    await this.applyActivity()
    await this.pushProfile(false, true)
  }

  private async applyActivity(): Promise<void> {
    if (this.status !== 'ligado') return
    const act = this.settings().presence && this.playing ? { details: this.playing.name, state: this.playing.state, startedAt: this.playing.since } : null
    await this.deps.social.setActivity(act).catch((e) => this.deps.log(`Discord: Rich Presence falhou (${String(e)})`))
  }

  /** algo mudou na app: se foi o aspeto do perfil, segue daqui a uns segundos */
  touched(): void {
    if (this.lookTimer || !this.lookChanged()) return
    this.sendLookIn(LOOK_DELAY_MS)
  }

  private lookChanged(): boolean {
    return this.status === 'ligado' && this.settings().shareProfile && !!this.deps.lookKey && this.deps.lookKey() !== this.sentLook
  }

  private sendLookIn(ms: number): void {
    this.lookTimer = setTimeout(() => {
      this.lookTimer = null
      void this.pushLook().catch((e) => this.deps.log(`Discord: mudança no perfil não enviada (${String(e)})`))
    }, ms)
  }

  private async pushLook(): Promise<void> {
    if (!this.lookChanged()) return
    // o servidor recusa envios colados; os dois relógios contam desde o último, seja qual for
    const wait = Math.max(this.lastPush.at, this.lastPage.at) + URGENT_GAP_MS - this.deps.now()
    if (wait > 0) return this.sendLookIn(wait)
    // marca-se antes: o que mudar durante o envio volta a seguir. Uma falha repete-se nos intervalos normais
    this.sentLook = this.deps.lookKey?.() ?? ''
    await this.pushProfile(false, true)
    await this.pushPage(true)
    this.touched()
  }

  /** envia o perfil se mudou (no máximo a cada 2 min; com `urgent`, 10 s depois do último) */
  async pushProfile(force = false, urgentNow = false): Promise<void> {
    const token = this.deps.social.accessToken()
    const meId = this.deps.social.me()?.id
    if (this.status !== 'ligado' || !token || !meId || !this.deps.server || !this.settings().shareProfile) return
    const payload = { ...this.deps.buildProfile(), playing: this.playing ? { name: this.playing.name, since: this.playing.since } : null }
    // só os amigos do Discord veem o perfil: a lista segue junto e, se mudar, o perfil volta a seguir
    const friends = friendKeys(meId, this.deps.social.friends().map((f) => f.id))
    const hash = JSON.stringify([payload, friends])
    const now = this.deps.now()
    const gap = now - this.lastPush.at
    // amigos novos (ou a lista a chegar do Discord logo depois de ligar) seguem como o jogo aberto, com 10 s de intervalo
    const friendsChanged = this.lastPush.friends !== JSON.stringify(friends)
    const urgent = urgentNow || this.playingPending || friendsChanged
    // a jogar: o perfil volta a seguir antes de os amigos o darem como velho (15 min), mesmo sem mudanças
    const keepAlive = this.playing !== null && gap >= PLAYING_REFRESH_MS
    if (!force && hash === this.lastPush.hash && !keepAlive) {
      this.playingPending = false
      return
    }
    if (!force && !keepAlive && gap < (urgent ? URGENT_GAP_MS : PUSH_EVERY_MS)) {
      if (urgentNow) this.playingPending = true
      return
    }
    const put = this.deps.server.put(token, payload, friends)
    this.putting = put
    const r = await put.finally(() => { if (this.putting === put) this.putting = null })
    // desligou-se a partilha a meio: nada seguiu
    if (!this.settings().shareProfile) return
    if (r === 'ok') {
      this.lastPush = { at: now, hash, friends: JSON.stringify(friends) }
      this.playingPending = false
    } else this.deps.log(`Discord: perfil não enviado (${r})`)
  }

  /** envia a página do perfil se mudou (no máximo a cada 10 min; ao ligar e ao mexer no perfil segue logo) */
  async pushPage(force = false): Promise<void> {
    while (this.pageRun) {
      if (!force) return
      await this.pageRun.catch(() => undefined)
    }
    const run = this.sendPage(force).finally(() => { this.pageRun = null })
    this.pageRun = run
    await run
  }

  private pushPageLater(): void {
    void this.pushPage(true).catch((e) => this.deps.log(`Discord: página do perfil não enviada (${String(e)})`))
  }

  private async sendPage(force: boolean): Promise<void> {
    const token = this.deps.social.accessToken()
    if (this.status !== 'ligado' || !token || !this.deps.server || !this.deps.buildPage || !this.settings().shareProfile) return
    const now = this.deps.now()
    if (!force && now - this.lastPage.at < PAGE_EVERY_MS) return
    const turn = this.pageTurn
    let page: FriendPage
    try {
      page = this.deps.buildPage()
    } catch (e) {
      this.deps.log(`Discord: página do perfil não montada (${String(e)})`)
      return
    }
    // as imagens vão antes da página, para os amigos não a lerem sem elas
    await this.pushImages(token, page, turn)
    if (turn !== this.pageTurn) return
    const hash = JSON.stringify(page)
    if (hash === this.lastPage.hash) {
      this.lastPage.at = now
      return
    }
    const r = await this.deps.server.putPage(token, page)
    if (turn !== this.pageTurn) return
    // as imagens podem ter demorado: o servidor conta desde que a página lá chegou
    const sent = this.deps.now()
    if (r === 'ok') this.lastPage = { at: sent, hash }
    else {
      // falhou: volta a tentar no próximo intervalo, não a cada minuto (a página leva imagens). Cedo demais é só esperar uns segundos
      this.lastPage = { ...this.lastPage, at: r === 'cedo' ? sent - PAGE_EVERY_MS + URGENT_GAP_MS : sent }
      this.deps.log(`Discord: página do perfil não enviada (${r})`)
    }
  }

  /** envia as imagens inteiras que o servidor ainda não tem nesta versão; uma falha volta a tentar-se com a página */
  private async pushImages(token: string, page: FriendPage, turn: number): Promise<void> {
    const kinds = PAGE_IMAGES.filter((k) => page.images?.[k])
    if (kinds.length === 0 || !this.deps.server || !this.deps.readImage) return
    const have = await this.deps.server.imageVersions(token)
    if (!have) {
      this.deps.log('Discord: imagens do perfil não enviadas (o servidor não respondeu)')
      return
    }
    for (const kind of kinds) {
      if (turn !== this.pageTurn) return
      const version = page.images?.[kind]
      const bytes = version && have[kind] !== version ? this.deps.readImage(kind) : null
      if (!version || !bytes) continue
      const r = await this.deps.server.putImage(token, kind, version, bytes)
      if (r !== 'ok') this.deps.log(`Discord: imagem do perfil não enviada (${kind}, ${r})`)
    }
  }

  /** a página com as imagens inteiras no sítio; em `images` ficam só as que não chegaram */
  private async withImages(token: string, id: string, page: FriendPage): Promise<FriendPage> {
    const server = this.deps.server
    const out = { ...page }
    const missing: NonNullable<FriendPage['images']> = {}
    await Promise.all(PAGE_MEDIA.map(async (kind) => {
      const version = page.images?.[kind]
      if (!version || !server) return
      const key = `${id}:${kind}:${version}`
      let url = this.friendImages.get(key) ?? null
      if (!url) {
        const bytes = await server.getImage(token, id, kind, version)
        url = bytes ? imageDataUrl(bytes) : null
      }
      if (!url) {
        missing[kind] = version
        return
      }
      // a usada há mais tempo é a primeira a sair
      this.friendImages.delete(key)
      this.friendImages.set(key, url)
      if (this.friendImages.size > MAX_IMAGES) this.friendImages.delete(this.friendImages.keys().next().value as string)
      if (kind === 'banner') out.banner = { kind: 'file', url }
      else if (kind === 'avatar') out.avatarUrl = url
      else out.backgroundUrl = url
    }))
    // as do cartão Novo só se pedem quando ele aparece
    for (const kind of CARD_IMAGES) if (page.images?.[kind]) missing[kind] = page.images[kind]
    if (Object.keys(missing).length > 0) out.images = missing
    else delete out.images
    return out
  }

  /** com os amigos à vista */
  async refreshFriends(): Promise<void> {
    if (this.deps.now() - this.friendsAt >= LIVE_GAP_MS) await this.refreshFriendProfiles(true)
  }

  private async refreshFriendProfiles(force = false): Promise<void> {
    const token = this.deps.social.accessToken()
    if (this.status !== 'ligado' || !token || !this.deps.server) return
    const now = this.deps.now()
    if (!force && now - this.friendsAt < FRIENDS_EVERY_MS) return
    this.friendsAt = now
    const got = await this.deps.server.get(token, this.deps.social.friends().map((f) => f.id))
    // sem resposta fica o que já se sabia; "a jogar" pode ter passado a velho
    if (got && this.status === 'ligado') this.friendProfiles = new Map(Object.entries(got))
    const seen = JSON.stringify([this.view().friends, [...this.friendProfiles]])
    if (seen === this.friendsSeen) return
    this.friendsSeen = seen
    this.deps.changed?.()
  }

  /** de minuto a minuto: perfil próprio e perfis dos amigos */
  async tick(): Promise<void> {
    await this.pushProfile()
    await this.pushPage()
    await this.refreshFriendProfiles()
    await this.checkReactions()
  }

  /** o acesso ao servidor dos conjuntos e das reações, ou null sem o Discord ligado */
  private extrasAccess(): { token: string; meId: string; server: ExtrasServer } | null {
    const token = this.deps.social.accessToken()
    const meId = this.deps.social.me()?.id
    return this.status === 'ligado' && token && meId && this.deps.extras ? { token, meId, server: this.deps.extras } : null
  }

  private async checkReactions(force = false): Promise<void> {
    const x = this.extrasAccess()
    const now = this.deps.now()
    if (!x || (!force && now - this.reactionsAt < REACTIONS_EVERY_MS)) return
    this.reactionsAt = now
    const got = await x.server.reactions(x.token)
    // desligadas: tiram-se na mesma do servidor, para não aparecerem todas juntas ao voltar a ligar
    if (!got || got.length === 0 || !this.settings().reactions) return
    this.reactions.push(...got)
    this.deps.changed?.()
  }

  /** as reações por mostrar; cada uma só se entrega uma vez */
  takeReactions(): Reaction[] {
    const list = this.reactions
    this.reactions = []
    return this.settings().reactions ? list : []
  }

  async sendReaction(friendId: string, kind: ReactionKind): Promise<ReactionResult> {
    const x = this.extrasAccess()
    if (!x) return 'sem-sessao'
    return this.isFriend(friendId) && REACTION_KINDS.includes(kind) ? x.server.react(x.token, friendId, kind) : 'falhou'
  }

  private savedSets(): Record<string, string[]> {
    try {
      const v = JSON.parse(repo.getSyncState(this.deps.db, SETS_KEY) ?? '{}') as unknown
      return v && typeof v === 'object' ? (v as Record<string, string[]>) : {}
    } catch {
      return {}
    }
  }

  /** os conjuntos com código abertos neste PC; sem o Discord ligado valem os da última vez */
  openSets(): string[] {
    const all = this.savedSets()
    const meId = this.deps.social.me()?.id
    return meId ? all[meId] ?? [] : Object.values(all).flat()
  }

  private saveSets(meId: string, keys: string[]): void {
    repo.setSyncState(this.deps.db, SETS_KEY, JSON.stringify({ ...this.savedSets(), [meId]: keys }))
  }

  async secretSets(): Promise<SecretListItem[]> {
    const x = this.extrasAccess()
    const list = x ? await x.server.sets(x.token) : null
    if (x && list) {
      this.saveSets(x.meId, list.filter((s) => s.open).map((s) => s.key))
      return list
    }
    return this.openSets().flatMap((key) => {
      const own = this.savedSet(key)
      return own ? [{ key, name: own.set.name, blur: null, open: true }] : []
    })
  }

  private savedSet(key: string): SecretInfo | null {
    try {
      const v = JSON.parse(repo.getSyncState(this.deps.db, setKey(key)) ?? 'null') as SecretInfo | null
      const set = cleanSecretSet(v?.set)
      return v && set ? { set, art: v.art ?? {} } : null
    } catch {
      return null
    }
  }

  /** um conjunto com código: o meu (guardado no PC) ou o do amigo cujo perfil se está a ver */
  async secretSet(key: string, owner: string | null): Promise<SecretInfo | null> {
    const x = this.extrasAccess()
    if (owner && owner !== x?.meId) return x && this.isFriend(owner) ? x.server.set(x.token, key, owner) : null
    const got = x ? await x.server.set(x.token, key, null) : null
    if (got) repo.setSyncState(this.deps.db, setKey(key), JSON.stringify(got))
    return got ?? (this.openSets().includes(key) ? this.savedSet(key) : null)
  }

  async useCode(code: unknown): Promise<CodeResult> {
    const x = this.extrasAccess()
    if (!x) return { ok: false, error: 'sem-sessao' }
    if (typeof code !== 'string' || !code.trim() || code.length > 60) return { ok: false, error: 'invalido' }
    const r = await x.server.useCode(x.token, code)
    if (r.ok && r.item) openWithCode(this.deps.db, [r.key])
    else if (r.ok && r.theme) this.saveThemes(x.meId, [...new Set([...(this.savedThemes()[x.meId] ?? []), r.key])])
    else if (r.ok && r.scene) this.saveScenes(x.meId, [...(this.savedScenes()[x.meId] ?? []).filter((s) => s.key !== r.key), { key: r.key, name: r.name }])
    else if (r.ok) this.saveSets(x.meId, [...new Set([...(this.savedSets()[x.meId] ?? []), r.key])])
    return r
  }

  /** os pets abertos com código, noutro aparelho ou antes de reinstalar; true se abriu algum */
  async fetchItems(): Promise<boolean> {
    const x = this.extrasAccess()
    const list = x ? await x.server.items(x.token) : null
    return list ? openWithCode(this.deps.db, list) : false
  }

  private savedScenes(): Record<string, SceneItem[]> {
    try {
      const v = JSON.parse(repo.getSyncState(this.deps.db, SCENES_KEY) ?? '{}') as unknown
      return v && typeof v === 'object' ? (v as Record<string, SceneItem[]>) : {}
    } catch {
      return {}
    }
  }

  private saveScenes(meId: string, list: SceneItem[]): void {
    repo.setSyncState(this.deps.db, SCENES_KEY, JSON.stringify({ ...this.savedScenes(), [meId]: list }))
  }

  private myScenes(): SceneItem[] {
    const all = this.savedScenes()
    const meId = this.deps.social.me()?.id
    return meId ? all[meId] ?? [] : Object.values(all).flat()
  }

  /** as cenas do cartão abertas neste PC; sem o Discord ligado valem as da última vez */
  openScenes(): string[] {
    return this.myScenes().map((s) => s.key)
  }

  async cardScenes(): Promise<SceneItem[]> {
    const x = this.extrasAccess()
    const list = x ? await x.server.scenes(x.token, null) : null
    if (x && list) this.saveScenes(x.meId, list)
    return this.myScenes()
  }

  /** os ficheiros de uma cena do cartão. Descem uma vez e ficam no PC; de quem a pode mostrar decide sempre o servidor. */
  async cardScene(key: string, owner: string | null): Promise<SceneFiles | null> {
    const parts = CARD_SCENES.find((s) => s.key === key)?.code ?? []
    return this.sceneParts(key, parts, owner)
  }

  /** uma pose do cavaleiro: vem com a cena dele, e só para quem a pode mostrar */
  async cardFigure(pose: KnightPose, owner: string | null): Promise<Uint8Array<ArrayBuffer> | null> {
    return (await this.sceneParts(KNIGHT_SCENE, [pose], owner))?.[pose] ?? null
  }

  private async sceneParts<P extends ScenePart | KnightPose>(key: string, parts: readonly P[], owner: string | null): Promise<Partial<Record<P, Uint8Array<ArrayBuffer>>> | null> {
    if (parts.length === 0) return null
    const x = this.extrasAccess()
    const friend = owner && owner !== x?.meId ? owner : null
    if (friend) {
      const list = x && this.isFriend(friend) ? await x.server.scenes(x.token, friend) : null
      if (!list?.some((s) => s.key === key)) return null
    } else if (!this.openScenes().includes(key) && !(await this.cardScenes()).some((s) => s.key === key)) return null
    const out: Partial<Record<P, Uint8Array<ArrayBuffer>>> = {}
    for (const part of parts) {
      const name = `${key}-${part}`
      let bytes = this.deps.sceneFiles?.read(name) ?? null
      if (!bytes && x) {
        bytes = await x.server.scene(x.token, key, part, friend)
        if (bytes) this.deps.sceneFiles?.write(name, bytes)
      }
      if (!bytes) return null
      out[part] = bytes
    }
    return out
  }

  private savedThemes(): Record<string, string[]> {
    try {
      const v = JSON.parse(repo.getSyncState(this.deps.db, THEMES_KEY) ?? '{}') as unknown
      return v && typeof v === 'object' ? (v as Record<string, string[]>) : {}
    } catch {
      return {}
    }
  }

  private saveThemes(meId: string, list: string[]): void {
    repo.setSyncState(this.deps.db, THEMES_KEY, JSON.stringify({ ...this.savedThemes(), [meId]: list }))
  }

  /** os temas só meus; sem rede ou sem o Discord ligado valem os da última vez */
  async ownThemes(): Promise<OwnThemeKey[]> {
    const x = this.extrasAccess()
    const list = x ? await x.server.themes(x.token) : null
    if (x && list) this.saveThemes(x.meId, list)
    return this.knownThemes()
  }

  private knownThemes(): OwnThemeKey[] {
    const all = this.savedThemes()
    const meId = this.deps.social.me()?.id
    const keys = meId ? all[meId] ?? [] : Object.values(all).flat()
    return OWN_THEMES.map((o) => o.key).filter((k) => keys.includes(k))
  }

  /** a arte de um tema só meu. Desce uma vez e fica no PC, para a app abrir logo com ele; null para quem não o tem. */
  async ownTheme(key: string): Promise<ThemeFiles | null> {
    const theme = OWN_THEMES.find((o) => o.key === key)
    if (!theme || (!this.knownThemes().includes(theme.key) && !(await this.ownThemes()).includes(theme.key))) return null
    const x = this.extrasAccess()
    const files = await Promise.all(theme.parts.map(async (part) => {
      const name = `tema-${key}-${theme.version}-${part}`
      const kept = this.deps.sceneFiles?.read(name) ?? null
      if (kept || !x) return [part, kept] as const
      const bytes = await x.server.scene(x.token, key, part, null)
      if (bytes) this.deps.sceneFiles?.write(name, bytes)
      return [part, bytes] as const
    }))
    return files.every(([, bytes]) => bytes) ? (Object.fromEntries(files) as ThemeFiles) : null
  }

  async ownerPanel(): Promise<OwnerPanel | null> {
    const x = this.extrasAccess()
    return x ? x.server.owner(x.token) : null
  }

  private ownerAccess(): { token: string; server: ExtrasServer } {
    const x = this.extrasAccess()
    if (!x) throw new Error('Liga primeiro o Discord')
    return x
  }

  async createCode(set: string, max: number): Promise<string> {
    const { server, token } = this.ownerAccess()
    return server.createCode(token, set, max)
  }

  async cancelCode(id: string): Promise<void> {
    const { server, token } = this.ownerAccess()
    await server.cancelCode(token, id)
  }

  async uploadSet(json: string): Promise<void> {
    const { server, token } = this.ownerAccess()
    await server.uploadSet(token, json)
  }

  /**
   * a página do perfil de um amigo (o perfil inteiro); null se não tiver o Ourox, não partilhar ou
   * tiver uma versão antiga. Falha quando não se consegue saber: quem mostra não pode tomar isso por "nada escondido".
   */
  async friendPage(id: string): Promise<FriendPage | null> {
    if (!this.isFriend(id)) return null
    const now = this.deps.now()
    const token = this.deps.social.accessToken()
    const cached = this.friendPages.get(id)
    const version = this.friendProfiles.get(id)?.pageAt ?? null
    const fresh = cached && (version === null ? now - cached.at < FRIEND_PAGE_TTL_MS : cached.version === version)
    // guarda-se sem as imagens inteiras, que têm a sua própria memória, mais pequena
    let page = fresh ? cached.page : undefined
    if (page === undefined) {
      if (!this.deps.server) return null
      try {
        if (!token) throw new Error('Sem sessão do Discord')
        page = await this.deps.server.getPage(token, id)
        this.friendPages.set(id, { at: now, version, page })
      } catch (e) {
        // sem resposta: vale a última página que se leu
        if (!cached?.page) throw e
        page = cached.page
      }
    }
    if (!page?.images || !token) return page
    return this.withImages(token, id, page)
  }

  /** a imagem da linha de um amigo na lista (data: URL); null se não usar nenhuma ou ainda não tiver chegado ao servidor */
  async friendPlate(id: string): Promise<string | null> {
    const look = this.isFriend(id) ? this.friendProfiles.get(id)?.look : null
    const kind = look ? plateImageOf(look) : null
    const token = this.deps.social.accessToken()
    if (!look?.plateImage || !kind || !token || !this.deps.server) return null
    const bytes = await this.deps.server.getImage(token, id, kind, look.plateImage)
    return bytes ? imageDataUrl(bytes) : null
  }

  /** uma imagem própria do cartão Novo de um amigo (data: URL) */
  async friendCardImage(id: string, kind: CardImageKind, version: string): Promise<string | null> {
    const token = this.deps.social.accessToken()
    if (!this.isFriend(id) || !token || !this.deps.server) return null
    const bytes = await this.deps.server.getImage(token, id, kind, version)
    return bytes ? imageDataUrl(bytes) : null
  }

  async friendProfile(id: string): Promise<FriendProfile | null> {
    if (!this.isFriend(id)) return null
    const cached = this.friendProfiles.get(id)
    if (cached) return cached
    const token = this.deps.social.accessToken()
    if (!token || !this.deps.server) return null
    const got = await this.deps.server.get(token, [id])
    if (got?.[id]) this.friendProfiles.set(id, got[id])
    return got?.[id] ?? null
  }

  private isFriend(id: unknown): id is string {
    return typeof id === 'string' && this.status === 'ligado' && this.deps.social.friends().some((f) => f.id === id)
  }

  async chat(friendId: string): Promise<ChatMessage[]> {
    if (!this.isFriend(friendId)) return []
    const meId = this.deps.social.me()?.id
    const key = `${meId}:${friendId}`
    try {
      const list = await this.deps.social.messages(friendId, MAX_HISTORY)
      const chat = list.map((m) => ({ id: m.id, mine: m.authorId === meId, text: m.text, at: m.at })).sort((a, b) => a.at - b.at)
      this.lastChats.set(key, chat)
      return chat
    } catch (e) {
      // uma leitura que falha não apaga a conversa que já estava à vista
      this.deps.log(`Discord: conversa não lida (${e instanceof Error ? e.message : String(e)})`)
      return this.lastChats.get(key) ?? []
    }
  }

  async send(friendId: string, text: unknown): Promise<SendMessageResult> {
    if (this.status !== 'ligado') return { ok: false, error: 'desligado' }
    const clean = typeof text === 'string' ? text.replace(/\r\n/g, '\n').trim().slice(0, MAX_MESSAGE) : ''
    if (!clean) return { ok: false, error: 'vazio' }
    if (!this.isFriend(friendId)) return { ok: false, error: 'nao-amigo' }
    try {
      await this.deps.social.send(friendId, clean)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: /rate|limit|429/i.test(String(e)) ? 'limite' : 'falhou' }
    }
  }
}
