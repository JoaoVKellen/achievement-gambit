/** Tipos partilhados entre o núcleo (processo principal) e a interface. Sem dependências de Electron. */

export type Platform = 'steam' | 'epic' | 'ea' | 'ubisoft' | 'gog' | 'native'
export type Origin = 'platform' | 'save' | 'app'
export type RarityTier = 'lendaria' | 'epica' | 'rara' | 'incomum' | 'comum' | 'sem-dados'
export type ThemeChoice = 'sistema' | 'claro' | 'escuro'
export type SteamStatus = 'ok' | 'offline' | 'perfil-privado' | 'chave' | 'erro' | 'sem-chave' | 'sem-conta'

export interface AchievementView {
  id: number
  gameId: number
  gameName: string
  origin: Origin
  platform: Platform | null
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  rarityTier: RarityTier
  xp: number
  /** segundos desde epoch */
  unlockedAt: number | null
  progress: { current: number; total: number } | null
}

export interface GameCard {
  id: number
  name: string
  coverUrl: string | null
  /** appid Steam do jogo (banner, arte do cartão, SteamDB), se tiver ligação à Steam */
  steamAppId: number | null
  platforms: Platform[]
  preferredPlatform: Platform | null
  installed: boolean
  hoursPlayed: number
  /** segundos desde epoch da última sessão */
  lastPlayedAt: number | null
  achievementsUnlocked: number
  achievementsTotal: number
}

export interface GameView extends GameCard {
  /** origin 'platform' ou 'save' */
  official: AchievementView[]
  /** origin 'app' */
  app: AchievementView[]
}

export interface BadgeView {
  id: string
  name: string
  /** 0 nenhum, 1 bronze, 2 prata, 3 ouro, 4 platina */
  tier: 0 | 1 | 2 | 3 | 4
  progress: { current: number; next: number | null }
}

export interface ProfileView {
  name: string | null
  avatarUrl: string | null
  title: string | null
  level: number
  xpTotal: number
  xpIntoLevel: number
  xpForNext: number
  featuredBadges: BadgeView[]
  badges: BadgeView[]
  availableTitles: string[]
  stats: { games: number; hoursPlayed: number; achievements: number; legendary: number }
}

export interface HomeView {
  recentGames: GameCard[]
  recentUnlocks: AchievementView[]
  badgesInProgress: BadgeView[]
  profile: ProfileView
}

export interface TimelineItem {
  kind: 'unlock'
  at: number
  achievement: AchievementView
}

export interface LibraryFilter {
  search?: string
  platform?: Platform
  installedOnly?: boolean
}

export interface AchievementFilter {
  gameId?: number
  origin?: Origin
  platform?: Platform
  rarityTier?: RarityTier
  unlockedOnly?: boolean
}

export interface SettingsView {
  theme: ThemeChoice
  steamStatus: SteamStatus
  /** códigos de erro da última recolha Steam */
  steamErrors: string[]
  hasKey: boolean
  steamName: string | null
}

export type LaunchResult = { ok: boolean; error?: 'sem-executavel' | 'launcher' | 'nao-encontrado' }

export type SetSteamKeyResult = {
  ok: boolean
  name?: string
  error?: 'formato' | 'cifra' | 'sem-conta' | 'chave' | 'perfil-privado' | 'offline' | 'erro'
}

export interface GambitApi {
  getHome(): Promise<HomeView>
  getLibrary(filter: LibraryFilter): Promise<GameCard[]>
  getGame(id: number): Promise<GameView>
  getProfile(): Promise<ProfileView>
  getTimeline(limit: number): Promise<TimelineItem[]>
  getAllAchievements(filter: AchievementFilter): Promise<AchievementView[]>
  play(gameId: number, platform?: Platform): Promise<LaunchResult>
  install(gameId: number, platform: Platform): Promise<LaunchResult>
  refresh(): Promise<void>
  getSettings(): Promise<SettingsView>
  setSteamKey(key: string): Promise<SetSteamKeyResult>
  setTheme(t: ThemeChoice): Promise<void>
  setFeaturedBadges(ids: string[]): Promise<void>
  setTitle(t: string | null): Promise<void>
  /** Devolve a função que cancela a subscrição. */
  onDataChanged(cb: () => void): () => void
}

/** Métodos que passam por ipcRenderer.invoke (todos menos onDataChanged). */
export const INVOKE_METHODS = [
  'getHome',
  'getLibrary',
  'getGame',
  'getProfile',
  'getTimeline',
  'getAllAchievements',
  'play',
  'install',
  'refresh',
  'getSettings',
  'setSteamKey',
  'setTheme',
  'setFeaturedBadges',
  'setTitle'
] as const

export type InvokeMethod = (typeof INVOKE_METHODS)[number]

export const channelOf = (m: InvokeMethod): string => `gambit:${m}`
export const DATA_CHANGED_CHANNEL = 'gambit:data-changed'
