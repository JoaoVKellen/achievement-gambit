import type { Db } from '../db/database'
import { profileView } from '../views'
import { profilePageView } from '../profilePage'
import type { ProfilePayload } from './profileServer'
import * as repo from '../db/repo'
import type { AchievementView, GameCard, MediaKind, PageMediaKind, RecentActivity, ShowcaseEntry } from '../../shared/api'
import { FRIEND_PAGE_LIMITS, PAGE_IMAGES, type FriendPage } from '../../shared/friendPage'
import { parseProfileCustom, plateImageOf, shelfOrder, shortLook, type ProfileCustom, type ShortLook } from '../../shared/profileCustom'
import { BANNER_PRESETS } from '../../shared/profileLook'
import { cardFacts, cardImagesOf, shareCardFree, type CardFacts, type CardFree, type PieceKind } from '../../shared/cardFree'
import type { BlockFacts } from '../../shared/profileBlocks'
import { cardChoices } from '../cardChoices'
import { blockFacts } from '../profileBlocks'

/** a imagem da linha na lista de amigos; a faixa só conta com um ficheiro no banner */
const plateImage = (custom: ProfileCustom, banner: string | null): 'placa' | 'faixa' | null => {
  const kind = plateImageOf(custom)
  return kind === 'faixa' && banner !== 'file' ? null : kind
}
function lookOf(db: Db, version: ProfileImageVersion): ShortLook {
  const custom = parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
  const banner = repo.getSyncState(db, 'profile_banner')
  const kind = plateImage(custom, banner)
  const v = kind && version(kind)
  return { ...shortLook(custom), ...(v ? { plateImage: v } : {}), ...(plateImageOf(custom) === 'faixa' && banner !== 'file' ? { banner: presetOf(banner) } : {}) }
}
const presetOf = (banner: string | null): string => BANNER_PRESETS.find((b) => b.key === banner)?.key ?? BANNER_PRESETS[0].key

/** O perfil Ourox que se partilha com os amigos: só números e escolhas do perfil, nada de chaves nem contas. */
export function buildProfilePayload(db: Db, nowMs: number, version: ProfileImageVersion = () => null): ProfilePayload {
  const p = profileView(db)
  const page = profilePageView(db, { now: Math.floor(nowMs / 1000), running: null })
  const fav = page.favorite
  return {
    level: p.level,
    title: p.title,
    titleEffect: p.titleEffect ?? null,
    stats: { games: p.stats.games, hours: Math.round(p.stats.hoursPlayed * 10) / 10, achievements: p.stats.achievements, legendary: p.stats.legendary },
    favorite: fav
      ? {
          name: fav.name,
          steamAppId: fav.steamAppId,
          hours: Math.round(fav.hoursPlayed * 10) / 10,
          pct: fav.achievementsTotal > 0 ? Math.round((fav.achievementsUnlocked / fav.achievementsTotal) * 100) : 0
        }
      : null,
    showcase: page.showcase
      .flatMap((e) => (e.kind === 'achievement' ? [e.achievement] : []))
      .slice(0, 6)
      .map((a) => ({ name: a.name, gameName: a.gameName, iconUrl: a.iconUrl && /^https:\/\//.test(a.iconUrl) ? a.iconUrl : null, rarityPct: a.rarityPct })),
    playing: null,
    look: lookOf(db, version)
  }
}

/**
 * As escolhas do jogador que se veem no perfil (não os números, que mudam a jogar). Serve para saber quando
 * mandar o perfil logo aos amigos (o tema da app também segue), por isso só lê o que está guardado, sem montar nada.
 */
export function profileLookKey(db: Db, stamp: (kind: MediaKind) => string): string {
  const rows = db.prepare("SELECT key, value FROM sync_state WHERE key LIKE 'profile\\_%' ESCAPE '\\' OR key LIKE 'appearance\\_%' ESCAPE '\\' OR key IN ('title_custom', 'title_effect') ORDER BY key").all()
  const p = repo.getProfile(db)
  return JSON.stringify([rows, p.name, p.avatarUrl, p.title, PAGE_IMAGES.map(stamp)])
}

/** As imagens do perfil, já reduzidas para partilhar (data: URL), ou null. */
export type ProfileThumbs = (kind: PageMediaKind) => string | null
/** A versão da imagem carregada pelo jogador (sha256 dos bytes, 32 caracteres), ou null se não houver. */
export type ProfileImageVersion = (kind: MediaKind) => string | null

const httpsOnly = (u: string | null | undefined): string | null => (u && /^https:\/\//.test(u) ? u : null)
const shareGame = ({ genre: _, ...g }: GameCard): GameCard => ({ ...g, coverUrl: httpsOnly(g.coverUrl), installedPlatforms: [], installed: false, chosenPlatform: null, emulation: null })
const shareAch = (a: AchievementView): AchievementView => ({ ...a, iconUrl: httpsOnly(a.iconUrl) })
const shareEntry = (e: ShowcaseEntry): ShowcaseEntry => (e.kind === 'game' ? { kind: 'game', game: shareGame(e.game) } : { kind: 'achievement', achievement: shareAch(e.achievement) })
const shareRecent = (r: RecentActivity): RecentActivity => (r.kind === 'unlock' ? { ...r, achievement: shareAch(r.achievement) } : r)

/** só segue o que uma peça mostra */
function shareFacts(f: CardFacts, free: CardFree): CardFacts {
  const shows = (t: PieceKind): boolean => [free.front, free.back].some((x) => x.pieces.some((p) => p.t === t))
  return {
    platinum: f.platinum && shows('platina') ? { ...f.platinum, id: 0, cover: httpsOnly(f.platinum.cover) } : null,
    game: f.game && shows('jogo') ? { ...f.game, id: 0, cover: httpsOnly(f.game.cover) } : null
  }
}

/** O que os blocos mostram, sem nada do PC. */
const shareFactsOf = (facts: Record<string, BlockFacts>): Record<string, BlockFacts> => Object.fromEntries(Object.entries(facts).map(([k, f]) => [k, {
  ...f,
  ...(f.game ? { game: shareGame(f.game) } : {}),
  ...(f.art ? { art: shareGame(f.art) } : {}),
  ...(f.games ? { games: f.games.map(shareGame) } : {}),
  ...(f.achievement ? { achievement: shareAch(f.achievement) } : {}),
  ...(f.showcase ? { showcase: f.showcase.map(shareEntry) } : {}),
  ...(f.recent ? { recent: f.recent.map(shareRecent) } : {})
}]))

/**
 * A página do perfil para os amigos (0.16.2): o que o ecrã do Perfil mostra, sem nada do PC
 * (caminhos, capas locais, instalação). As imagens carregadas seguem em miniatura; as que não dá
 * para reduzir (GIF e WebP) ou que não cabem seguem inteiras à parte, com a versão em `images`.
 */
export function buildFriendPage(db: Db, nowMs: number, thumbs: ProfileThumbs, linked: string[], version: ProfileImageVersion = () => null, theme?: string): FriendPage {
  const p = profileView(db)
  const custom = parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
  const page = profilePageView(db, { now: Math.floor(nowMs / 1000), running: null })
  const preset = repo.getSyncState(db, 'profile_banner')
  const bannerFile = preset === 'file' ? thumbs('banner') : null
  const avatarFile = thumbs('avatar')
  const backgroundFile = custom.background === 'imagem' ? thumbs('fundo') : null
  const images: NonNullable<FriendPage['images']> = {}
  const apart = (kind: MediaKind): void => {
    const v = version(kind)
    if (v) images[kind] = v
  }
  if (preset === 'file' && !bannerFile) apart('banner')
  if (!avatarFile) apart('avatar')
  if (custom.background === 'imagem' && !backgroundFile) apart('fundo')
  const plate = plateImage(custom, preset)
  if (plate) apart(plate)
  // o cartão que não está a ser usado não sai do PC
  const free = custom.cardStyle === 'nova' && custom.cardFree ? shareCardFree(custom.cardFree, custom.hidden) : null
  for (const kind of cardImagesOf(free)) apart(kind)
  // os blocos só saem do PC se forem o que se vê, e já calculados
  const blocks = custom.layout === 'blocos' ? custom.blocks : null
  const L = FRIEND_PAGE_LIMITS
  // secções escondidas no editor não saem do PC (nem os dados delas)
  const hidden = new Set(custom.hidden)
  const out: FriendPage = {
    name: p.name,
    avatarUrl: avatarFile ?? httpsOnly(p.avatarUrl),
    emblem: p.emblem,
    tags: p.tags,
    titleEffect: p.titleEffect ?? null,
    xpIntoLevel: p.xpIntoLevel,
    xpForNext: p.xpForNext,
    banner: bannerFile ? { kind: 'file', url: bannerFile } : { kind: 'preset', key: presetOf(preset) },
    backgroundUrl: backgroundFile,
    custom,
    ...(theme ? { theme } : {}),
    linked,
    ...(free && custom.cardFree ? { card: shareFacts(cardFacts(cardChoices(db), custom.cardFree), free) } : {}),
    page: {
      ...page,
      // invisível também não mostra o estado aos amigos
      status: page.status === 'ocupado' ? 'ocupado' : 'auto',
      playing: null,
      favorite: page.favorite ? shareGame(page.favorite) : null,
      rarest: page.rarest ? shareAch(page.rarest) : null,
      showcase: page.showcase.slice(0, L.showcase).map(shareEntry),
      activity: { today: page.activity.today, days: page.activity.days.slice(-L.days) },
      recent: page.recent.slice(0, L.recent).map(shareRecent),
      completed: shelfOrder(page.completed, hidden.has('estante') ? [] : custom.shelf).slice(0, L.completed).map((c) => ({ ...c, game: shareGame(c.game) })),
      nearComplete: page.nearComplete.slice(0, L.near).map((c) => ({ ...c, game: shareGame(c.game) }))
    },
    ...(blocks ? { blocks: shareFactsOf(blockFacts(db, blocks, Math.floor(nowMs / 1000), page)) } : {})
  }
  const pg = out.page
  if (hidden.has('destaque')) pg.favorite = null
  if (hidden.has('rara')) pg.rarest = null
  if (hidden.has('vitrine')) pg.showcase = []
  if (hidden.has('mapa')) pg.activity = { today: pg.activity.today, days: [] }
  if (hidden.has('atividade')) pg.recent = []
  if (hidden.has('lojas')) pg.stores = []
  // a estante também usa os jogos a 100%
  if (hidden.has('completos')) {
    if (hidden.has('estante')) pg.completed = []
    pg.nearComplete = []
  }
  if (hidden.has('adn')) pg.genres = []
  if (hidden.has('linha')) pg.timeline = []
  out.custom = {
    ...custom,
    cardFree: free,
    blocks,
    song: hidden.has('som') ? null : custom.song,
    topFive: hidden.has('cinco') ? { title: '', items: [] } : custom.topFive,
    shelf: hidden.has('estante') ? [] : custom.shelf
  }
  // acima do limite do servidor (413), as imagens maiores passam a seguir à parte, para o resto caber
  const size = (): number => JSON.stringify(out).length
  if (size() > L.body && out.backgroundUrl) {
    out.backgroundUrl = null
    apart('fundo')
  }
  if (size() > L.body && out.banner.kind === 'file') {
    out.banner = { kind: 'preset', key: BANNER_PRESETS[0].key }
    apart('banner')
  }
  if (size() > L.body && out.avatarUrl?.startsWith('data:')) {
    out.avatarUrl = httpsOnly(p.avatarUrl)
    apart('avatar')
  }
  if (Object.keys(images).length > 0) out.images = images
  return out
}
