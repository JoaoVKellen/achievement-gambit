/** Tipos partilhados entre o núcleo (processo principal) e a interface. Sem dependências de Electron. */
import type { PetEvent } from './pet/events'
import type { PetApp, PetPointer, PetSettings } from './pet/settings'
import type { PetUnlock, PieceUnlock } from './pet/unlocks'
import type { InStartMenu, WindowsSettings } from './windows'
import type { PadCombo } from './padCombo'
import type { AmbientPalette } from './ambient'
import type { SoundChoice } from './sounds'
import type { AppStyle, ConsoleKey, MyTheme, OwnThemeKey } from './appStyle'
import type { OverlayLayout } from './overlayLayout'
import type { SceneLight } from './sceneLight'
import type { ProfileCustom, ProfileSong } from './profileCustom'
import type { ScenePart, SecretArtKind, SecretSet } from './cosmetics'
import type { BlockFacts, ProfileBlock } from './profileBlocks'
import type { CardChoices, CardImageKind, KnightPose } from './cardFree'
import type { ShortLook } from './profileCustom'
import type { ReactionKind } from './reactions'
import type { FriendPage } from './friendPage'
import type { ConnectRetroResult, RetroView } from './retro'
export type { AvatarFrame, PageBackground, ProfileCustom, SectionKey } from './profileCustom'
export type { AmbientPalette } from './ambient'
export type { OverlayLayout, OverlayWidgetConfig, OverlayWidgetId } from './overlayLayout'
export type { SoundChoice } from './sounds'
import type { SwitchConfirm } from './gamepad'
import type { EmulatorId, SystemId } from './emulation'
export type { PadKind, SwitchConfirm } from './gamepad'

export type Platform = 'steam' | 'epic' | 'ea' | 'ubisoft' | 'gog' | 'xbox' | 'battlenet' | 'rockstar' | 'psn' | 'nintendo' | 'native' | 'emulacao'
export type Origin = 'platform' | 'save' | 'app'
export type RarityTier = 'lendaria' | 'epica' | 'rara' | 'incomum' | 'comum' | 'sem-dados'
/** Aparência do tema escuro: vidro fosco ou painéis sólidos. */
export type LookChoice = 'vidro' | 'solido'
/** Disposição: painéis separados ou tudo num só painel com divisórias. */
export type LayoutChoice = 'blocos' | 'continuo'
/** Tema: escuro suave ou claro suave (botão lua/sol na barra de título). */
export type ModeChoice = 'escuro' | 'claro'
/** Cores: tiradas da arte do jogo em destaque (por defeito) ou as cores fixas da app. */
export type ColorsChoice = 'jogo' | 'app' | 'fundo'
/** Botões e etiquetas das lojas: só o nome, o ícone e o nome, ou só o ícone. */
export type PlatformLabelChoice = 'nome' | 'ambos' | 'icone'
export const PLATFORM_LABEL_CHOICES: readonly PlatformLabelChoice[] = ['nome', 'ambos', 'icone']
export interface Appearance {
  mode: ModeChoice
  /** cores do jogo ou da app (Definições › Aparência) */
  colors: ColorsChoice
  look: LookChoice
  layout: LayoutChoice
  /** tom do tema escuro (chave de DARK_TONES) */
  darkTone: string
  /** tom do tema claro (chave de LIGHT_TONES) */
  lightTone: string
  /** como aparecem os botões e etiquetas das lojas (por defeito só o nome) */
  platformLabels: PlatformLabelChoice
  /** temas completos, cor, letra, menu, peças do Início…; ausente = a app como sempre foi */
  custom?: AppStyle
  /** cor de destaque do Windows (#RRGGBB), quando manda ela (Definições › Windows); só de leitura */
  windowsAccent?: string
}
/** Banner do perfil: imagem pré-definida ou ficheiro do utilizador (imagem ou GIF). */
export type BannerView = { kind: 'preset'; key: string } | { kind: 'file'; url: string }
/** fundo: imagem ou GIF por trás da página do perfil */
export type PageMediaKind = 'banner' | 'avatar' | 'fundo'
/** placa: a imagem própria da linha na lista de amigos; faixa: o banner do perfil cortado para essa linha */
export type MediaKind = PageMediaKind | 'placa' | 'faixa' | CardImageKind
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
  /** lista vinda de outra loja (plano de recurso): ainda ninguém confirmou o desbloqueio */
  pending: boolean
  /** regras de save: confirmada pelo save do jogo, ou o save não a regista (fica sempre por desbloquear) */
  saveState: 'confirmed' | 'unverifiable' | null
  /** RetroAchievements: feita no modo hardcore */
  hardcore?: boolean
  /** está a ser seguida no overlay */
  followed?: boolean
}

export interface GameCard {
  id: number
  name: string
  coverUrl: string | null
  /** appid Steam do jogo (banner, arte do cartão, SteamDB), se tiver ligação à Steam */
  steamAppId: number | null
  platforms: Platform[]
  preferredPlatform: Platform | null
  /** loja guardada com "Lembrar a escolha" */
  chosenPlatform: Platform | null
  /** lojas onde o jogo está instalado neste PC (vazio se não estiver instalado) */
  installedPlatforms: Platform[]
  installed: boolean
  hoursPlayed: number
  /** segundos desde epoch da última sessão */
  lastPlayedAt: number | null
  achievementsUnlocked: number
  achievementsTotal: number
  /** origem das horas: a loja (horas oficiais) ou 'app' (medidas pela app) */
  hoursSource: Platform | 'app'
  /** não instalado e só conhecido por uma conta que foi desligada */
  accountLost: boolean
  /** jogo na biblioteca só por subscrição (Ubisoft+, EA Play) */
  subscription: boolean
  /** jogo partilhado pela Steam Family (de outra pessoa da família) */
  family: boolean
  /** jogo de consola aberto por um emulador do jogador: sistema e emulador ("PS2 · PCSX2") */
  emulation?: GameEmulation | null
  /** arte das vistas da Biblioteca para jogos sem Steam: capa ao alto e logótipo (SteamGridDB) */
  art?: { tall?: string; logo?: string }
  /** género principal na loja da Steam; sem ele ainda não se sabe (ou o jogo não está na Steam) */
  genre?: GenreKey
}

export interface GameEmulation {
  system: SystemId
  /** "PS2", "GameCube"… */
  systemShort: string
  /** emulador que o abre (o escolhido, ou o único que há); null se houver vários por escolher ou nenhum */
  emulator: string | null
  /** ficheiro do jogo */
  path: string
}

/** Emulador encontrado neste PC (Definições › Emulação). */
export interface EmulatorView {
  id: EmulatorId
  name: string
  exePath: string
  /** sistemas que lança (no RetroArch, os que têm núcleo instalado) */
  systems: SystemId[]
  /** juntado à mão (pode sair da lista) */
  manual: boolean
}

export interface RomFolderView {
  system: SystemId
  path: string
}

export interface EmulationView {
  emulators: EmulatorView[]
  folders: RomFolderView[]
  /** emulador escolhido para cada sistema */
  choices: Partial<Record<SystemId, EmulatorId>>
  /** jogos na biblioteca de cada sistema */
  games: Partial<Record<SystemId, number>>
  /** conta do RetroAchievements (0.18.0) */
  retro: RetroView
}

export type ChooseRomResult = { ok: true; path: string } | { ok: false; error: 'cancelado' | 'nao-emulacao' | 'extensao' | 'bloqueada' }

export type AddEmulatorResult = { ok: true; name: string } | { ok: false; error: 'cancelado' | 'desconhecido' | 'nao-encontrado' }
export type AddRomFolderResult = { ok: true; path: string } | { ok: false; error: 'cancelado' | 'invalida' | 'bloqueada' }

export interface GameView extends GameCard {
  /** origin 'platform' ou 'save' */
  official: AchievementView[]
  /** origin 'app' */
  app: AchievementView[]
  /** jogo sem loja (só Nativo): executável, se foi escolhido à mão, argumentos e pasta; null nos jogos de loja */
  native: NativeGameOptions | null
}

export interface NativeGameOptions {
  exePath: string | null
  exeManual: boolean
  launchArgs: string | null
  folder: string | null
}

/** Escolher executável / Adicionar jogo: 'proibido' = a pasta tem ficheiros de cracks ou de emuladores da Steam. */
export type NativeExeError = 'cancelado' | 'nao-exe' | 'nao-encontrado' | 'proibido' | 'loja'
export type ChooseExeResult = { ok: true; exePath: string } | { ok: false; error: NativeExeError }
export type AddNativeGameResult = { ok: true; gameId: number } | { ok: false; error: NativeExeError }

/** Loja (0.15.0): um jogo do catálogo, pelo appid da Steam e o nome. */
export interface StoreGameRef {
  appId: number
  title: string
}
export interface StoreGameView {
  appId: number
  name: string
  /** página da Steam (Acerca de, galeria, requisitos); null sem página ou sem ligação */
  details: GameDetailsView | null
  /** o jogo da biblioteca que já é este (comprado numa loja ou juntado pela Loja); null se não está */
  libraryGameId: number | null
  /** na lista de desejos (id), ou null */
  wishlistId: number | null
}
/** "existe": o jogo já está na biblioteca (gameId é o dele). */
export type AddStoreGameResult = { ok: true; gameId: number } | { ok: false; error: 'existe'; gameId: number }
export interface StoreAchievementView {
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  xp: number
}
/** Conquistas na Steam de um jogo da Loja. "sem-chave": sem a chave da Steam só se sabe quantas são. */
export interface StoreAchievementsView {
  status: 'ok' | 'sem-chave' | 'erro'
  total: number
  list: StoreAchievementView[]
}
/** Mudar imagem de um jogo: escolher um ficheiro do PC, ou voltar à imagem automática. */
export type SetCoverResult = { ok: true } | { ok: false; error: 'cancelado' | 'vazio' | 'grande' | 'formato' | 'steam' }

export type RenameGameResult = { ok: true } | { ok: false; error: 'vazio' | 'existe' | 'loja' }

export interface RequirementLine {
  /** "SO", "Processador"… (null quando a loja não separa) */
  label: string | null
  value: string
}

export interface GameMovie {
  id: number
  name: string
  thumb: string
  /** ficheiro de vídeo direto (mp4/webm), quando a Steam ainda o dá */
  file: string | null
  /** lista HLS (os trailers novos da Steam só vêm assim) */
  hls: string | null
}

/** Página da loja: Acerca de, galeria e requisitos (vindos da Steam, em português quando existe). */
export interface GameDetailsView {
  appId: number
  name: string | null
  shortDescription: string | null
  /** HTML da Steam; a interface só mostra etiquetas seguras (parágrafos, listas, títulos, imagens) */
  aboutHtml: string | null
  developers: string[]
  publishers: string[]
  releaseDate: string | null
  comingSoon: boolean
  genres: string[]
  metacritic: { score: number; url: string | null } | null
  screenshots: { thumb: string; full: string }[]
  movies: GameMovie[]
  requirements: { minimum: RequirementLine[]; recommended: RequirementLine[] }
  storeUrl: string
  /** segundos desde epoch */
  fetchedAt: number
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
  /** emblema escolhido (ao lado da foto da Steam) */
  emblem: string | null
  /** até 3 etiquetas */
  tags: string[]
  /** etiquetas ganhas a jogar (chaves de EARNED_TAGS) */
  earnedTags: string[]
  /** quanto já se fez para cada etiqueta, até ao alvo */
  tagProgress: Record<string, number>
  /** ganhas e ainda por ver no perfil */
  newTags: string[]
  /** os pets, os que já se abriram e o que falta para os outros */
  pets: PetUnlock[]
  /** e as peças de roupa deles */
  pieces: PieceUnlock[]
  /** true se o título foi escrito pelo jogador */
  titleCustom: boolean
  /** efeito aplicado ao título */
  titleEffect: string
  banner: BannerView
  /** avatar carregado pelo jogador (imagem ou GIF); se null usa-se a foto da Steam */
  customAvatarUrl: string | null
  /** nome da Steam (name é o nome a mostrar, se o jogador escreveu um) */
  steamName: string | null
  /** cor, fundo, moldura, banner e secções do perfil (v14) */
  custom: ProfileCustom
  /** imagem ou GIF do fundo da página do perfil */
  backgroundUrl: string | null
  /** imagem ou GIF próprio para a linha na lista de amigos (960 × 120 px) */
  plateUrl: string | null
  /** já há uma faixa do banner cortada para a lista de amigos */
  hasStrip: boolean
  /** as imagens próprias do cartão Novo que estão guardadas, com o que muda quando cada uma muda */
  cardImages: Partial<Record<CardImageKind, string>>
  stats: { games: number; hoursPlayed: number; achievements: number; legendary: number }
}

/** Estado mostrado no perfil: automático (diz o jogo aberto ou "Disponível"), ocupado ou invisível. */
export type ProfileStatus = 'auto' | 'ocupado' | 'invisivel'
export const PROFILE_STATUSES: ProfileStatus[] = ['auto', 'ocupado', 'invisivel']
export const MAX_BIO = 120
export const MAX_SHOWCASE = 5

/** Peça da vitrine, como se guarda (g = jogo, a = conquista desbloqueada). */
export interface ShowcaseRef { kind: 'game' | 'achievement'; id: number }
export type ShowcaseEntry = { kind: 'game'; game: GameCard } | { kind: 'achievement'; achievement: AchievementView }

export type RecentActivity =
  | { kind: 'unlock'; at: number; achievement: AchievementView }
  | { kind: 'session'; at: number; gameId: number; gameName: string; seconds: number }
  | { kind: 'complete'; at: number; gameId: number; gameName: string }
  | { kind: 'start'; at: number; gameId: number; gameName: string }

/** Página do perfil (v6): tudo o que não é o cabeçalho (que vem de ProfileView). */
export interface ProfilePageView {
  bio: string
  status: ProfileStatus
  /** jogo com sessão aberta agora (segundo o vigia de processos) */
  playing: { game: GameCard; startedAt: number } | null
  /** favorito escolhido; sem escolha, o mais jogado */
  favorite: GameCard | null
  favoriteChosen: boolean
  numbers: {
    games: number
    /** lojas com pelo menos um jogo */
    stores: number
    hours: number
    /** horas medidas pela app desde o dia 1 deste mês */
    hoursThisMonth: number
    achievements: number
    achievementsThisMonth: number
    /** média da percentagem feita nos jogos com pelo menos uma conquista (0 a 100) */
    completionPct: number
    /** jogos com todas as conquistas oficiais */
    complete: number
  }
  /** conquista desbloqueada com menos jogadores */
  rarest: AchievementView | null
  showcase: ShowcaseEntry[]
  /** false: a vitrine foi montada pela app (mais jogados e conquistas mais raras) */
  showcaseChosen: boolean
  /** dias com jogo ou desbloqueios no último ano; dia = AAAA-MM-DD na hora local */
  activity: { today: string; days: { day: string; seconds: number; unlocks: number }[] }
  /** da loja com mais horas para a com menos */
  stores: { platform: Platform; hours: number; achievements: number }[]
  recent: RecentActivity[]
  /** do mais recente para o mais antigo */
  completed: { game: GameCard; at: number | null }[]
  /** os mais perto dos 100% (com pelo menos uma conquista feita), da maior percentagem para a menor */
  nearComplete: { game: GameCard; left: number }[]
  /** ADN de jogador: géneros por horas jogadas, do maior para o menor (percentagens do total) */
  genres: { key: GenreKey; pct: number }[]
  /** Linha da vida: marcos do mais antigo para o mais recente */
  timeline: LifeMark[]
}

export const GENRE_NAMES = {
  acao: 'Ação', aventura: 'Aventura', rpg: 'RPG', estrategia: 'Estratégia', simulacao: 'Simulação', corridas: 'Corridas', desporto: 'Desporto',
  puzzle: 'Puzzle', plataformas: 'Plataformas', tiros: 'Tiros', terror: 'Terror', luta: 'Luta', roguelike: 'Roguelike', sobrevivencia: 'Sobrevivência'
} as const
export type GenreKey = keyof typeof GENRE_NAMES

/** first: a primeira conquista; complete: o primeiro jogo a 100%; count: a conquista número n; perfect: o n-ésimo jogo a 100% */
export interface LifeMark { kind: 'first' | 'complete' | 'count' | 'perfect'; at: number; gameName: string; n: number }

/** Uma conquista oficial por fazer, no seguidor do overlay. */
export interface TrackerItem {
  id: number
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  /** null = o jogo não diz o progresso */
  progress: { current: number; total: number } | null
  /** a loja esconde-a: nunca é sugerida e vem tapada na lista */
  hidden: boolean
  followed: boolean
}
export interface TrackerView {
  followed: TrackerItem[]
  /** 'perto' = a mais adiantada; 'comum' = a que mais jogadores têm; null = sem dados para dizer */
  suggestions: { why: 'perto' | 'comum' | null; item: TrackerItem }[]
  /** a Steam não respondeu e o progresso é o que estava no PC: segundos da leitura */
  staleAt: number | null
}
/** limite = já segues 5 neste jogo; indisponivel = já feita, ou não se pode seguir */
export type FollowResult = { ok: true } | { ok: false; error: 'limite' | 'indisponivel' }

/** Quick overlay (Ctrl+Shift+G por cima do jogo). */
export interface OverlayView {
  /** jogo aberto (pelo Ourox, pela loja ou por atalho); se nenhum estiver aberto, o último jogado */
  game: { id: number; name: string; steamAppId: number | null; coverUrl: string | null } | null
  /** há uma sessão aberta neste momento */
  running: boolean
  /** segundos desde epoch, início da sessão aberta */
  sessionStartedAt: number | null
  sessionUnlocks: number
  sessionXp: number
  /** as conquistas que segues e as sugeridas */
  tracker: TrackerView
  /** conquistas oficiais do jogo: total 0 = ainda não há lista; unlocked = total = todas feitas */
  achievements: { total: number; unlocked: number }
  hotkey: string
  /** Steam Deck: os botões do comando que o abrem e fecham ("View + Menu") */
  padCombo?: string
  /** tema de consola ativo: os painéis do overlay ficam com a forma dele */
  skin?: ConsoleKey
  /** a cor viva desse tema (#RRGGBB), conforme a opção "Cor" */
  tint?: string
}

/**
 * Avisos do processo principal às janelas do overlay: arrange = abrir já em "Arrumar widgets";
 * chat = escrever no chat (atalho); chat-end = a janela dos fixos voltou a deixar passar os cliques;
 * message = chegou uma mensagem do Discord.
 */
export type OverlayEvent = { kind: 'arrange' } | { kind: 'chat' } | { kind: 'chat-end' } | { kind: 'message'; friendId: string }
  /** o overlay vai fechar (os widgets voltam para a ilha) ou voltou a abrir a meio */
  | { kind: 'closing' } | { kind: 'opening' }
  /** aos fixos: a conversa com este amigo já se viu no overlay */
  | { kind: 'seen'; friendId: string }
  /** conquistas e desafios para a ilha mostrar */
  | { kind: 'news'; items: ToastPayload[] }
  /** uma conquista seguida avançou */
  | { kind: 'progress'; name: string; iconUrl: string | null; current: number; total: number }
  /** à janela da app: abre a página deste jogo (botão do overlay) */
  | { kind: 'open-game'; gameId: number }
  /** à janela da app: um link que um amigo mandou */
  | { kind: 'open-store'; appId: number }
  | { kind: 'open-friend'; id: string }
  /** à janela da app: as opções do pet (menu dele) */
  | { kind: 'open-pet' }

/** Botões da ilha, ou { volume } de 0 a 100 */
export type MediaCommand = 'toggle' | 'next' | 'previous' | { volume: number }
export const isMediaCommand = (c: unknown): c is MediaCommand =>
  c === 'toggle' || c === 'next' || c === 'previous' ||
  (!!c && typeof c === 'object' && Number.isInteger((c as { volume?: unknown }).volume) && (c as { volume: number }).volume >= 0 && (c as { volume: number }).volume <= 100)
/** O que está a tocar, lido da sessão de multimédia do Windows. */
export type MusicSource = 'windows' | 'spotify'
export interface MediaState {
  source: MusicSource
  /** app que toca (Spotify, Chrome, …) */
  app: string
  title: string
  artist: string
  album: string
  playing: boolean
  /** segundos */
  position: number
  duration: number
  /** milissegundos desde epoch em que a posição foi lida */
  updatedAt: number
  /**
   * 0 a 100: o volume da app no misturador do Windows, ou o do aparelho onde o Spotify toca.
   * Ausente quando não se pode mudar (a ilha não mostra o controlo).
   */
  volume?: number
  /** capa em data:image/…;base64 (Windows) ou https://i.scdn.co/… (Spotify), ou null */
  cover: string | null
  /** Spotify: a playlist (ou álbum) de onde vem a faixa, spotify:playlist:…, e a própria faixa */
  contextUri?: string | null
  itemUri?: string | null
  /** Spotify: a app passou a quota de pedidos e o Spotify só volta a responder a esta hora (ms desde epoch) */
  limitedUntil?: number
}

/** Uma playlist da conta do Spotify, para a ilha da música. */
export interface MusicPlaylist {
  id: string
  /** spotify:playlist:… */
  uri: string
  name: string
  /** capa (https, dos servidores de imagens do Spotify) ou null */
  cover: string | null
  /** número de músicas; null quando o Spotify não o dá (playlists de outras pessoas) */
  tracks: number | null
  collaborative: boolean
  /** nome de quem a criou */
  owner: string
}

/** Uma música de uma playlist do Spotify. */
export interface MusicTrack {
  /** spotify:track:… ou spotify:episode:… */
  uri: string
  name: string
  artist: string
  /** segundos */
  duration: number
  /** capa do álbum (só nos resultados da pesquisa) */
  cover?: string | null
  /** spotify:album:… da música (só nos resultados da pesquisa): tocar a partir dela continua pelo álbum */
  album?: string | null
}

/** O Spotify recusou um pedido: o código HTTP (0 = sem ligação) e a mensagem dele, para se ver o que falhou. */
export interface SpotifyFailure {
  /** código HTTP do Spotify (0 = sem ligação ou sem resposta a tempo) */
  status: number
  /** a mensagem de erro do próprio Spotify, curta */
  detail?: string
  /** 429: o Spotify só volta a aceitar pedidos a esta hora (ms desde epoch) */
  until?: number
}

/** Pesquisa no Spotify inteiro: até 10 músicas e 10 playlists. */
export type MusicSearch =
  | { state: 'ok'; tracks: MusicTrack[]; playlists: MusicPlaylist[] }
  | { state: 'windows' | 'reconnect' }
  | ({ state: 'offline' } & Partial<SpotifyFailure>)

/** As músicas de uma playlist, ou o erro do Spotify. */
export type MusicTracks = { state: 'ok'; tracks: MusicTrack[] } | ({ state: 'error' } & SpotifyFailure)

/**
 * As playlists para a ilha: ok; windows = a fonte é o Windows (ou o Spotify não está ligado);
 * reconnect = falta a permissão nova (ligar outra vez em Definições › Música); offline = o Spotify não respondeu.
 */
export type MusicLibrary =
  | { state: 'ok'; playlists: MusicPlaylist[] }
  | { state: 'windows' | 'reconnect' }
  | ({ state: 'offline' } & Partial<SpotifyFailure>)

/** Resultado de pôr uma playlist a tocar. no-device = nenhum Spotify aberto; premium = a conta não é Premium. */
export type PlayResult = 'ok' | 'no-device' | 'premium' | 'reconnect' | 'limited' | 'failed'

/** Notícia oficial de um jogo (anúncio do criador na Steam). */
export interface NewsItem {
  id: string
  gameId: number
  gameName: string
  steamAppId: number
  title: string
  excerpt: string
  /** segundos desde epoch */
  date: number
}

export interface HomeView {
  recentGames: GameCard[]
  recentUnlocks: AchievementView[]
  badgesInProgress: BadgeView[]
  profile: ProfileView
  /** Quase a cair: conquistas com o progresso mais perto do fim */
  closest: AchievementView[]
  /** Neste dia: o que aconteceu neste dia do ano, em anos anteriores */
  onThisDay: OnThisDayItem[]
  /** Continuar noutro aparelho: o último jogo aberto num dos aparelhos ligados, enquanto não se continua neste */
  elsewhere: ElsewhereView | null
}

export interface ElsewhereView {
  /** installed diz se está instalado neste aparelho */
  game: GameCard
  /** nome do aparelho onde se abriu */
  device: string
}

/** complete: o jogo chegou aos 100% nesse dia; first: a primeira sessão; unlock: a conquista mais rara do dia */
export interface OnThisDayItem {
  kind: 'complete' | 'first' | 'unlock'
  /** segundos desde epoch */
  at: number
  years: number
  gameId: number
  gameName: string
  /** nome da conquista (só em unlock) */
  name: string | null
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
  notInstalledOnly?: boolean
}

export interface AchievementFilter {
  gameId?: number
  origin?: Origin
  platform?: Platform
  rarityTier?: RarityTier
  unlockedOnly?: boolean
}

/** Lojas que se ligam por login na página oficial (a Steam continua com a chave pessoal). */
export type AccountId = 'gog' | 'epic' | 'xbox' | 'ubisoft' | 'ea' | 'rockstar' | 'psn' | 'nintendo'
export const ACCOUNT_IDS: AccountId[] = ['gog', 'epic', 'xbox', 'ubisoft', 'ea', 'rockstar', 'psn', 'nintendo']
export type AccountStatus = 'desligado' | 'ligado' | 'expirada' | 'erro'

export interface AccountView {
  id: AccountId
  status: AccountStatus
  /** nome na loja, quando ligado */
  userName: string | null
  /** jogos encontrados na conta na última recolha */
  gameCount: number | null
}

export type ConnectAccountResult = { ok: boolean; name?: string; error?: 'cancelado' | 'cifra' | 'offline' | 'erro' }

/** Big Picture: onde a página da loja aparece dentro da janela, em pontos dela. */
export interface LoginFrame { x: number; y: number; width: number; height: number }
/** O comando a fazer de rato na página da loja. */
export type LoginPad = { kind: 'move'; dx: number; dy: number } | { kind: 'scroll'; dy: number } | { kind: 'click' } | { kind: 'cancel' }

export interface AutoDetectView {
  platform: 'battlenet'
  installed: number
}

export interface SettingsView {
  appearance: Appearance
  steamStatus: SteamStatus
  /** sem a Steam neste aparelho, o nome do que a tem e lhe passa os dados */
  steamFrom: string | null
  /** códigos de erro da última recolha Steam */
  steamErrors: string[]
  hasKey: boolean
  steamName: string | null
  accounts: AccountView[]
  /** lojas sem conta para ligar (Battle.net, Rockstar): jogos instalados encontrados neste PC */
  autoDetected: AutoDetectView[]
  /** versão instalada (null em desenvolvimento) */
  appVersion: string | null
  /** pop-up de conquista desbloqueada */
  notifications: NotificationsView
  /** pastas onde a app procura jogos sem loja: as encontradas sozinha (D:\Games…) e as juntadas */
  gameFolders: { auto: string[]; custom: string[] }
  /** chaves das fontes de preços guardadas neste PC */
  priceKeys: Record<PriceSourceId, boolean>
  /** chave da SteamGridDB (imagens dos jogos sem capa) guardada neste PC */
  imageKey: boolean
  /** jogos partilhados pela Steam Family (0.14.0) */
  steamFamily: SteamFamilyView
  /** atalho do quick overlay, no formato do Electron ("CommandOrControl+Shift+G") */
  overlayHotkey: string
  /** Steam Deck: botões do comando que abrem o overlay no Modo de Jogo; não existe no Windows */
  padCombo?: PadCombo
  /** widgets do overlay e fixos no jogo */
  overlayLayout: OverlayLayout
  /** música da ilha: sessão de multimédia do Windows ou a conta do Spotify */
  music: { source: MusicSource; spotifyConnected: boolean; spotifyClientId: string | null; redirectUri: string; /** ligado antes das playlists: falta dar a permissão nova */ spotifyNeedsReconnect: boolean }
  /** modo Big Picture (0.12.0) */
  bigPicture: BigPictureSettings
  /** fechar a janela deixa a app em segundo plano, com o ícone junto ao relógio (0.16.2) */
  closeToTray: boolean
  /** perguntar "Onde ficaste?" no resumo da sessão */
  askNote: boolean
  /** iniciar com o Windows; null quando não dá (versão de desenvolvimento) */
  openAtLogin: boolean | null
  /** o que o Ourox faz no Windows; não existe na Steam Deck */
  windows?: WindowsSettings
  /** o pet do ecrã; não existe na Steam Deck */
  pet?: PetSettings
  petUnlocks?: PetUnlock[]
  pieceUnlocks?: PieceUnlock[]
  /** outra app já usa as teclas da procura rápida */
  quickTaken?: boolean
}

export type SteamFamilyStatus = 'desligado' | 'ligado' | 'sem-familia' | 'expirada' | 'erro'
export interface SteamFamilyView {
  status: SteamFamilyStatus
  /** nome da família na Steam */
  name: string | null
  /** jogos partilhados contigo (sem os teus) */
  gameCount: number | null
  members: number | null
}
/** status: o que a primeira leitura encontrou (com a conta ligada pode não haver família) */
export type ConnectSteamFamilyResult = { ok: true; status: SteamFamilyStatus } | { ok: false; error: 'cancelado' | 'offline' | 'recusado' | 'erro' }

/** O que fazer quando se liga um comando: perguntar, mudar logo para o Big Picture ou nada. */
export type ControllerChoice = 'perguntar' | 'sempre' | 'nunca'
export const CONTROLLER_CHOICES: ControllerChoice[] = ['perguntar', 'sempre', 'nunca']
export interface BigPictureSettings {
  onController: ControllerChoice
  /** botão de confirmar na Switch: à direita (A) ou em baixo, como no Xbox */
  switchConfirm: SwitchConfirm
  /** bolso: menu em cruz, como nas consolas portáteis de 2005; prisma, cinema e conves: os mesmos da Aparência */
  theme: BpTheme
  /** Bolso: a cor de um mês (0 a 11), ou null para mudar sozinha todos os meses */
  tint: number | null
  /** prisma, cinema e conves: a cor escolhida, pela ordem de OPTIONS; cada tema guarda a sua */
  color: number
  /** Bolso: sons do menu */
  sounds: boolean
  /** letras maiores, para se lerem no ecrã da Steam Deck ou de longe; na Deck começa ligado. No Bolso cresce o menu todo */
  bigText: boolean
}

export type BpTheme = 'ourox' | 'bolso' | 'prisma' | 'cinema' | 'conves'
/** Os que se podem escolher. O Cristal (prisma) saiu na 0.41.1, a pedido: continua feito, e volta pondo-o aqui. */
export const BP_THEMES: readonly BpTheme[] = ['ourox', 'bolso', 'cinema', 'conves']

export const TOAST_POSITIONS = [
  'superior-esquerdo', 'superior-centro', 'superior-direito',
  'inferior-esquerdo', 'inferior-centro', 'inferior-direito'
] as const
export type ToastPosition = (typeof TOAST_POSITIONS)[number]

export interface NotificationSettings {
  enabled: boolean
  position: ToastPosition
  /** som do pop-up: um dos sons da app, o ficheiro do utilizador ou nenhum */
  sound: SoundChoice
  /** 0 a 100 */
  volume: number
}

export interface NotificationsView extends NotificationSettings {
  /** nome do ficheiro de som escolhido pelo utilizador, se houver */
  customSound: string | null
}

/** Som pronto a tocar (data:audio/...) e o volume, de 0 a 1. */
export interface NotificationSoundData {
  url: string
  volume: number
}

export type SetSoundFileResult = { ok: true } | { ok: false; error: 'formato' | 'grande' | 'vazio' }

/** Conteúdo de um pop-up de conquista (janela própria, por cima do jogo). */
export type ToastPayload =
  | {
      kind: 'unlock'
      gameName: string
      name: string
      description: string | null
      iconUrl: string | null
      xp: number
      rarityTier: RarityTier
      rarityPct: number | null
      dark: boolean
      test?: boolean
      /** para os avisos dos temas de consola: o objeto do género e a imagem do jogo */
      genre?: GenreKey
      imageUrl?: string
    }
  | { kind: 'summary'; count: number; xp: number; dark: boolean }
  | { kind: 'price'; title: string; price: number; currency: string; shop: string; target: number; imageUrl: string | null; dark: boolean }
  | { kind: 'challenge'; title: string; xp: number; rewardTitle: string | null; dark: boolean }
  /** etiquetas do perfil ganhas (várias de uma vez juntam-se num só aviso) */
  | { kind: 'tag'; /** em vez de etiquetas, pets ou peças de roupa que se abriram */ what?: 'pet' | 'roupa'; names: string[]; dark: boolean }

export type LaunchResult = {
  ok: boolean
  error?: 'sem-executavel' | 'launcher' | 'nao-encontrado' | 'sem-emulador' | 'escolher-emulador' | 'sem-ficheiro' | 'sem-heroic' | 'so-windows' | 'save-em-troca'
  /** jogos de emulação: o sistema e, em 'escolher-emulador', os emuladores à escolha */
  system?: SystemId
  emulators?: { id: EmulatorId; name: string }[]
}

/** Fontes de preços que pedem chave pessoal (guardada cifrada, só no PC). */
export type PriceSourceId = 'ggdeals'
/** Todas as fontes do separador Comprar: Steam e Allkeyshop não pedem chave. */
export type PriceSource = 'steam' | 'allkeyshop' | PriceSourceId

export interface PriceOffer {
  shop: string
  /** oficial = loja autorizada pela editora; keys = mercado de revenda */
  kind: 'oficial' | 'keys'
  /** preço final, já com o código de desconto quando há */
  price: number
  /** preço sem desconto (null se a fonte não o dá) */
  regular: number | null
  /** desconto em % */
  cut: number
  voucher: string | null
  url: string
  currency: string
  /** edição, quando não é a normal (Deluxe, GOTY…) */
  edition?: string | null
  /** onde a key ativa (EU, Global, Steam…), quando a fonte diz */
  region?: string | null
  /** o botão abre a página do comparador em vez da loja */
  via?: 'allkeyshop' | 'ggdeals'
}

export interface PriceLow {
  price: number
  currency: string
  shop: string | null
  /** segundos */
  at: number | null
}

export interface GamePricesView {
  status: 'ok' | 'nao-encontrado' | 'sem-ligacao'
  /** segundos; a parte mais antiga dos preços mostrados */
  fetchedAt: number | null
  keys: Record<PriceSourceId, boolean>
  cheapest: PriceOffer | null
  cheapestOfficial: PriceOffer | null
  /** do mais barato para o mais caro */
  official: PriceOffer[]
  /** o mais barato das lojas de keys */
  keyshop: PriceOffer | null
  /** lojas de keys loja a loja (Allkeyshop), da mais barata para a mais cara */
  keyshops: PriceOffer[]
  /** página do jogo na Allkeyshop, com todas as ofertas */
  allkeyshopUrl: string | null
  /** página do jogo no GG.deals, com todas as ofertas */
  ggdealsUrl: string | null
  /** mínimo histórico nas lojas oficiais */
  historyLow: PriceLow | null
  /** mínimo histórico nas lojas de keys */
  historyLowKeys: PriceLow | null
  /** lojas onde o jogador já tem o jogo */
  owned: Platform[]
  /** fontes que falharam nesta leitura (mostram-se os últimos preços guardados) */
  problems: { source: PriceSource; kind: 'limite' | 'chave' | 'erro' }[]
}

/** Descobrir: o preço mais baixo agora entre a Steam, as outras lojas oficiais e as lojas de keys. */
export interface BestPrice {
  price: number
  currency: string
  /** loja onde está esse preço (Steam, Kinguin, GG.deals…) */
  shop: string
  /** keys = loja de revenda, mostrada com etiqueta */
  kind: 'oficial' | 'keys'
  /** desconto face ao preço normal da Steam, em % (0 quando não se sabe) */
  cut: number
}

/** Descobrir: um jogo da lista de desejos, com os preços guardados (de 6 em 6 horas). */
export interface WishlistItemView {
  id: number
  appId: number | null
  title: string
  imageUrl: string | null
  /** 'steam': veio da lista da Steam; 'app': juntado aqui */
  source: 'steam' | 'app'
  /** segundos */
  addedAt: number
  /** preço alvo em euros, ou null */
  target: number | null
  /** alerta de preço ligado */
  alert: boolean
  /** loja oficial mais barata agora */
  official: PriceOffer | null
  /** loja de keys mais barata agora */
  keyshop: PriceOffer | null
  /** o mais barato dos dois */
  best: PriceOffer | null
  /** mínimo histórico (oficial ou keys, o mais baixo) */
  historyLow: PriceLow | null
  /** o melhor preço está no alvo ou abaixo */
  atTarget: boolean
  /** já está na biblioteca */
  owned: boolean
  allkeyshopUrl: string | null
  ggdealsUrl: string | null
  /** segundos; null se ainda não há preços */
  fetchedAt: number | null
  /** ainda não saiu na Steam: a data de lançamento como a loja a mostra (null = por anunciar); null = já saiu ou sem dados */
  soon?: { date: string | null } | null
}

/** Descobrir: uma promoção da página de ofertas da Steam. */
export interface PromoView {
  appId: number
  name: string
  imageUrl: string | null
  price: number
  regular: number
  cut: number
  currency: string
  /** segundos; null quando a Steam não diz */
  endsAt: number | null
  owned: boolean
  /** na lista de desejos (id), ou null */
  wishlistId: number | null
  /** mínimo histórico das lojas oficiais, quando já se sabe */
  historyLow: number | null
  /** o preço de hoje é o mais baixo de sempre */
  atHistoryLow: boolean
  /** o preço mais baixo agora: o da Steam ou o de outra loja, quando é mais barato */
  best: BestPrice
}

export type WishlistStatus = 'ok' | 'sem-chave' | 'sem-conta' | 'privada' | 'offline'

export interface DiscoverView {
  /** destaque: a maior promoção da lista de desejos, ou a maior promoção da Steam que o jogador não tem */
  featured: { promo: PromoView; keyshop: PriceOffer | null; inWishlist: boolean } | null
  wishlist: WishlistItemView[]
  /** estado da importação da lista da Steam */
  wishlistStatus: WishlistStatus
  /** segundos da última importação da lista da Steam */
  wishlistSyncedAt: number | null
  promos: PromoView[]
  /** segundos da última leitura das promoções */
  promosAt: number | null
  /** a Descobrir está a atualizar preços em segundo plano */
  refreshing: boolean
}

/** Resultado da pesquisa na loja da Steam. */
export interface StoreSearchResult {
  appId: number
  name: string
  imageUrl: string | null
  /** euros; null se for gratuito ou ainda sem preço */
  price: number | null
  /** o preço mais baixo conhecido (Steam ou outra loja já vista); null sem preço */
  best: BestPrice | null
  owned: boolean
  wishlistId: number | null
}

/** Descobrir › Explorar: predefinições como as da Allkeyshop. */
export type ExplorePreset = 'promo' | 'pop' | 'new' | 'soon' | 'deckv' | 'deckp' | 'u5' | 'u10' | 'free' | 'pre' | 'low'
export type ExploreStore = 'all' | 'steam' | 'epic' | 'gog'
export type ExploreSort = 'pop' | 'cut' | 'price' | 'date'
export type ExploreGenre = 'acao' | 'aventura' | 'rpg' | 'estrategia' | 'indie' | 'corrida' | 'desporto' | 'simulacao'

export interface ExploreQuery {
  preset: ExplorePreset
  store: ExploreStore
  sort: ExploreSort
  genre: ExploreGenre | null
  /** só o que não está na biblioteca */
  notOwned: boolean
  /** só jogos com conquistas */
  withAch: boolean
  /** página, a contar de 0 (24 jogos cada) */
  page: number
  /** procurar pelo nome (barra de pesquisa da Descobrir); vazio ou ausente = sem pesquisa */
  term?: string
}

/** Um jogo do Explorar, com o preço mais baixo entre a loja e as keys. */
export interface ExploreItem {
  /** "steam:123", "gog:456", "epic:slug" (para abrir a página e para o React) */
  key: string
  /** lojas onde está (a primeira é a de onde veio) */
  stores: ('steam' | 'epic' | 'gog')[]
  appId: number | null
  name: string
  imageUrl: string | null
  /** texto da data de lançamento, como a loja o dá; null sem data */
  released: string | null
  soon: boolean
  preorder: boolean
  isNew: boolean
  deck: 'verificado' | 'jogavel' | null
  free: boolean
  /** preço da loja oficial mais barata; null sem preço (por anunciar ou grátis) */
  official: { price: number; regular: number; cut: number; currency: string; shop: string } | null
  /** o mais barato agora (loja ou keys); null sem preço */
  best: BestPrice | null
  atHistoryLow: boolean
  owned: boolean
  wishlistId: number | null
}

/** Loja › Jogos grátis: oferta de uma loja por tempo limitado */
export type GiveawayStore = 'epic' | 'steam' | 'gog' | 'ubisoft' | 'itch' | 'battlenet' | 'ea' | 'prime' | 'outra'
export interface Giveaway {
  id: number
  title: string
  store: GiveawayStore
  /** valor normal em dólares, como a fonte o dá; null sem valor */
  worth: number | null
  imageUrl: string | null
  /** segundos; null quando a loja não diz quando acaba */
  endsAt: number | null
  url: string
}
export interface GiveawaysView {
  items: Giveaway[]
  /** a fonte não respondeu (mostra-se a última lista lida) */
  problem: boolean
}
/** jogo do catálogo da Allkeyshop que a pesquisa das lojas não encontrou */
export interface CatalogMatch {
  name: string
  url: string
}

export interface ExplorePage {
  items: ExploreItem[]
  /** jogos no catálogo com estes filtros (aproximado quando junta lojas) */
  total: number
  hasMore: boolean
  /** lojas que não responderam (mostra-se o resto) */
  problems: ('steam' | 'epic' | 'gog')[]
  /** a loja escolhida não tem esta lista (ex.: Steam Deck na GOG); texto para o ecrã */
  note: string | null
}

/** Juntar à lista de desejos: da pesquisa ou das promoções da Steam. */
export interface WishlistAdd {
  appId: number
  title: string
  imageUrl?: string | null
}

/** Ligações que a Descobrir abre no navegador (o endereço é feito no núcleo). */
export type DiscoverLink =
  | { to: 'allkeyshop' | 'ggdeals' }
  | { to: 'steam'; appId: number }
  | { to: 'ofertas'; wishlistId: number }
  | { to: 'explorar'; key: string }

/** Conquistas › Backlog: um jogo começado que ainda não está a 100%. */
export interface BacklogItem {
  gameId: number
  name: string
  coverUrl: string | null
  steamAppId: number | null
  platforms: Platform[]
  unlocked: number
  total: number
  /** conquistas que faltam e quantas delas são raras (menos de 10% dos jogadores) */
  left: number
  leftRare: number
  /** horas até aos 100% ao ritmo do jogador neste jogo (raras contam a dobrar); null sem dados para estimar */
  hoursLeft: number | null
  hoursPlayed: number
  /** segundos */
  lastPlayedAt: number | null
}

export interface BacklogView {
  items: BacklogItem[]
  /** tirados do backlog pelo jogador (ainda por acabar) */
  hidden: { gameId: number; name: string }[]
  totals: { games: number; left: number; hoursLeft: number; xpLeft: number }
}

export type ChallengeKind = 'raras' | 'dias-seguidos' | 'acabar-backlog' | 'esquecido' | 'conquistas' | 'horas' | 'mes-backlog' | 'mes-conquistas'

export interface ChallengeView {
  id: number
  period: 'semana' | 'mes'
  kind: ChallengeKind
  title: string
  description: string
  progress: number
  target: number
  /** unidade do progresso ("h" para horas) */
  unit: string | null
  xp: number
  rewardTitle: string | null
  completedAt: number | null
  /** jogo sugerido (acabar um jogo do backlog) */
  hintGameId: number | null
  canSwap: boolean
}

export interface ChallengesView {
  week: ChallengeView[]
  month: ChallengeView | null
  /** segundos: fim da semana (domingo às 23:59:59) e do mês, na hora do PC */
  weekEndsAt: number
  monthEndsAt: number
  /** já se usou a troca desta semana */
  swapUsed: boolean
}

export type SetPriceKeyResult = { ok: true; checked: boolean } | { ok: false; error: 'formato' | 'cifra' | 'invalida' }

export type SetSteamKeyResult = {
  ok: boolean
  name?: string
  error?: 'formato' | 'cifra' | 'sem-conta' | 'chave' | 'perfil-privado' | 'offline' | 'erro'
}

/** Definições › Aparelhos: telemóveis ligados a este PC e o código para ligar outro. */
export interface MobileView {
  /** false sem a cifra do sistema: as chaves não se podiam guardar em segurança */
  available: boolean
  devices: { id: string; name: string | null; linkedAt: number; seenAt: number | null }[]
  /** já não cabem mais telemóveis */
  full: boolean
  /** until: milissegundos */
  pairing: { code: string; link: string; until: number } | null
  problem: 'rede' | null
}

/** Definições › Aparelhos: o mesmo Ourox no PC e na Steam Deck. */
export interface DevicesView {
  /** false sem a cifra do sistema: as chaves não se podiam guardar em segurança */
  available: boolean
  linked: boolean
  /** a aparência e os avisos também são iguais aos dos outros */
  sameLook: boolean
  /** os outros aparelhos; name null enquanto não enviou nada. Datas em milissegundos */
  devices: { id: string; name: string | null; kind: 'pc' | 'deck' | null; sentAt: number | null }[]
  /** já não cabem mais aparelhos */
  full: boolean
  /** código à espera de ser escrito no outro aparelho */
  pairing: { code: string; until: number } | null
  /** código já lido neste aparelho, à espera do sim */
  preview: DevicesPreview | null
  /** última vez que ficou tudo igual (milissegundos) */
  syncedAt: number | null
  problem: 'rede' | 'codigo' | 'cheio' | 'versao' | 'removido' | 'copia' | 'dados' | null
}
export interface DevicesPreview {
  from: string[]
  sessions: number
  seconds: number
  unlocks: number
  appUnlocks: number
  games: number
  levelNow: number
  levelAfter: number
}

/** Porque a última cópia do save não se fez. */
export type SaveProblem = 'grande' | 'cheio' | 'a-mudar' | 'sem-pasta' | 'falhou'
export interface SaveCopyView {
  id: string
  /** segundos */
  at: number
  /** sessao = ao fechar o jogo; pedida = pelo botão; antes = o save que estava antes de uma reposição */
  kind: 'sessao' | 'pedida' | 'antes'
  files: number
  bytes: number
}
export interface SavesView {
  /** desconhecido = não se sabe onde o jogo guarda; sem-save = sabe-se, mas ainda não há lá nada */
  status: 'ok' | 'sem-save' | 'desconhecido' | 'sem-suporte'
  /** ligado nas Definições; desligado, a app não lê nem copia saves e a página do jogo não os mostra */
  on: boolean
  folders: string[]
  /** a pasta foi escolhida pelo jogador */
  chosen: boolean
  /** a loja leva o save deste jogo para a cloud dela */
  cloud: boolean
  problem: SaveProblem | null
  copies: SaveCopyView[]
}
export interface SaveCopySettings {
  on: boolean
  maxGb: number
  choices: number[]
  folder: string
  /** a pasta escolhida não está ligada (disco externo) */
  missing: boolean
}
export type RestoreSaveResult =
  /** same = o save já era igual a esta cópia; undo = a cópia do que lá estava */
  | { ok: true; same: boolean; undo: string | null }
  | { ok: false; error: 'aberto' | 'por-ver' | 'sem-copia' | 'estragada' | 'sem-lugar' | 'sem-pasta' | 'grande' | 'falhou' }
export type CopySaveResult = 'ok' | 'igual' | 'sem-save' | 'aberto' | SaveProblem
export type ChooseSaveFolderResult = { ok: true } | { ok: false; error: 'cancelado' | 'proibida' | 'larga' | 'ilegivel' }

export interface OuroxApi {
  getSaves(gameId: number): Promise<SavesView>
  copySave(gameId: number): Promise<CopySaveResult>
  restoreSave(gameId: number, copyId: string): Promise<RestoreSaveResult>
  /** escolher = abre a janela do sistema; lista = volta ao sítio conhecido */
  setSaveFolder(gameId: number, how: 'escolher' | 'lista'): Promise<ChooseSaveFolderResult>
  getSaveSettings(): Promise<SaveCopySettings & { used: number }>
  setSaveSettings(p: { on?: boolean; maxGb?: number }): Promise<void>
  /** passa as cópias para outra pasta; false se foi cancelado */
  moveSaveCopies(): Promise<boolean>
  getDevices(): Promise<DevicesView>
  /** troca já o que houver de novo com os outros aparelhos */
  syncDevices(): Promise<DevicesView>
  /** mostra um código para escrever no outro aparelho */
  startDevicePairing(): Promise<DevicesView>
  cancelDevicePairing(): Promise<DevicesView>
  /** escreve o código do outro aparelho: mostra o que vai mudar, sem mexer em nada */
  enterDeviceCode(code: string): Promise<DevicesView>
  confirmDeviceLink(): Promise<DevicesView>
  cancelDeviceLink(): Promise<DevicesView>
  /** desliga este aparelho; undo tira também o que veio dos outros */
  unlinkThisDevice(undo: boolean): Promise<DevicesView>
  removeDevice(id: string): Promise<DevicesView>
  setDeviceSameLook(on: boolean): Promise<DevicesView>
  getMobile(): Promise<MobileView>
  /** pergunta ao servidor se o código já foi lido e quando cada telemóvel recebeu dados */
  refreshMobile(): Promise<MobileView>
  startMobilePairing(): Promise<MobileView>
  cancelMobilePairing(): Promise<MobileView>
  unlinkMobile(id: string): Promise<MobileView>
  getHome(): Promise<HomeView>
  /** Descobrir: lista de desejos, promoções e destaque (dados guardados; atualiza em segundo plano) */
  getDiscover(): Promise<DiscoverView>
  /** pede já a lista da Steam, as promoções e os preços (o ecrã atualiza quando acabar) */
  refreshDiscover(): Promise<void>
  addToWishlist(item: WishlistAdd): Promise<void>
  removeFromWishlist(id: number): Promise<void>
  /** preço alvo em euros (null tira o alvo) */
  setWishlistTarget(id: number, target: number | null): Promise<void>
  setWishlistAlert(id: number, on: boolean): Promise<void>
  /** pesquisa na loja da Steam, para juntar à lista de desejos */
  searchStore(term: string): Promise<StoreSearchResult[]>
  /** Loja › Jogos grátis */
  getGiveaways(): Promise<GiveawaysView>
  openGiveaway(id: number): Promise<void>
  /** jogos do catálogo da Allkeyshop com este nome (para lá do que as lojas devolvem) */
  searchCatalog(term: string): Promise<CatalogMatch[]>
  /** Descobrir › Explorar: uma página do catálogo das lojas (os preços das keys chegam a seguir) */
  getExplore(q: ExploreQuery): Promise<ExplorePage>
  openDiscoverLink(link: DiscoverLink): Promise<void>
  /** Conquistas › Backlog */
  getBacklog(): Promise<BacklogView>
  /** tira (ou volta a pôr) um jogo no backlog */
  setBacklogHidden(gameId: number, hidden: boolean): Promise<void>
  /** Início › Desafios da semana e do mês (cria os que faltam) */
  getChallenges(): Promise<ChallengesView>
  /** troca um desafio da semana por outro (um por semana) */
  swapChallenge(id: number): Promise<ChallengesView>
  /** notícias da Steam dos jogos jogados há menos tempo (vazio sem internet) */
  getNews(): Promise<NewsItem[]>
  /** as conquistas que faltam no jogo, as mais adiantadas primeiro */
  getTrackerList(gameId: number): Promise<TrackerItem[]>
  /** segue ou deixa de seguir uma conquista (até 5 por jogo) */
  setFollowed(achievementId: number, on: boolean): Promise<FollowResult>
  /** quick overlay: sessão e conquistas a seguir */
  getOverlay(): Promise<OverlayView>
  /** música a tocar no Windows, ou null */
  getMedia(): Promise<MediaState | null>
  mediaControl(cmd: MediaCommand): Promise<void>
  /** abre o Spotify (a app, se estiver instalada; senão, o leitor no navegador) */
  openMusicApp(): Promise<void>
  /** as playlists da conta do Spotify (guardadas 2 min) */
  getMusicLibrary(): Promise<MusicLibrary>
  /** as músicas de uma playlist (até 100) */
  getPlaylistTracks(id: string): Promise<MusicTracks>
  /** procura músicas e playlists em todo o Spotify */
  searchMusic(query: string): Promise<MusicSearch>
  /**
   * Põe uma playlist a tocar, desde o início ou a partir de uma música; sem playlist (null), toca só a
   * música. Abre o Spotify se estiver fechado.
   */
  playMusic(playlistUri: string | null, trackUri?: string | null): Promise<PlayResult>
  /** Banda sonora de um perfil: toca no Spotify ligado ou, se não der, abre a música no Spotify do navegador */
  playProfileSong(song: ProfileSong): Promise<'playing' | 'opened'>
  /** foto da Steam ou do Discord em data:, para o cartão de jogador se poder guardar; null se não der */
  readAvatar(url: string): Promise<string | null>
  /** esconde o quick overlay */
  closeOverlay(): Promise<void>
  /** a luz do jogo: o ecrã em 32x18 pontos, só na memória; null desligado ou se não der */
  readScene(): Promise<SceneLight | null>
  /** o que aparece no overlay, o que fica fixo no jogo e onde */
  getOverlayLayout(): Promise<OverlayLayout>
  /** guarda a disposição (o atalho do chat muda-se com setChatHotkey) */
  setOverlayLayout(layout: OverlayLayout): Promise<OverlayLayout>
  /** muda o atalho do chat; ok = false se outra app ou o overlay já o usam (fica o anterior) */
  setChatHotkey(accel: string): Promise<{ ok: boolean; hotkey: string }>
  /** abre o quick overlay já em "Arrumar widgets" */
  arrangeOverlay(): Promise<void>
  /** a janela dos fixos acabou de escrever: volta a deixar passar os cliques para o jogo */
  endPinnedChat(): Promise<void>
  /** o rato está por cima de um widget fixo: a janela dos fixos apanha os cliques (false: voltam ao jogo) */
  setPinnedInteractive(on: boolean): Promise<void>
  /** a conversa com este amigo está à vista no overlay: os fixos não a voltam a mostrar como nova */
  markChatSeen(friendId: string): Promise<void>
  /** "Responder" no chat fixo: abre a caixa de escrever, como o atalho */
  startPinnedChat(): Promise<void>
  /** muda o atalho do overlay; ok = false se outra app já o usa (fica o anterior) */
  setOverlayHotkey(accel: string): Promise<{ ok: boolean; hotkey: string }>
  /** Steam Deck: escolhe os dois botões do comando que abrem o overlay */
  setPadCombo(combo: PadCombo): Promise<PadCombo>
  setMusicSource(source: MusicSource): Promise<void>
  /** abre o login do Spotify no navegador e espera pelo regresso */
  connectSpotify(clientId: string): Promise<{ ok: boolean; error?: string }>
  disconnectSpotify(): Promise<void>
  /** abre a notícia na loja da Steam */
  openNews(steamAppId: number, id: string): Promise<void>
  getLibrary(filter: LibraryFilter): Promise<GameCard[]>
  getGame(id: number): Promise<GameView>
  /** Acerca de, galeria e requisitos (null se o jogo não tem página na Steam) */
  getGameDetails(id: number): Promise<GameDetailsView | null>
  /** separador Comprar; refresh = ignora a cache de 6 horas */
  getGamePrices(id: number, refresh?: boolean): Promise<GamePricesView | null>
  /** abre a página de compra (só endereços que vieram das fontes de preços) */
  openPriceOffer(id: number, url: string): Promise<void>
  /** Loja: a página de um jogo do catálogo (detalhes da Steam, se já está na biblioteca, lista de desejos) */
  getStoreGame(ref: StoreGameRef): Promise<StoreGameView>
  /** Loja: preços do jogo (o mesmo comparador do separador Comprar); null sem ligação */
  getStorePrices(ref: StoreGameRef, refresh?: boolean): Promise<GamePricesView | null>
  /** Loja: abre uma oferta da última leitura de preços (a Steam abre na app) */
  openStoreOffer(ref: StoreGameRef, url: string): Promise<void>
  /** Loja: conquistas do jogo na Steam */
  getStoreAchievements(appId: number): Promise<StoreAchievementsView>
  /** Loja: junta o jogo à biblioteca, em Nativo e por instalar */
  addStoreGame(ref: StoreGameRef): Promise<AddStoreGameResult>
  /** Emulação (0.16.0): emuladores que o jogador já tem e as pastas dos jogos dele */
  getEmulation(): Promise<EmulationView>
  /** liga a conta do RetroAchievements (utilizador e chave da Web API) */
  connectRetro(user: string, key: string): Promise<ConnectRetroResult>
  disconnectRetro(): Promise<void>
  /** jogo de emulação sem ficheiro (vindo do RetroAchievements, ou que mudou de sítio): escolhe o ficheiro do jogo */
  chooseRomFile(gameId: number): Promise<ChooseRomResult>
  /** janela do Windows para escolher o .exe de um emulador portátil */
  addEmulator(): Promise<AddEmulatorResult>
  removeEmulator(exePath: string): Promise<void>
  /** janela do Windows para escolher a pasta dos jogos de um sistema */
  addRomFolder(system: SystemId): Promise<AddRomFolderResult>
  removeRomFolder(system: SystemId, path: string): Promise<void>
  setSystemEmulator(system: SystemId, emulator: EmulatorId | null): Promise<void>
  /** joga com este emulador (e lembra-o para o sistema, se pedido) */
  playEmulated(gameId: number, emulator: EmulatorId, remember: boolean): Promise<LaunchResult>
  setPriceKey(source: PriceSourceId, key: string): Promise<SetPriceKeyResult>
  clearPriceKey(source: PriceSourceId): Promise<void>
  /** chave gratuita da SteamGridDB, para as capas dos jogos que a Steam não tem; fica cifrada só neste PC */
  setImageKey(key: string): Promise<SetPriceKeyResult>
  clearImageKey(): Promise<void>
  /** login na página da Steam para ler os jogos que a família partilha contigo */
  connectSteamFamily(): Promise<ConnectSteamFamilyResult>
  disconnectSteamFamily(): Promise<void>
  getProfile(): Promise<ProfileView>
  getProfilePage(): Promise<ProfilePageView>
  /** o que cada bloco do perfil mostra, por factKey (profileBlocks.ts) */
  getProfileBlocks(blocks: ProfileBlock[]): Promise<Record<string, BlockFacts>>
  setProfileBio(bio: string): Promise<void>
  setProfileStatus(status: ProfileStatus): Promise<void>
  /** null volta ao automático (o mais jogado) */
  setFavoriteGame(gameId: number | null): Promise<void>
  /** null volta à vitrine automática */
  setShowcase(items: ShowcaseRef[] | null): Promise<void>
  getTimeline(limit: number): Promise<TimelineItem[]>
  getAllAchievements(filter: AchievementFilter): Promise<AchievementView[]>
  play(gameId: number, platform?: Platform): Promise<LaunchResult>
  install(gameId: number, platform: Platform): Promise<LaunchResult>
  /** jogo sem loja: escolhe o .exe na janela do Windows */
  chooseGameExe(gameId: number): Promise<ChooseExeResult>
  /** Biblioteca › Adicionar jogo: escolhe o .exe e junta o jogo à secção Nativo */
  addNativeGame(): Promise<AddNativeGameResult>
  /** argumentos de arranque de um jogo sem loja (null ou vazio = nenhum) */
  setGameLaunchArgs(gameId: number, args: string | null): Promise<void>
  renameGame(gameId: number, name: string): Promise<RenameGameResult>
  /** escolher = abre a janela para escolher a imagem; automatica = apaga a escolhida e volta a procurar */
  setGameCover(gameId: number, action: 'escolher' | 'automatica'): Promise<SetCoverResult>
  /** tira um jogo sem loja da biblioteca; a deteção não o volta a pôr */
  removeNativeGame(gameId: number): Promise<void>
  openGameFolder(gameId: number): Promise<void>
  /** Discord: estado, amigos e definições */
  getDiscord(): Promise<DiscordView>
  discordConnect(): Promise<DiscordView>
  discordDisconnect(): Promise<DiscordView>
  getDiscordChat(friendId: string): Promise<ChatMessage[]>
  sendDiscordMessage(friendId: string, text: string): Promise<SendMessageResult>
  /** com os amigos à vista: volta já a ler os perfis deles; se algo mudou, avisa com onDataChanged */
  refreshFriends(): Promise<void>
  getFriendProfile(friendId: string): Promise<FriendProfile | null>
  /** o perfil inteiro de um amigo (personalização e secções); null se não tiver o Ourox ou não partilhar. Falha se o servidor não responder */
  getFriendPage(friendId: string): Promise<FriendPage | null>
  /** a imagem que um amigo usa na linha dele (data: URL); null se não usar nenhuma ou ainda não tiver chegado */
  getFriendPlate(friendId: string): Promise<string | null>
  /** uma imagem própria de um cartão Novo (data: URL): a minha (owner null) ou a de um amigo, nessa versão */
  getCardImage(kind: CardImageKind, owner: string | null, version: string): Promise<string | null>
  /** uma pose do cavaleiro, para quem abriu a cena dele (ou vê o cartão de quem a abriu) */
  getCardFigure(pose: KnightPose, owner: string | null): Promise<Uint8Array<ArrayBuffer> | null>
  /** os jogos a 100% e os outros, para escolher o que aparece no cartão Novo */
  getCardChoices(): Promise<CardChoices>
  setDiscordSettings(settings: Partial<DiscordSettings>): Promise<DiscordSettings>
  /** "Lembrar a escolha" da loja (null volta a perguntar) */
  setChosenPlatform(gameId: number, platform: Platform | null): Promise<void>
  /** instalações e arranques em curso (pop-up discreto) */
  getActivities(): Promise<ActivityView[]>
  dismissActivity(id: number): Promise<void>
  /** resumo do jogo que acabou de fechar, até ser fechado; null se não há */
  getSessionRecap(): Promise<SessionRecap | null>
  dismissSessionRecap(): Promise<void>
  /** as notas "Onde fiquei": só do jogador, nunca vão no perfil */
  getGameNotes(): Promise<GameNotes>
  /** texto vazio apaga a nota */
  setGameNote(gameId: number, text: string): Promise<void>
  setAskNote(on: boolean): Promise<void>
  /** overlay: fecha-o e mostra a página do jogo na janela da app */
  openGameInApp(gameId: number): Promise<void>
  refresh(): Promise<void>
  getSettings(): Promise<SettingsView>
  setSteamKey(key: string): Promise<SetSteamKeyResult>
  setAppearance(a: Appearance): Promise<void>
  /** as misturas guardadas com nome (Definições › Aparência › Temas) */
  getMyThemes(): Promise<MyTheme[]>
  setMyThemes(themes: MyTheme[]): Promise<void>
  /** a fotografia por trás da janela (data: URL); só existe neste aparelho */
  getOwnPhoto(): Promise<string | null>
  setOwnPhoto(file: { base64: string } | null): Promise<void>
  /** acento tirado da arte de um jogo (https), ou null se a imagem for cinzenta ou não abrir */
  getArtPalette(url: string): Promise<AmbientPalette | null>
  setFeaturedBadges(ids: string[]): Promise<void>
  /** custom = true aceita texto livre (até 24 caracteres); senão tem de ser um título desbloqueado */
  setTitle(t: string | null, custom?: boolean): Promise<void>
  setTitleEffect(effect: string): Promise<void>
  /** banner pré-definido */
  setBannerPreset(key: string): Promise<void>
  /** guarda (ou apaga, com null) a imagem/GIF do banner ou do avatar; bytes em base64 */
  setProfileMedia(kind: MediaKind, file: { base64: string } | null): Promise<void>
  /** Abre a janela de login oficial da loja e guarda a autorização cifrada. */
  /** frame: no Big Picture, a página abre dentro da janela em vez de numa nova */
  connectAccount(id: AccountId, frame?: LoginFrame): Promise<ConnectAccountResult>
  loginPad(p: LoginPad): Promise<void>
  disconnectAccount(id: AccountId): Promise<void>
  setProfileLook(look: { emblem: string | null; tags: string[] }): Promise<void>
  /** cor, fundo, moldura, banner, nome a mostrar e secções do perfil */
  setProfileCustom(c: ProfileCustom): Promise<void>
  /** um conjunto com código; owner = id do amigo cujo perfil se está a ver, null = meu */
  getSecretSet(key: string, owner: string | null): Promise<SecretInfo | null>
  listSecretSets(): Promise<SecretListItem[]>
  /** as cenas do cartão que já abri com código */
  listCardScenes(): Promise<SceneItem[]>
  /** os ficheiros de uma cena: minha (owner null) ou do amigo cujo cartão se vê */
  getCardScene(key: string, owner: string | null): Promise<SceneFiles | null>
  /** os temas da app que são só desta conta */
  listOwnThemes(): Promise<OwnThemeKey[]>
  /** a arte de um desses temas; null para quem não o tem ou enquanto não desceu */
  getOwnTheme(key: OwnThemeKey): Promise<ThemeFiles | null>
  /** fotografia (PNG) de uma parte da janela, em píxeis da página; não sai deste PC */
  capturePart(area: WindowArea): Promise<Uint8Array | null>
  useCode(code: string): Promise<CodeResult>
  /** pergunta ao servidor que pets já abri com código */
  refreshItems(): Promise<void>
  sendReaction(friendId: string, kind: ReactionKind): Promise<ReactionResult>
  /** as reações só vêm uma vez */
  getPulse(): Promise<PulseView>
  /** painel dos códigos; null para quem não é o dono do Ourox */
  getOwnerPanel(): Promise<OwnerPanel | null>
  /** devolve o texto do código, que não se volta a ver */
  createCode(set: string, max: number): Promise<string>
  cancelCode(id: string): Promise<void>
  /** conteúdo do ficheiro de um conjunto (JSON) */
  uploadSecretSet(json: string): Promise<void>
  /** as etiquetas novas já foram vistas no perfil */
  markTagsSeen(): Promise<void>
  /** atualização encontrada (a descarregar ou pronta), ou null */
  getUpdateState(): Promise<UpdateState | null>
  /** novidades da versão instalada, se ainda não foram vistas */
  getWhatsNew(): Promise<WhatsNew | null>
  dismissWhatsNew(): Promise<void>
  /** as mesmas novidades, mesmo que já tenham sido vistas */
  getReleaseNotes(): Promise<WhatsNew | null>
  /** a loja por onde se jogou este jogo da última vez, neste aparelho */
  getLastStore(gameId: number): Promise<Platform | null>
  /** fecha a app, instala a atualização e volta a abrir */
  installUpdate(): Promise<void>
  /** botão "Procurar atualizações": procura e, se houver, descarrega e instala logo */
  checkForUpdates(): Promise<ManualCheck>
  setNotifications(n: NotificationSettings): Promise<void>
  /** fechar a janela deixa a app em segundo plano */
  setCloseToTray(on: boolean): Promise<void>
  setOpenAtLogin(on: boolean): Promise<void>
  setWindows(patch: Partial<WindowsSettings>): Promise<void>
  /** o jogo está no menu Iniciar? null onde não há (Steam Deck) */
  getInStartMenu(gameId: number): Promise<InStartMenu | null>
  setInStartMenu(gameId: number, on: boolean): Promise<void>
  /** cria um atalho do jogo no ambiente de trabalho; false se o Windows não deixou */
  createDesktopShortcut(gameId: number): Promise<boolean>
  setQuickHotkey(accel: string): Promise<{ ok: boolean; hotkey: string }>
  /** Definições › No jogo: o pet do ecrã e as permissões dele */
  setPet(patch: Partial<PetSettings>): Promise<void>
  /** apps abertas agora, para escolher em quais nenhum pet mexe */
  getPetApps(): Promise<PetApp[]>
  /** as janelas do pet: agarrar, largar, menu e partir o gelo */
  petPointer(kind: PetPointer): Promise<void>
  /** o rato está em cima do desenho do pet */
  petOver(on: boolean): Promise<void>
  /** procura rápida: joga (em segundo plano) ou abre a página do jogo, e fecha a caixa */
  quickOpen(gameId: number, how: 'jogar' | 'pagina'): Promise<void>
  quickClose(): Promise<void>
  /** link para mandar a um amigo; null se o jogo não está na Steam ou não há Discord ligado */
  getShareLink(what: { gameId: number } | { appId: number } | 'perfil'): Promise<string | null>
  /** mostra o registo da app (registo.txt) no Explorador, para o mandar quando algo falha */
  showLogFile(): Promise<void>
  /** Big Picture: ecrã inteiro ligado ou desligado */
  setBigPicture(on: boolean): Promise<void>
  /** Steam Deck, Modo de Jogo: volta ao jogo que ficou aberto por trás; false se não deu */
  returnToGame(): Promise<boolean>
  /** Steam Deck, Modo de Jogo: abre o teclado da Steam por cima da app */
  openSteamKeyboard(): Promise<void>
  setBigPictureSettings(p: Partial<BigPictureSettings>): Promise<BigPictureSettings>
  /** abre a janela do Windows para escolher uma pasta de jogos; devolve a pasta juntada ou null */
  addGameFolder(): Promise<string | null>
  removeGameFolder(path: string): Promise<void>
  /** mostra já um pop-up de exemplo, na posição escolhida */
  testNotification(): Promise<void>
  /** guarda o ficheiro de som escolhido (MP3, WAV ou OGG, até 1 MB) e passa a usá-lo; null apaga-o */
  setNotificationSoundFile(file: { name: string; base64: string } | null): Promise<SetSoundFileResult>
  /** o som a tocar: o escolhido nas definições, ou outro para o botão "Ouvir"; null = sem som */
  getNotificationSound(choice?: SoundChoice): Promise<NotificationSoundData | null>
  /** Devolve a função que cancela a subscrição. */
  onDataChanged(cb: (topics: DataTopic[] | null) => void): () => void
  /** avisos às janelas do overlay (abrir a arrumar, escrever no chat, mensagem nova) */
  onOverlayEvent(cb: (e: OverlayEvent) => void): () => void
  /** o que as janelas do pet desenham */
  onPetEvent(cb: (e: PetEvent) => void): () => void
}

/**
 * a-abrir: o launcher está a abrir (na Steam, à espera de confirmares a instalação)
 * a-instalar: a instalar (com percentagem quando a loja a dá: só a Steam)
 * instalado: acabou, pronto a jogar
 * a-iniciar: o jogo está a arrancar; a-jogar: o jogo abriu
 * sem-sinal: o jogo não abriu no tempo esperado
 */
export type ActivityPhase = 'a-abrir' | 'a-instalar' | 'instalado' | 'a-iniciar' | 'a-jogar' | 'sem-sinal'

export interface ActivityView {
  id: number
  gameId: number
  gameName: string
  steamAppId: number | null
  coverUrl: string | null
  platform: Platform
  kind: 'install' | 'play'
  phase: ActivityPhase
  /** 0 a 100, só quando a loja diz quanto falta */
  percent: number | null
  bytesDone: number | null
  bytesTotal: number | null
}

/** Nota "Onde fiquei"; at em segundos desde epoch */
export interface GameNote { text: string; at: number }
/** por id do jogo; só os que têm nota */
export type GameNotes = Record<number, GameNote>

/** Resumo da sessão que acabou de fechar */
export interface SessionRecap {
  id: number
  gameId: number
  gameName: string
  steamAppId: number | null
  coverUrl: string | null
  seconds: number
  /** segundos desde epoch */
  endedAt: number
  unlocks: number
  xp: number
  /** perguntar onde se ficou (opção das Definições) */
  askNote?: boolean
  /** as mais raras, no máximo 3 */
  top: { name: string; iconUrl: string | null; rarityPct: number | null }[]
}

/** Métodos que passam por ipcRenderer.invoke (todos menos onDataChanged). */
export interface UpdateState {
  version: string
  /** 0 a 100 enquanto descarrega */
  percent: number
  ready: boolean
}

export type ManualCheck =
  | { status: 'latest' }
  | { status: 'downloading'; version: string }
  | { status: 'installing'; version: string }
  | { status: 'unavailable'; reason: 'dev' | 'portable' }
  | { status: 'error'; reason?: 'a-publicar' }

export interface WhatsNew {
  version: string
  items: string[]
}

// ---------- Discord (0.11.0) ----------

export type DiscordStatus = 'indisponivel' | 'desligado' | 'a-ligar' | 'ligado' | 'erro'
export type FriendStatus = 'online' | 'idle' | 'dnd' | 'offline'

export interface DiscordSettings {
  /** mostrar o jogo no Discord (Rich Presence) */
  presence: boolean
  /** partilhar o perfil Ourox com os amigos (servidor de perfis) */
  shareProfile: boolean
  /** aviso de mensagens novas */
  notifyMessages: boolean
  /** mostrar as reações que os amigos mandam no meu cartão */
  reactions: boolean
}

/** O que se vê de um amigo na lista de Amigos, além do nome (só com esta versão ou mais nova). */
export type FriendLook = ShortLook

/** Um conjunto que só abre com código, com as imagens dele (endereços data:). */
export interface SecretInfo { set: SecretSet; art: Partial<Record<SecretArtKind, string>> }
/** Na lista do editor: os que ainda não abri só têm o nome e uma amostra desfocada. */
export interface SecretListItem { key: string; name: string; blur: string | null; open: boolean }
/** uma cena do cartão que já se abriu com código, e os ficheiros dela */
export interface SceneItem { key: string; name: string }
/** uma parte da janela, em píxeis da página */
export interface WindowArea { x: number; y: number; width: number; height: number }
/** os ficheiros de um tema só de uma conta, pelo nome de cada parte (OWN_THEMES) */
export type ThemeFiles = Record<string, Uint8Array<ArrayBuffer>>
export type SceneFiles = Partial<Record<ScenePart, Uint8Array<ArrayBuffer>>>
export type CodeError = 'invalido' | 'gasto' | 'espera' | 'sem-sessao' | 'falhou'
/** `scene`: o código abriu uma cena do cartão, e não um conjunto; `theme`: abriu um tema da app; `item`: abriu um pet */
export type CodeResult = { ok: true; key: string; name: string; scene?: true; theme?: true; item?: true } | { ok: false; error: CodeError }

export { REACTION_KINDS as REACTIONS, type ReactionKind } from './reactions'
/** Uma reação que um amigo mandou no meu cartão. */
export interface Reaction { from: string; name: string; kind: ReactionKind; at: number }
export type ReactionResult = 'ok' | 'limite' | 'sem-sessao' | 'falhou'
/** O que a janela principal precisa de saber a cada mudança: se há um jogo aberto e as reações por mostrar. */
export interface PulseView { gameOpen: boolean; reactions: Reaction[] }

/** Um código criado no painel do dono: o texto só se vê ao criar. */
export interface OwnerCode { id: string; set: string; max: number; used: number; cancelled: boolean; createdAt: number }
export interface OwnerSet { key: string; name: string; /** pessoas que o podem ter ao todo; null = sem limite */ max: number | null; people: number }
export interface OwnerPanel { sets: OwnerSet[]; codes: OwnerCode[] }

/** Perfil Ourox de um amigo, como o servidor de perfis o guarda. */
export interface FriendProfile {
  discordId: string
  discordName: string
  discordAvatarUrl: string | null
  level: number
  title: string | null
  titleEffect: string | null
  stats: { games: number; hours: number; achievements: number; legendary: number }
  favorite: { name: string; steamAppId: number | null; hours: number; pct: number } | null
  showcase: { name: string; gameName: string; iconUrl: string | null; rarityPct: number | null }[]
  playing: { name: string; since: number } | null
  /** falta nas versões até à 0.29 */
  look?: FriendLook | null
  /** milissegundos */
  updatedAt: number
  /** quando a página do perfil mudou pela última vez (milissegundos); falta nos perfis que ainda não a enviaram */
  pageAt?: number | null
}

export interface FriendView {
  id: string
  name: string
  avatarUrl: string | null
  status: FriendStatus
  /** jogo aberto no Ourox do amigo (só amigos com o Ourox e a partilha ligada) */
  playing: { name: string; since: number } | null
  hasOurox: boolean
  look?: FriendLook | null
}

export interface DiscordView {
  status: DiscordStatus
  /** porque está indisponível (sem SDK, sem configuração) ou o último erro */
  detail: string | null
  me: { id: string; name: string; avatarUrl: string | null } | null
  friends: FriendView[]
  settings: DiscordSettings
}

export interface ChatMessage {
  id: string
  mine: boolean
  text: string
  /** milissegundos */
  at: number
}

export type SendMessageResult = { ok: true } | { ok: false; error: 'vazio' | 'nao-amigo' | 'desligado' | 'limite' | 'falhou' }

export const INVOKE_METHODS = [
  'getSaves',
  'copySave',
  'restoreSave',
  'setSaveFolder',
  'getSaveSettings',
  'setSaveSettings',
  'moveSaveCopies',
  'getDevices',
  'syncDevices',
  'startDevicePairing',
  'cancelDevicePairing',
  'enterDeviceCode',
  'confirmDeviceLink',
  'cancelDeviceLink',
  'unlinkThisDevice',
  'removeDevice',
  'setDeviceSameLook',
  'getMobile',
  'refreshMobile',
  'startMobilePairing',
  'cancelMobilePairing',
  'unlinkMobile',
  'getHome',
  'getDiscover',
  'refreshDiscover',
  'addToWishlist',
  'removeFromWishlist',
  'setWishlistTarget',
  'setWishlistAlert',
  'searchStore',
  'getGiveaways',
  'openGiveaway',
  'searchCatalog',
  'getExplore',
  'openDiscoverLink',
  'getBacklog',
  'setBacklogHidden',
  'getChallenges',
  'swapChallenge',
  'getNews',
  'getOverlay',
  'getMedia',
  'mediaControl',
  'openMusicApp',
  'getMusicLibrary',
  'getPlaylistTracks',
  'searchMusic',
  'playMusic',
  'playProfileSong',
  'readAvatar',
  'closeOverlay',
  'readScene',
  'setOverlayHotkey',
  'setPadCombo',
  'getOverlayLayout',
  'getTrackerList',
  'setFollowed',
  'setOverlayLayout',
  'setChatHotkey',
  'arrangeOverlay',
  'endPinnedChat',
  'setPinnedInteractive',
  'markChatSeen',
  'startPinnedChat',
  'setMusicSource',
  'connectSpotify',
  'disconnectSpotify',
  'getArtPalette',
  'openNews',
  'getLibrary',
  'getGame',
  'getGameDetails',
  'getGamePrices',
  'openPriceOffer',
  'getStoreGame',
  'getStorePrices',
  'openStoreOffer',
  'getStoreAchievements',
  'addStoreGame',
  'getEmulation',
  'connectRetro',
  'disconnectRetro',
  'chooseRomFile',
  'addEmulator',
  'removeEmulator',
  'addRomFolder',
  'removeRomFolder',
  'setSystemEmulator',
  'playEmulated',
  'setPriceKey',
  'clearPriceKey',
  'setImageKey',
  'clearImageKey',
  'connectSteamFamily',
  'disconnectSteamFamily',
  'getProfile',
  'getProfilePage',
  'getProfileBlocks',
  'setProfileBio',
  'setProfileStatus',
  'setFavoriteGame',
  'setShowcase',
  'getTimeline',
  'getAllAchievements',
  'play',
  'install',
  'chooseGameExe',
  'addNativeGame',
  'setGameLaunchArgs',
  'renameGame',
  'setGameCover',
  'removeNativeGame',
  'openGameFolder',
  'getDiscord',
  'discordConnect',
  'discordDisconnect',
  'getDiscordChat',
  'sendDiscordMessage',
  'getFriendProfile',
  'getFriendPage',
  'getFriendPlate',
  'getCardImage',
  'getCardFigure',
  'getCardChoices',
  'refreshFriends',
  'setDiscordSettings',
  'setChosenPlatform',
  'getActivities',
  'dismissActivity',
  'getSessionRecap',
  'dismissSessionRecap',
  'getGameNotes',
  'setGameNote',
  'setAskNote',
  'openGameInApp',
  'refresh',
  'getSettings',
  'setSteamKey',
  'setAppearance',
  'getMyThemes',
  'setMyThemes',
  'getOwnPhoto',
  'setOwnPhoto',
  'setFeaturedBadges',
  'setTitle',
  'setTitleEffect',
  'setBannerPreset',
  'setProfileMedia',
  'connectAccount',
  'loginPad',
  'disconnectAccount',
  'setProfileLook',
  'setProfileCustom',
  'getSecretSet',
  'listSecretSets',
  'listCardScenes',
  'getCardScene',
  'listOwnThemes',
  'getOwnTheme',
  'capturePart',
  'useCode',
  'sendReaction',
  'getPulse',
  'getOwnerPanel',
  'createCode',
  'cancelCode',
  'uploadSecretSet',
  'markTagsSeen',
  'getUpdateState',
  'getWhatsNew',
  'getReleaseNotes',
  'getLastStore',
  'dismissWhatsNew',
  'installUpdate',
  'checkForUpdates',
  'setNotifications',
  'setCloseToTray',
  'setOpenAtLogin',
  'setWindows',
  'getInStartMenu',
  'setInStartMenu',
  'createDesktopShortcut',
  'setQuickHotkey',
  'setPet',
  'getPetApps',
  'petPointer',
  'petOver',
  'refreshItems',
  'quickOpen',
  'quickClose',
  'getShareLink',
  'showLogFile',
  'setBigPicture',
  'returnToGame',
  'openSteamKeyboard',
  'setBigPictureSettings',
  'addGameFolder',
  'removeGameFolder',
  'testNotification',
  'setNotificationSoundFile',
  'getNotificationSound'
] as const

export type InvokeMethod = (typeof INVOKE_METHODS)[number]

export const channelOf = (m: InvokeMethod): string => `ourox:${m}`
export const DATA_CHANGED_CHANNEL = 'ourox:data-changed'

/**
 * Assuntos que mudam a toda a hora sem mexer nos jogos, nas conquistas nem no perfil do jogador:
 * amigos e mensagens, preços e promoções, telemóveis ligados e a atualização a descarregar.
 */
export type DataTopic = 'discord' | 'loja' | 'telemovel' | 'atualizacao' | 'notas'
export const OVERLAY_EVENT_CHANNEL = 'ourox:overlay-event'
