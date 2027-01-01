/**
 * Página do perfil de um amigo (0.16.2): o mesmo ecrã do Perfil, em modo de leitura.
 *
 * O dono envia ao servidor de perfis a personalização (cor, fundo, secções), as imagens em tamanho
 * reduzido e as secções do perfil. Quem lê é outra pessoa, por isso tudo passa por cleanFriendPage,
 * no servidor (server/worker.ts) e outra vez na app de quem abre o perfil: só campos conhecidos,
 * textos cortados, listas curtas, imagens só https ou data: de imagem.
 */
import { GENRE_NAMES } from './api'
import type {
  AchievementView, BannerView, GameCard, GenreKey, MediaKind, Origin, PageMediaKind, Platform, ProfilePageView, ProfileStatus, RarityTier, RecentActivity, ShowcaseEntry, LifeMark
} from './api'
import { CARD_IMAGES, type CardFacts } from './cardFree'
import { factKey, type BlockFacts, type ProfileBlock } from './profileBlocks'
import { cleanSong, cleanTopFive, parseProfileCustom, type ProfileCustom } from './profileCustom'
import { isImageVersion } from './imageType'
import { BANNER_PRESETS, EMBLEMS, MAX_MEDIA_BYTES, MAX_PLATE_BYTES, isTag } from './profileLook'

export { isImageVersion }
/** As que aparecem na página do perfil. */
export const PAGE_MEDIA: readonly PageMediaKind[] = ['banner', 'avatar', 'fundo']
/** Imagens do perfil que se podem guardar inteiras no servidor (/v1/imagem). */
export const PAGE_IMAGES: readonly MediaKind[] = [...PAGE_MEDIA, 'placa', 'faixa', ...CARD_IMAGES]
export const maxImageBytes = (kind: MediaKind): number => ((PAGE_MEDIA as readonly MediaKind[]).includes(kind) ? MAX_MEDIA_BYTES : MAX_PLATE_BYTES)

/** OUROX, dez ou onze grupos e, se houver, os algarismos das opções; quais existem só a app de quem vê o sabe (applyThemeCode) */
const THEME_CODE = /^OUROX(?:-[A-Z0-9]{2,3}){10,11}(?:-\d{2,5})?$/

export interface FriendPage {
  /** nome a mostrar (o escrito no perfil, ou o da Steam); null usa o nome do Discord */
  name: string | null
  /** foto: a carregada (miniatura) ou a da Steam; null usa a do Discord */
  avatarUrl: string | null
  emblem: string | null
  tags: string[]
  titleEffect: string | null
  xpIntoLevel: number
  xpForNext: number
  banner: BannerView
  /** imagem do fundo da página (miniatura), quando o fundo escolhido é "Imagem ou GIF teu" */
  backgroundUrl: string | null
  /**
   * imagens que não cabem na página (GIF e WebP grandes): seguem à parte, inteiras, e aqui vai só a
   * versão de cada uma. Quem não as conseguir ler fica com o que está em banner, avatarUrl e backgroundUrl.
   */
  images?: Partial<Record<MediaKind, string>>
  custom: ProfileCustom
  /** código do tema da app (themeCode), para o perfil abrir com o tema do dono; falta nas versões anteriores à 0.31 */
  theme?: string
  /** lojas ligadas à conta (para os símbolos ao lado do nome) */
  linked: string[]
  /** a platina e o jogo do cartão Novo, se ele os mostrar */
  card?: CardFacts
  page: ProfilePageView
  /** o que os blocos do perfil mostram, já calculado por quem os montou; só com o perfil por blocos */
  blocks?: Record<string, BlockFacts>
}

/** limites do que se partilha */
export const FRIEND_PAGE_LIMITS = {
  /** corpo inteiro do pedido (as imagens vêm em data: base64) */
  body: 900 * 1024,
  banner: 360 * 1024,
  background: 300 * 1024,
  avatar: 120 * 1024,
  showcase: 6,
  recent: 12,
  completed: 24,
  near: 6,
  days: 380,
  stores: 12,
  genres: 5,
  timeline: 8
} as const

const PLATFORMS: Platform[] = ['steam', 'epic', 'ea', 'ubisoft', 'gog', 'xbox', 'battlenet', 'rockstar', 'psn', 'nintendo', 'native', 'emulacao']
const ORIGINS: Origin[] = ['platform', 'save', 'app']
const TIERS: RarityTier[] = ['lendaria', 'epica', 'rara', 'incomum', 'comum', 'sem-dados']
const TIMELINE: LifeMark['kind'][] = ['first', 'complete', 'count', 'perfect']
const LINKABLE = ['steam', 'epic', 'gog', 'xbox', 'ubisoft', 'ea', 'psn', 'nintendo']

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : {})
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : [])
const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null)
const num = (v: unknown, max = 1e12): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), max) : 0)
const int = (v: unknown, max = 1e12): number => Math.floor(num(v, max))
const numOrNull = (v: unknown, max = 1e12): number | null => (typeof v === 'number' && Number.isFinite(v) ? num(v, max) : null)
const intOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null)
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d)
const platformOrNull = (v: unknown): Platform | null => (PLATFORMS.includes(v as Platform) ? (v as Platform) : null)
const platforms = (v: unknown): Platform[] => [...new Set(arr(v, 12).filter((p): p is Platform => PLATFORMS.includes(p as Platform)))]

/** só endereços https sem caracteres estranhos */
export function httpsUrl(v: unknown): string | null {
  const s = str(v, 600)
  return s && /^https:\/\/[^\s"'<>\\]+$/.test(s) ? s : null
}

/** imagem embutida (PNG, JPG, GIF ou WebP em base64) até max caracteres, ou https */
export function imageUrl(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null
  if (/^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)) return v.length <= max ? v : null
  return httpsUrl(v)
}

function cleanGame(v: unknown): GameCard | null {
  const g = obj(v)
  const name = str(g.name, 120)
  if (!name) return null
  const unlocked = int(g.achievementsUnlocked, 100_000)
  return {
    id: int(g.id, 1e9),
    name,
    coverUrl: httpsUrl(g.coverUrl),
    steamAppId: intOrNull(g.steamAppId),
    platforms: platforms(g.platforms),
    preferredPlatform: platformOrNull(g.preferredPlatform),
    chosenPlatform: null,
    installedPlatforms: [],
    installed: false,
    hoursPlayed: num(g.hoursPlayed, 1e6),
    lastPlayedAt: numOrNull(g.lastPlayedAt, 1e11),
    achievementsUnlocked: unlocked,
    achievementsTotal: Math.max(unlocked, int(g.achievementsTotal, 100_000)),
    hoursSource: g.hoursSource === 'app' ? 'app' : platformOrNull(g.hoursSource) ?? 'app',
    accountLost: false,
    subscription: g.subscription === true,
    family: g.family === true,
    emulation: null
  }
}

function cleanAchievement(v: unknown): AchievementView | null {
  const a = obj(v)
  const name = str(a.name, 120)
  if (!name) return null
  const prog = obj(a.progress)
  const total = int(prog.total, 1e9)
  return {
    id: int(a.id, 1e12),
    gameId: int(a.gameId, 1e9),
    gameName: str(a.gameName, 120) ?? '',
    origin: oneOf(a.origin, ORIGINS, 'platform'),
    platform: platformOrNull(a.platform),
    name,
    description: str(a.description, 300),
    iconUrl: httpsUrl(a.iconUrl),
    rarityPct: numOrNull(a.rarityPct, 100),
    rarityTier: oneOf(a.rarityTier, TIERS, 'sem-dados'),
    xp: int(a.xp, 1e6),
    unlockedAt: numOrNull(a.unlockedAt, 1e11),
    progress: total > 0 ? { current: Math.min(int(prog.current, 1e9), total), total } : null,
    pending: false,
    saveState: a.saveState === 'confirmed' || a.saveState === 'unverifiable' ? a.saveState : null
  }
}

function cleanShowcase(v: unknown): ShowcaseEntry | null {
  const e = obj(v)
  if (e.kind === 'game') {
    const game = cleanGame(e.game)
    return game ? { kind: 'game', game } : null
  }
  if (e.kind === 'achievement') {
    const achievement = cleanAchievement(e.achievement)
    return achievement ? { kind: 'achievement', achievement } : null
  }
  return null
}

function cleanRecent(v: unknown): RecentActivity | null {
  const r = obj(v)
  const at = num(r.at, 1e11)
  if (r.kind === 'unlock') {
    const achievement = cleanAchievement(r.achievement)
    return achievement ? { kind: 'unlock', at, achievement } : null
  }
  const gameName = str(r.gameName, 120)
  if (!gameName) return null
  const gameId = int(r.gameId, 1e9)
  if (r.kind === 'session') return { kind: 'session', at, gameId, gameName, seconds: int(r.seconds, 1e8) }
  if (r.kind === 'complete' || r.kind === 'start') return { kind: r.kind, at, gameId, gameName }
  return null
}

const DAY = /^\d{4}-\d{2}-\d{2}$/

/** As secções do perfil de outra pessoa, já limpas. */
export function cleanProfilePage(v: unknown): ProfilePageView {
  const p = obj(v)
  const n = obj(p.numbers)
  const act = obj(p.activity)
  const L = FRIEND_PAGE_LIMITS
  const today = typeof act.today === 'string' && DAY.test(act.today) ? act.today : ''
  return {
    bio: str(p.bio, 120) ?? '',
    status: oneOf<ProfileStatus>(p.status, ['auto', 'ocupado'], 'auto'),
    // o jogo aberto vem do perfil curto (sempre mais fresco)
    playing: null,
    favorite: cleanGame(p.favorite),
    favoriteChosen: p.favoriteChosen === true,
    numbers: {
      games: int(n.games, 1e6), stores: int(n.stores, 50), hours: num(n.hours, 1e7), hoursThisMonth: num(n.hoursThisMonth, 1e4),
      achievements: int(n.achievements, 1e7), achievementsThisMonth: int(n.achievementsThisMonth, 1e6),
      completionPct: num(n.completionPct, 100), complete: int(n.complete, 1e6)
    },
    rarest: cleanAchievement(p.rarest),
    showcase: arr(p.showcase, L.showcase).map(cleanShowcase).filter((e): e is ShowcaseEntry => e !== null),
    showcaseChosen: p.showcaseChosen === true,
    activity: {
      today,
      days: arr(act.days, L.days).flatMap((d) => {
        const o = obj(d)
        return typeof o.day === 'string' && DAY.test(o.day) ? [{ day: o.day, seconds: int(o.seconds, 86_400), unlocks: int(o.unlocks, 10_000) }] : []
      })
    },
    stores: arr(p.stores, L.stores).flatMap((s) => {
      const o = obj(s)
      const platform = platformOrNull(o.platform)
      return platform ? [{ platform, hours: num(o.hours, 1e7), achievements: int(o.achievements, 1e7) }] : []
    }),
    recent: arr(p.recent, L.recent).map(cleanRecent).filter((r): r is RecentActivity => r !== null),
    completed: arr(p.completed, L.completed).flatMap((c) => {
      const o = obj(c)
      const game = cleanGame(o.game)
      return game ? [{ game, at: numOrNull(o.at, 1e11) }] : []
    }),
    nearComplete: arr(p.nearComplete, L.near).flatMap((c) => {
      const o = obj(c)
      const game = cleanGame(o.game)
      return game ? [{ game, left: int(o.left, 1e5) }] : []
    }),
    // só existem nas versões com ADN de jogador e Linha da vida
    genres: arr(p.genres, L.genres).flatMap((g) => {
      const o = obj(g)
      return typeof o.key === 'string' && Object.hasOwn(GENRE_NAMES, o.key) ? [{ key: o.key as GenreKey, pct: int(o.pct, 100) }] : []
    }),
    timeline: arr(p.timeline, L.timeline).flatMap((x) => {
      const o = obj(x)
      const at = int(o.at, 1e11)
      return at > 0 && TIMELINE.includes(o.kind as LifeMark['kind']) ? [{ kind: o.kind as LifeMark['kind'], at, gameName: str(o.gameName, 120) ?? '', n: int(o.n, 1e7) }] : []
    })
  }
}

function cleanCardFacts(v: unknown): CardFacts {
  const o = obj(v)
  const p = obj(o.platinum)
  const g = obj(o.game)
  const platinum = str(p.name, 120)
  const game = str(g.name, 120)
  return {
    platinum: platinum ? { id: 0, name: platinum, cover: httpsUrl(p.cover), achievement: str(p.achievement, 160) ?? '', rarityPct: numOrNull(p.rarityPct, 100) } : null,
    game: game ? { id: 0, name: game, cover: httpsUrl(g.cover), hours: num(g.hours, 1e6) } : null
  }
}

const some = <T>(l: (T | null)[]): T[] => l.filter((x): x is T => x !== null)
const BLOCK_GAMES = 12
function cleanBlockFacts(v: unknown): BlockFacts {
  const o = obj(v)
  const L = FRIEND_PAGE_LIMITS
  const day = (x: unknown): string | null => (typeof x === 'string' && DAY.test(x) ? x : null)
  const perDay = (x: unknown, max: number): { day: string; v: number }[] => arr(x, max).flatMap((d) => {
    const at = day(obj(d).day)
    return at ? [{ day: at, v: num(obj(d).v, 1e6) }] : []
  })
  const out: BlockFacts = {}
  if (o.gone === true) return { gone: true }
  const where = str(o.where, 120)
  if (where) out.where = where
  if (typeof o.value === 'number') out.value = num(o.value, 1e7)
  const today = day(o.today)
  if (today) out.today = today
  if (o.days) out.days = perDay(o.days, L.days)
  if (o.bars) out.bars = perDay(o.bars, 12)
  const game = cleanGame(o.game)
  if (game) out.game = game
  const art = cleanGame(o.art)
  if (art) out.art = art
  if (o.games) out.games = some(arr(o.games, BLOCK_GAMES).map(cleanGame))
  const achievement = cleanAchievement(o.achievement)
  if (achievement) out.achievement = achievement
  if (o.showcase) out.showcase = some(arr(o.showcase, L.showcase).map(cleanShowcase))
  if (o.recent) out.recent = some(arr(o.recent, L.recent).map(cleanRecent))
  if (o.stores) out.stores = cleanProfilePage({ stores: o.stores }).stores.map(({ platform, hours }) => ({ platform, hours }))
  if (o.genres) out.genres = cleanProfilePage({ genres: o.genres }).genres
  if (o.marks) out.marks = cleanProfilePage({ timeline: o.marks }).timeline
  if (o.streak) out.streak = { now: int(obj(o.streak).now, 1e5), best: int(obj(o.streak).best, 1e5) }
  const song = cleanSong(o.song)
  if (song) out.song = song
  if (o.top) out.top = cleanTopFive(o.top)
  return out
}
/** Só o que os blocos desta pessoa mostram. */
function cleanBlocksFacts(v: unknown, blocks: ProfileBlock[]): Record<string, BlockFacts> {
  const o = obj(v)
  return Object.fromEntries(blocks.map(factKey).flatMap((k) => (Object.hasOwn(o, k) ? [[k, cleanBlockFacts(o[k])]] : [])))
}

/** A página do perfil de outra pessoa, já limpa; null se não for um objeto. */
export function cleanFriendPage(v: unknown): FriendPage | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null
  const o = v as Obj
  const L = FRIEND_PAGE_LIMITS
  const b = obj(o.banner)
  const bannerFile = b.kind === 'file' ? imageUrl(b.url, Math.ceil(L.banner * 1.4)) : null
  const banner: BannerView = bannerFile
    ? { kind: 'file', url: bannerFile }
    : { kind: 'preset', key: BANNER_PRESETS.some((p) => p.key === b.key) ? (b.key as string) : BANNER_PRESETS[0].key }
  const im = obj(o.images)
  const images = Object.fromEntries(PAGE_IMAGES.flatMap((k) => (isImageVersion(im[k]) ? [[k, im[k]]] : []))) as FriendPage['images'] & object
  const xpForNext = Math.max(1, int(o.xpForNext, 1e9))
  const custom = parseProfileCustom(JSON.stringify(obj(o.custom)))
  return {
    name: str(o.name, 40),
    avatarUrl: imageUrl(o.avatarUrl, Math.ceil(L.avatar * 1.4)),
    emblem: EMBLEMS.some((e) => e.key === o.emblem) ? (o.emblem as string) : null,
    tags: [...new Set(arr(o.tags, 3).filter(isTag))],
    titleEffect: str(o.titleEffect, 20),
    xpIntoLevel: Math.min(int(o.xpIntoLevel, 1e9), xpForNext),
    xpForNext,
    banner,
    backgroundUrl: imageUrl(o.backgroundUrl, Math.ceil(L.background * 1.4)),
    ...(Object.keys(images).length > 0 ? { images } : {}),
    custom,
    ...(typeof o.theme === 'string' && THEME_CODE.test(o.theme) ? { theme: o.theme } : {}),
    linked: [...new Set(arr(o.linked, 12).filter((x): x is string => typeof x === 'string' && LINKABLE.includes(x)))],
    ...(o.card ? { card: cleanCardFacts(o.card) } : {}),
    page: cleanProfilePage(o.page),
    ...(custom.layout === 'blocos' && custom.blocks ? { blocks: cleanBlocksFacts(o.blocks, custom.blocks) } : {})
  }
}
