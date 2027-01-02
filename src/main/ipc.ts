import { asLoginFrame, asLoginPad } from './accounts/loginView'
import type { Db } from './db/database'
import type { RecapHolder } from './launch/recap'
import { ASK_NOTE_KEY, hasNote, readAskNote, readNotes, setNote } from './notes'
import type { ActivityTracker } from './activities'
import { resetExtraArtChecks } from './library/extraArt'
import { battleNetExe, isEaOfferId, PC_STORES, xboxAppId } from './launch/storeLaunch'
import { bnetLaunchCode } from './platform/battlenet'
import { GiveawayService, searchCatalog as searchCatalogNames } from './store/giveaways'
import { DEFAULT_SOUND, readNotificationSettings, saveNotificationSettings } from './notify/feed'
import { cleanSoundName, clearSoundFile, loadSoundFileUrl, saveSoundFile, soundFor } from './notify/sound'
import { SOUND_CHOICES, type SoundChoice } from '../shared/sounds'
import { gameDetails } from './store/details'
import {
  checkPriceKey,
  gamePrices,
  offerUrls,
  resolveOfferUrl,
  resolveSubjectOfferUrl,
  steamStoreAppId,
  subjectOfferUrls,
  subjectPrices,
  type PriceKeys
} from './store/prices'
import { addStoreGame, readStoreRef, storeAchievements, storeGameView } from './store/storeGame'
import { DARK_TONES, DEFAULT_DARK_TONE, DEFAULT_LIGHT_TONE, LIGHT_TONES } from '../shared/tones'
import { whatsNewSince } from '../shared/changelog'
import * as repo from './db/repo'
import { consoleStoreUrl, installTarget, launch, playTarget, splitArgs, type LaunchTarget, type Opener } from './launch/launcher'
import { win32 } from 'node:path'
import { checkChosenExe, cleanName, gameFolderOf } from './platform/native'
import type { FileSystem } from './platform/types'
import {
  clearImageKey,
  clearPriceKey,
  loadImageKey,
  saveImageKey,
  saveRetroCredentials,
  loadRetroCredentials,
  clearRetroCredentials,
  isValidPriceKeyFormat,
  isValidSteamKeyFormat,
  loadPriceKey,
  loadSteamKey,
  savePriceKey,
  saveSteamKey,
  type Cipher,
  type SecretStore
} from './secrets'
import { SteamKeyError, SteamOfflineError, SteamPrivateProfileError, type SteamApi } from './steam/api'
import { refreshGenres } from './genres'
import { allAchievementsView, cards, currentBadges, gameView, homeView, libraryView, profileView, timelineView } from './views'
import { newsUrl, steamNews } from './news'
import { levelFromXp } from './xp/rules'
import { STEAM_STORE_PARTITION, disconnectFamily, familyView, setFamilyConnected, syncSteamFamily } from './steam/family'
import { BANNER_PRESETS, EMBLEMS, MAX_CUSTOM_TITLE, MAX_TAGS, TAGS, TITLE_EFFECTS, levelTitlesFor } from '../shared/profileLook'
import { isOpen } from '../shared/profileTags'
import { earnedTags, markTagsSeen } from './xp/tags'
import { secretKey, secretSet } from '../shared/cosmetics'
import { CARD_IMAGES, KNIGHT_SCENE, cardImagesOf, isCardImage, isKnight, usesKnight } from '../shared/cardFree'
import { isImageVersion } from '../shared/imageType'
import { blockFacts } from './profileBlocks'
import { cleanBlocks } from '../shared/profileBlocks'
import { cardChoices } from './cardChoices'
import { checkProfileCustom, cleanSong, parseProfileCustom, secretSetsOf, type ProfileCustom } from '../shared/profileCustom'
import { MediaError, loadMedia, loadOwnPhoto, mediaStamp, saveMedia, saveOwnPhoto } from './profileMedia'
import { PROVIDERS } from './accounts'
import { loadCredentials } from './accounts/credentials'
import { accountView, completeLogin, disconnect } from './accounts/sync'
import { SPOTIFY_REDIRECT, isContextUri, isItemUri, isSpotifyClientId, isSpotifyId, type Spotify } from './music/spotify'
import { DEFAULT_PAD_COMBO, normalizePadCombo, padComboLabel, type PadCombo } from '../shared/padCombo'
import { DEFAULT_OVERLAY_HOTKEY, hotkeyLabel, normalizeHotkey } from '../shared/hotkey'
import type { SceneLight } from '../shared/sceneLight'
import { EMPTY_TRACKER, setFollowed, trackerList } from './overlay/tracker'
import { OVERLAY_LAYOUT_KEY, defaultOverlayLayout, sanitizeOverlayLayout, type OverlayLayout } from '../shared/overlayLayout'
import { ambientFromPixels, isArtUrl, type AmbientPalette } from '../shared/ambient'
import { AccountOfflineError, type AccountProvider, type Fetch } from './accounts/types'
import {
  INVOKE_METHODS,
  channelOf,
  ACCOUNT_IDS,
  type AccountId,
  type ConnectAccountResult,
  type OuroxApi,
  type InvokeMethod,
  type LaunchResult,
  type AddEmulatorResult,
  type AddRomFolderResult,
  type EmulationView,
  type Platform,
  type SettingsView,
  type UpdateState,
  type ManualCheck,
  type SetSteamKeyResult,
  type SteamStatus,
  type Appearance,
  type MediaKind,
  type NewsItem,
  isMediaCommand,
  type MediaCommand,
  type MediaState,
  type MusicSource,
  type OverlayView,
  type ProfileView,
  PROFILE_STATUSES,
  type SetSoundFileResult,
  type NativeExeError,
  type DiscordView,
  type BigPictureSettings,
  type ControllerChoice,
  type DevicesView,
  type MobileView,
  type ConnectSteamFamilyResult,
  type DataTopic,
  CONTROLLER_CHOICES,
  BP_THEMES,
  type BpTheme,
  type LoginFrame,
  type LoginPad,
  type WindowArea
} from '../shared/api'

import { checkShowcase, cleanBio, profilePageView } from './profilePage'
import { customCoverUrl, removeCustomCover, saveCustomCover } from './library/customCovers'
import { resetCoverChecks } from './library/covers'
import { checkSgdbKey } from './library/steamGridDb'
import { discoverDue, discoverRefreshing, discoverView, readPromos, searchForWishlist } from './discover/discover'
import { addWishlistItem, getWishlistItem, removeWishlistItem, setWishlistAlert, setWishlistTarget, wishlistView, MAX_TITLE } from './discover/wishlist'
import { steamAppUrl, steamImage } from './discover/steamStore'
import { ExploreService, readExploreQuery } from './discover/explore'
import { isAllowedExternal } from './externalLinks'
import type { DiscordService } from './discord/service'
import type { MobileService } from './mobile/service'
import type { DeviceService } from './devices/service'
import type { SaveCopies } from './copies/service'
import { aksSearchUrl } from './store/allkeyshop'
import { readPet, savePet } from './pet/settings'
import { isPetOpen, isWearOpen, openItems, petUnlocks, pieceUnlocks } from './pet/unlocks'
import { petKey } from '../shared/pet/unlocks'
import { PET_IDS, PET_POINTERS, validPet, type PetApp, type PetPointer } from '../shared/pet/settings'
import { readStartGames, readSystemLook, readWindows, saveStartGame, saveWindows } from './windows/settings'
import { backlogView, setBacklogHidden } from './backlog'
import { challengesView, earnedTitles, refreshChallenges, swapChallenge } from './challenges'
import { emuLinkId, emulatorInfo, isEmulatorId, isSystemId, parseEmuLinkId, systemInfo, type EmulatorId, type SystemId } from '../shared/emulation'
import { emulatorArgs, emulatorOfExe, findEmulators, pickEmulator, supports, systemsOf, type FoundEmulator } from './emulation/emulators'
import {
  isInside,
  readChoices,
  readFoundEmulators,
  readManualEmulators,
  readRomFolders,
  saveChoice,
  saveFoundEmulators,
  saveManualEmulators,
  saveRomFolders
} from './emulation/config'
import { isBlockedFolder } from './emulation/roms'
import { raProfile, validKey, validUser } from './retro/api'
import { markRetroConnected, markRetroDisconnected, retroView } from './retro/sync'
import { appLink, parseAppLink, webLink } from '../shared/links'
import { PROFILE_SERVER_URL } from './discord/config'
import { APP_ICONS, OPTIONS, isPalco, activeSkin, skinTint, styleOf, checkAppStyle, isConsole, parseAppStyle, parseMyThemes, upgradeAppearance, type AppStyle, type MyTheme } from '../shared/appStyle'
import { isRaPath } from '../shared/retro'
import { AccountExpiredError } from './accounts/types'
import type { RegistryReader } from './platform/types'

/** De onde vêm as fotos dos perfis: Steam e Discord. */
const AVATAR_URL = /^https:\/\/(avatars\.(steamstatic|akamai\.steamstatic|cloudflare\.steamstatic|fastly\.steamstatic)\.com|steamcdn-a\.akamaihd\.net|cdn\.discordapp\.com)\/[\w\-/.]+(\?[\w=&]*)?$/
/** Entre pedidos de géneros à Steam, para um erro não os repetir a cada abertura do perfil. */
const GENRES_GAP_MS = 10 * 60_000

/** a personalização do perfil guardada (o que não se perceber volta ao de origem) */
function profileCustomOf(db: Db): ProfileCustom {
  return parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
}

export interface IpcDeps {
  /** Linux: o overlay abre com botões do comando, a escolher em Definições */
  hasPadCombo?: boolean
  /** Linux: como abrir ou instalar um jogo de loja (Epic e GOG pelo Heroic); null = como no Windows */
  storeTarget?(link: repo.PlatformLink, kind: 'play' | 'install'): Promise<LaunchTarget | 'sem-heroic' | 'so-windows' | null>
  /** Discord (0.11.0): amigos, chat, Rich Presence e perfis partilhados */
  discord?: DiscordService
  /** quantos jogos estão abertos (as animações do perfil param) */
  runningGames?(): number
  /** Ourox no telemóvel: telemóveis ligados e envio do resumo */
  devices?: Pick<DeviceService, 'view' | 'sync' | 'soon' | 'startPairing' | 'cancelPairing' | 'enterCode' | 'confirm' | 'cancelLink' | 'unlink' | 'remove' | 'setSameLook' | 'steamFrom' | 'names'>
  mobile?: Pick<MobileService, 'view' | 'refresh' | 'startPairing' | 'cancelPairing' | 'unlink'>
  /** cópias dos saves */
  saves?: Pick<SaveCopies, 'view' | 'copyNow' | 'restore' | 'chooseFolder' | 'usage' | 'set' | 'setFolder' | 'readyToPlay'>
  db: Db
  opener: Opener
  watcher: { watch(gameId: number, installDir: string): void }
  store: SecretStore
  cipher: Cipher
  createApi(key: string): SteamApi
  /** SteamID da conta local, ou null se não houver Steam/conta. */
  resolveSteamId(): Promise<string | null>
  triggerCycle(): Promise<void> | void
  /** aplica o tema à janela (cores da barra de título, nativeTheme) */
  applyAppearance(a: Appearance): void
  /** pasta onde ficam o banner e o avatar do jogador (imagens ou GIF) */
  mediaDir?: string
  /** pasta da fotografia por trás da janela; nunca sai deste aparelho */
  photoDir?: string
  /** pasta do som de notificação escolhido pelo jogador */
  soundDir?: string
  /** Avisa a interface de que os dados mudaram (tema, título, distintivos em destaque). */
  /** topic: o assunto, quando a mudança não mexe nos jogos, nas conquistas nem no perfil */
  onChanged?(topic?: DataTopic): void
  /** milissegundos */
  now(): number
  /** pedidos às lojas (fetch) */
  http?: Fetch
  /** uma imagem da internet em data: (até 2 MB), ou null */
  readImage?: (url: string) => Promise<string | null>
  /** fotografa uma parte da janela principal (PNG) */
  capture?(area: WindowArea): Promise<Uint8Array | null>
  /** abre a janela de login oficial e devolve o código, ou null se fechada */
  openLogin?(provider: AccountProvider, frame?: LoginFrame): Promise<string | null>
  /** Big Picture: um toque do comando na página da loja aberta dentro da janela */
  loginPad?(p: LoginPad): void
  /** apaga a sessão de navegador guardada de uma loja (Rockstar) */
  clearSession?(partition: string): Promise<void>
  /** Steam Family: login na página da loja (devolve o acesso lido no fim, ou null se fechou a janela) */
  steamFamilyLogin?(): Promise<string | null>
  providers?: Record<AccountId, AccountProvider>
  /** atualização automática (só na versão instalada) */
  updates?: { state(): UpdateState | null; install(): void; check(): Promise<ManualCheck> }
  /** versão instalada da app */
  appVersion?: string
  /** janela do Windows para escolher uma pasta (Pastas de jogos) */
  pickFolder?(title?: string): Promise<string | null>
  /** janela do Windows para escolher o .exe de um jogo sem loja */
  pickExe?(title?: string): Promise<string | null>
  /** arranque com o Windows (só na app instalada) */
  loginItem?: { get(): boolean; set(on: boolean): void }
  /** o pet do ecrã; só no Windows */
  pet?: { changed(): void; apps(): PetApp[]; pointer(k: PetPointer): void; over(on: boolean): void }
  /** Definições › Windows; não existe na Steam Deck */
  windows?: {
    /** aplica as opções ao Windows (ícone, atalhos, cores) */
    changed(): void
    /** cria o atalho de um jogo no ambiente de trabalho */
    desktop(gameId: number): Promise<boolean>
    /** muda as teclas da procura rápida; false se estiverem ocupadas */
    setQuickHotkey?(accel: string): boolean
    quickTaken?(): boolean
    quickOpen?(gameId: number, how: 'jogar' | 'pagina'): void
    quickClose?(): void
  }
  /** janela do Windows para escolher um ficheiro com estas extensões (sem o ponto) */
  pickFile?(title: string, filterName: string, extensions: string[]): Promise<string | null>
  /** janela do Windows para escolher uma imagem (capa de um jogo); devolve os bytes */
  pickImage?(): Promise<Buffer | null>
  /** pasta das capas escolhidas à mão */
  coversDir?: string
  /** ficheiros do PC (verificar o executável escolhido) */
  fs?: FileSystem
  /** registo do Windows (procura de emuladores instalados) */
  reg?: RegistryReader
  /** variáveis de ambiente (pastas de programas, para procurar emuladores) */
  env?: Record<string, string | undefined>
  /** abre uma pasta no Explorador do Windows */
  openPath?(dir: string): Promise<void>
  /** mostra o registo da app no Explorador */
  showLogFile?(): void
  /** pop-up de conquista: mostra um exemplo na posição escolhida */
  notifications?: { test(): void }
  /** quick overlay: dados da sessão, música do Windows e fechar */
  /** conta do Spotify (fonte de música à escolha) */
  spotify?: Pick<Spotify, 'connect' | 'disconnect' | 'connected' | 'state' | 'control'> & Partial<Pick<Spotify, 'canBrowse' | 'playlists' | 'playlistTracks' | 'search' | 'play'>>
  /** abre a app do Spotify (ou o leitor no navegador) */
  musicApp?: { open(): Promise<unknown> }
  overlay?: {
    data(): OverlayView
    media(): MediaState | null
    control(cmd: MediaCommand): void
    close(): void
    /** a luz do jogo, para o vidro dos widgets */
    scene?(): Promise<SceneLight | null>
    setHotkey?(accel: string): boolean
    /** muda o atalho do chat; false se estiver ocupado */
    setChatHotkey?(accel: string): boolean
    /** a disposição mudou: a janela dos fixos volta a ler */
    layoutChanged?(): void
    /** abre o overlay já a arrumar os widgets */
    arrange?(): void
    /** a janela dos fixos acabou de escrever no chat */
    endChat?(): void
    /** a janela dos fixos apanha os cliques (rato por cima de um widget) ou deixa-os passar */
    setPinnedInteractive?(on: boolean): void
    /** a conversa com este amigo já se viu no overlay */
    chatSeen?(friendId: string): void
    /** abre a caixa de escrever nos fixos */
    startChat?(): void
  }
  /** descarrega e descodifica uma imagem (arte do jogo) em píxeis pequenos, ou null */
  artPixels?(url: string): Promise<{ data: Uint8Array; order: 'rgba' | 'bgra' } | null>
  /** Descobrir: atualiza a lista de desejos, promoções e preços em segundo plano (e mostra os alertas de preço) */
  discover?: { refresh(force: boolean): Promise<void> }
  /** Big Picture: põe a janela principal em ecrã inteiro (ou tira) */
  bigPicture?: { set(on: boolean): void }
  /** Steam Deck, Modo de Jogo */
  deck?: { returnToGame(): Promise<boolean>; keyboard(): Promise<void> }
  /** pop-up discreto de Instalar e Jogar */
  activities?: Pick<ActivityTracker, 'start' | 'list' | 'dismiss'> & { wake?(): void }
  /** resumo da última sessão */
  recap?: Pick<RecapHolder, 'get' | 'clear'>
  /** mostra a janela da app na página de um jogo */
  openInApp?(gameId: number): void
}

const NO_DEVICES: DevicesView = { available: false, linked: false, sameLook: true, devices: [], full: false, pairing: null, preview: null, syncedAt: null, problem: null }
const NO_MOBILE: MobileView = { available: false, devices: [], full: false, pairing: null, problem: null }

export type Handlers = Omit<OuroxApi, 'onDataChanged' | 'onOverlayEvent' | 'onPetEvent'>

const MODES = ['escuro', 'claro'] as const
const LOOKS = ['vidro', 'solido'] as const
const LAYOUTS = ['blocos', 'continuo'] as const
const COLORS = ['jogo', 'app', 'fundo'] as const
const PLATFORM_LABELS = ['nome', 'ambos', 'icone'] as const
const PLATFORMS: Platform[] = ['steam', 'epic', 'ea', 'ubisoft', 'gog', 'xbox', 'battlenet', 'rockstar', 'psn', 'nintendo', 'native', 'emulacao']
const STATUSES: SteamStatus[] = ['ok', 'offline', 'perfil-privado', 'chave', 'erro', 'sem-chave', 'sem-conta']

const isTint = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 12

/** Definições do Big Picture guardadas (perguntar e A à direita na Switch, por defeito). */
const isBpColor = (theme: BpTheme, v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < (isPalco(theme) ? OPTIONS[theme]![0].options.length : 1)

export function readBigPicture(db: Db, deck = false): BigPictureSettings {
  const big = repo.getSyncState(db, 'bp_big_text')
  const on = repo.getSyncState(db, 'bp_on_controller')
  const sw = repo.getSyncState(db, 'bp_switch_confirm')
  const tint = Number(repo.getSyncState(db, 'bp_tint') || NaN)
  const saved = repo.getSyncState(db, 'bp_theme')
  const theme = BP_THEMES.find((t) => t === saved) ?? 'ourox'
  const color = Number(repo.getSyncState(db, `bp_color_${theme}`) || 0)
  return {
    onController: CONTROLLER_CHOICES.includes(on as ControllerChoice) ? (on as ControllerChoice) : 'perguntar',
    switchConfirm: sw === 'baixo' ? 'baixo' : 'direita',
    theme,
    color: isBpColor(theme, color) ? color : 0,
    tint: isTint(tint) ? tint : null,
    sounds: repo.getSyncState(db, 'bp_sounds') !== '0',
    bigText: big ? big === '1' : deck
  }
}

export function readMusicSource(db: Db): MusicSource {
  return repo.getSyncState(db, 'music_source') === 'spotify' ? 'spotify' : 'windows'
}

/** O que aparece no overlay e o que fica fixo no jogo; o guardado estragado volta ao de origem. */
export function readOverlayLayout(db: Db): OverlayLayout {
  const raw = repo.getSyncState(db, OVERLAY_LAYOUT_KEY)
  if (!raw) return defaultOverlayLayout()
  try {
    return sanitizeOverlayLayout(JSON.parse(raw))
  } catch {
    return defaultOverlayLayout()
  }
}

/** Steam Deck: os botões guardados que abrem o overlay (View + Menu de origem). */
export function readPadCombo(db: Db): PadCombo {
  return normalizePadCombo(repo.getSyncState(db, 'overlay_pad_combo')) ?? DEFAULT_PAD_COMBO
}

/** Atalho do quick overlay guardado (o de origem, Ctrl+Shift+G, se não houver ou for estranho). */
export function readOverlayHotkey(db: Db): string {
  return normalizeHotkey(repo.getSyncState(db, 'overlay_hotkey')) ?? DEFAULT_OVERLAY_HOTKEY
}

/** Personalização da app; quem nunca a mudou não a tem guardada. */
function readAppStyle(db: Db): { custom?: AppStyle } {
  const raw = repo.getSyncState(db, 'appearance_custom')
  if (!raw) return {}
  try {
    return { custom: parseAppStyle(JSON.parse(raw)) }
  } catch {
    return {}
  }
}

/** fora de "appearance_": guardar um tema não muda o que os amigos veem */
/** o início com o Windows foi ligado pelo "Abrir em Big Picture": sai com ele */
const LOGIN_FOR_BP = 'windows_login_bp'
export const MY_THEMES_KEY = 'my_themes'
export function readMyThemes(db: Db): MyTheme[] {
  try {
    return parseMyThemes(JSON.parse(repo.getSyncState(db, MY_THEMES_KEY) || '[]'), readAppearance(db))
  } catch {
    return []
  }
}

/** Aparência guardada; valores antigos ou estranhos caem no padrão (escuro, vidro, blocos). */
export function readAppearance(db: Db): Appearance {
  const pick = <T extends string>(key: string, opts: readonly T[], fallback: T): T => {
    const v = repo.getSyncState(db, key)
    return opts.includes(v as T) ? (v as T) : fallback
  }
  // a definição antiga "claro" passa a ser o claro suave novo; "sistema" e "escuro" ficam escuro
  const legacy = repo.getSyncState(db, 'theme') === 'claro' ? 'claro' : 'escuro'
  const saved: Appearance = {
    mode: pick('appearance_mode', MODES, legacy),
    colors: pick('appearance_colors', COLORS, 'jogo'),
    look: pick('appearance_look', LOOKS, 'vidro'),
    layout: pick('appearance_layout', LAYOUTS, 'blocos'),
    darkTone: pick('appearance_dark_tone', DARK_TONES.map((t) => t.key), DEFAULT_DARK_TONE),
    lightTone: pick('appearance_light_tone', LIGHT_TONES.map((t) => t.key), DEFAULT_LIGHT_TONE),
    platformLabels: pick('appearance_platform_labels', PLATFORM_LABELS, 'nome'),
    ...readAppStyle(db)
  }
  // seguir o Windows: por cima do que está guardado, que volta quando se desliga; um tema completo tem as suas cores
  const windows = readWindows(db)
  const system = windows.theme || windows.accent ? readSystemLook(db) : null
  if (!system || styleOf(saved).palette !== 'sempre') return saved
  return {
    ...saved,
    ...(windows.theme ? { mode: system.dark ? 'escuro' : 'claro' } : {}),
    ...(windows.accent && system.accent ? { windowsAccent: system.accent } : {})
  }
}

/** Quem usava um tema que saiu na 0.33 passa para o Ourox. Corre ao abrir a app; sem nada a mudar, não escreve. */
export function upgradeSavedLook(db: Db): void {
  let raw: unknown
  try {
    raw = JSON.parse(repo.getSyncState(db, 'appearance_custom') || 'null')
  } catch {
    return
  }
  const next = upgradeAppearance(readAppearance(db), raw)
  if (!next) return
  db.transaction(() => {
    repo.setSyncState(db, 'appearance_colors', next.colors)
    repo.setSyncState(db, 'appearance_look', next.look)
    repo.setSyncState(db, 'appearance_dark_tone', next.darkTone)
    repo.setSyncState(db, 'appearance_custom', JSON.stringify(next.custom))
  })()
}

function parseStringArray(raw: string | null): string[] {
  if (!raw) return []
  try {
    const v: unknown = JSON.parse(raw)
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

const PRICE_SOURCES = ['ggdeals'] as const
function requirePriceSource(s: unknown): (typeof PRICE_SOURCES)[number] {
  if (!PRICE_SOURCES.includes(s as (typeof PRICE_SOURCES)[number])) throw new Error('Fonte de preços inválida')
  return s as (typeof PRICE_SOURCES)[number]
}

/** A Steam está instalada neste PC (há jogos dela com pasta de instalação). */
function steamInstalled(db: Db): boolean {
  return db.prepare("SELECT 1 FROM game_platforms WHERE platform = 'steam' AND install_dir IS NOT NULL LIMIT 1").get() !== undefined
}

function requireId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id)) throw new Error('Identificador de jogo inválido')
  return id
}

function requireAccount(id: unknown): AccountId {
  if (typeof id !== 'string' || !ACCOUNT_IDS.includes(id as AccountId)) throw new Error('Conta inválida')
  return id as AccountId
}

function requirePlatform(p: unknown): Platform {
  if (typeof p !== 'string' || !PLATFORMS.includes(p as Platform)) throw new Error('Plataforma inválida')
  return p as Platform
}

/** Lista de pastas guardada em JSON (Pastas de jogos). */
export function readFolders(db: Db, key: string): string[] {
  return parseStringArray(repo.getSyncState(db, key))
}

/** Pastas de jogos sem loja tirados da biblioteca pelo jogador (em minúsculas). */
/** fechar a janela deixa a app em segundo plano (ligado de origem) */
export const CLOSE_TO_TRAY_KEY = 'close_to_tray'
export function readCloseToTray(db: Db): boolean {
  // ligado de origem: fechar a janela deixa a app em segundo plano (pedido do João e do Diogo)
  return repo.getSyncState(db, CLOSE_TO_TRAY_KEY) !== '0'
}

const NO_DISCORD: DiscordView = {
  status: 'indisponivel',
  detail: 'O Discord ainda não está configurado nesta versão.',
  me: null,
  friends: [],
  settings: { presence: true, shareProfile: true, notifyMessages: true, reactions: true }
}

export const NATIVE_IGNORED_KEY = 'native_ignored'
const MAX_NAME = 120
const MAX_ARGS = 500

export function createHandlers(deps: IpcDeps): Handlers {
  const { db } = deps
  const providers = deps.providers ?? PROVIDERS

  const fireCycle = (): void => {
    try {
      void Promise.resolve(deps.triggerCycle()).catch((e) => console.warn('Ciclo falhou', e))
    } catch (e) {
      console.warn('Ciclo falhou', e)
    }
  }

  const level = (): number => levelFromXp(repo.getProfile(db).xpTotal).level
  // os distintivos saíram da app: os títulos vêm só dos marcos de nível
  // mais os títulos ganhos nos desafios do mês
  const titlesNow = (): string[] => [...new Set([...levelTitlesFor(level()), ...earnedTitles(db)])]

  const useSpotify = (): boolean => readMusicSource(db) === 'spotify' && !!deps.spotify?.connected()

  /** cores tiradas da arte de cada jogo, guardadas enquanto a app está aberta (até 200 imagens) */
  const palettes = new Map<string, Promise<AmbientPalette | null>>()
  function artPalette(url: string): Promise<AmbientPalette | null> {
    if (!isArtUrl(url) || !deps.artPixels) return Promise.resolve(null)
    const hit = palettes.get(url)
    if (hit) return hit
    const p = deps.artPixels(url)
      .then((px) => (px ? ambientFromPixels(px.data, px.order) : null))
      .catch(() => null)
    if (palettes.size >= 200) palettes.delete(palettes.keys().next().value as string)
    palettes.set(url, p)
    return p
  }

  /** notícias guardadas 30 minutos, para o Início não pedir à Steam sempre que abre */
  let newsCache: { at: number; items: NewsItem[] } | null = null
  async function news(): Promise<NewsItem[]> {
    if (!deps.http) return []
    if (newsCache && deps.now() - newsCache.at < 30 * 60_000) return newsCache.items
    const sources = libraryView(db, {})
      .filter((g) => g.steamAppId !== null)
      .sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || b.hoursPlayed - a.hoursPlayed)
      .slice(0, 8)
      .map((g) => ({ gameId: g.id, name: g.name, steamAppId: g.steamAppId as number }))
    const items = await steamNews(deps.http, sources)
    // sem internet não se guarda o vazio, para voltar a tentar na próxima abertura
    if (items.length > 0) newsCache = { at: deps.now(), items }
    return items
  }

  /** nome do ficheiro de som próprio, só se o ficheiro ainda lá estiver */
  const customSoundName = (): string | null =>
    deps.soundDir && loadSoundFileUrl(deps.soundDir) !== null ? repo.getSyncState(db, 'notif_sound_name') || 'Som próprio' : null

  const priceKeys = (): PriceKeys => ({ ggdeals: loadPriceKey('ggdeals', deps.store, deps.cipher) })

  function fullProfile(): ProfileView {
    const p = profileView(db)
    const dir = deps.mediaDir
    const bannerFile = repo.getSyncState(db, 'profile_banner') === 'file' && dir ? loadMedia(dir, 'banner') : null
    const preset = repo.getSyncState(db, 'profile_banner')
    const presetKey = BANNER_PRESETS.some((b) => b.key === preset) ? (preset as string) : BANNER_PRESETS[0].key
    const custom = profileCustomOf(db)
    return {
      ...p,
      steamName: repo.getProfile(db).name,
      custom,
      backgroundUrl: dir ? loadMedia(dir, 'fundo') : null,
      plateUrl: dir ? loadMedia(dir, 'placa') : null,
      hasStrip: !!dir && mediaStamp(dir, 'faixa') !== '',
      cardImages: dir ? Object.fromEntries(CARD_IMAGES.flatMap((k) => { const v = mediaStamp(dir, k); return v ? [[k, v]] : [] })) : {},
      // um título antigo de distintivo deixa de aparecer (os escritos pelo jogador ficam)
      title: p.title && !p.titleCustom && !titlesNow().includes(p.title) ? null : p.title,
      availableTitles: [...new Set(titlesNow())],
      banner: bannerFile ? { kind: 'file', url: bannerFile } : { kind: 'preset', key: presetKey },
      customAvatarUrl: dir ? loadMedia(dir, 'avatar') : null
    }
  }

  function startActivity(id: number, game: repo.GameWithPlatforms, link: repo.PlatformLink, kind: 'play' | 'install'): void {
    try {
      deps.activities?.start({
        gameId: id,
        gameName: game.name,
        steamAppId: repo.steamAppIdOf(db, id),
        coverUrl: game.coverUrl,
        platform: link.platform,
        platformGameId: link.platformGameId,
        kind
      })
      deps.activities?.wake?.()
    } catch (e) {
      console.warn('Pop-up de atividade falhou', e)
    }
  }

  /** Emuladores deste PC: procurados de novo no máximo a cada 2 minutos. */
  let emuCache: { at: number; list: FoundEmulator[] } | null = null
  async function emulatorsNow(force = false): Promise<FoundEmulator[]> {
    if (!deps.fs || !deps.reg) return readFoundEmulators(db)
    if (!force && emuCache && deps.now() - emuCache.at < 2 * 60_000) return emuCache.list
    const list = await findEmulators({
      fs: deps.fs,
      reg: deps.reg,
      env: deps.env ?? {},
      manual: readManualEmulators(db),
      extraRoots: [...readFolders(db, 'game_folders'), ...readFolders(db, 'game_folders_auto')],
      log: (m) => console.warn(m)
    })
    saveFoundEmulators(db, list)
    emuCache = { at: deps.now(), list }
    return list
  }

  /**
   * Jogo de emulação: abre o ficheiro do jogo pelo emulador do sistema (o escolhido, o único que há, ou
   * o que o jogador escolheu agora). Com vários e nenhum escolhido, pergunta.
   */
  async function playEmulation(id: number, game: repo.GameWithPlatforms, emulatorId?: EmulatorId, remember = false): Promise<LaunchResult> {
    const links = game.platforms
      .filter((l) => l.platform === 'emulacao')
      .map((l) => ({ link: l, at: parseEmuLinkId(l.platformGameId) }))
      .filter((x): x is { link: repo.PlatformLink; at: { system: SystemId; path: string } } => x.at !== null)
    let chosen: (typeof links)[number] | null = null
    for (const x of links) {
      if (deps.fs && (await deps.fs.exists(x.at.path).catch(() => false))) {
        chosen = x
        break
      }
    }
    if (!chosen) return { ok: false, error: 'sem-ficheiro', ...(links[0] ? { system: links[0].at.system } : {}) }
    const { system, path } = chosen.at
    const list = await emulatorsNow()
    let emu: FoundEmulator | null = null
    if (emulatorId) {
      emu = list.find((e) => e.id === emulatorId && supports(e, system)) ?? null
      if (!emu) return { ok: false, error: 'sem-emulador', system }
      if (remember) saveChoice(db, system, emulatorId)
    } else {
      const pick = pickEmulator(list, system, readChoices(db)[system])
      if (pick === null) return { ok: false, error: 'sem-emulador', system }
      if (pick === 'perguntar') {
        const ids = [...new Set(list.filter((e) => supports(e, system)).map((e) => e.id))]
        return { ok: false, error: 'escolher-emulador', system, emulators: ids.map((e) => ({ id: e, name: emulatorInfo(e).name })) }
      }
      emu = pick
    }
    const args = emulatorArgs(emu, system, path)
    if (!args) return { ok: false, error: 'sem-emulador', system }
    try {
      await launch({ kind: 'exe', value: emu.exePath, args }, deps.opener)
    } catch (e) {
      console.warn('Emulador não abriu', e)
      return { ok: false, error: 'launcher', system }
    }
    // as horas contam enquanto o emulador estiver aberto (nunca a raiz de um disco inteiro)
    const dir = win32.dirname(emu.exePath)
    if (win32.dirname(dir) !== dir) deps.watcher.watch(id, dir)
    startActivity(id, game, chosen.link, 'play')
    deps.onChanged?.()
    return { ok: true }
  }

  /**
   * Como lançar pela loja. EA: o executável instalado; sem ele, o id da conta (offerId); o da instalação (contentID) não abre.
   * Battle.net: Battle.net.exe --exec="launch <código>" abre o jogo, battlenet:// só abria a página.
   * Xbox: shell:AppsFolder\\<PFN>!<App> abre o jogo, a Microsoft Store só mostrava a página.
   */
  async function storePlayTarget(link: repo.PlatformLink, game: repo.GameWithPlatforms): Promise<LaunchTarget> {
    if (link.platform === 'ea') {
      // instalado: o executável do installerdata.xml (a EA app valida a conta ao arrancar). Pelo id, a EA app
      // dizia "You don't have access" a jogos que abrem bem nela (Peggle).
      const local = game.platforms.find((p) => p.platform === 'ea' && p.installDir)?.installDir
      const eaExe = local && game.exePath && game.exePath.toLowerCase().startsWith(local.toLowerCase() + '\\')
        ? game.exePath
        : null
      if (eaExe && (!deps.fs || (await deps.fs.exists(eaExe).catch(() => false)))) return { kind: 'exe', value: eaExe }
      const offer = game.platforms.find((p) => p.platform === 'ea' && isEaOfferId(p.platformGameId))
      if (offer) return playTarget(offer, game.exePath)
    }
    if (link.platform === 'battlenet' && deps.fs) {
      const exe = await battleNetExe(deps.fs, deps.reg ?? null).catch(() => null)
      if (exe) return { kind: 'exe', value: exe, args: [`--exec=launch ${bnetLaunchCode(link.platformGameId)}`] }
    }
    if (link.platform === 'xbox' && link.installDir && deps.fs) {
      const app = await xboxAppId(deps.fs, link.installDir).catch(() => null)
      if (app) return { kind: 'exe', value: 'explorer.exe', args: [`shell:AppsFolder\\${link.platformGameId}!${app}`] }
    }
    return playTarget(link, game.exePath)
  }

  const isQuickHotkey = (accel: string): boolean => !!deps.windows && readWindows(db).quick && accel === readWindows(db).quickHotkey

  async function runLaunch(
    gameId: unknown,
    platform: Platform | undefined,
    kind: 'play' | 'install'
  ): Promise<LaunchResult> {
    try {
      const id = requireId(gameId)
      const game = repo.listGames(db).find((g) => g.id === id)
      if (!game) return { ok: false, error: 'nao-encontrado' }
      const has = (p: Platform | null): p is Platform => p !== null && game.platforms.some((l) => l.platform === p)
      const wanted = platform !== undefined
        ? requirePlatform(platform)
        : has(game.chosenPlatform) ? game.chosenPlatform : (game.preferredPlatform ?? game.platforms[0]?.platform)
      const link = game.platforms.find((p) => p.platform === wanted)
      if (!link) return { ok: false, error: 'nao-encontrado' }
      if (kind === 'play' && deps.saves && !(await deps.saves.readyToPlay(id))) return { ok: false, error: 'save-em-troca' }
      if (link.platform === 'emulacao') return kind === 'play' ? await playEmulation(id, game) : { ok: false, error: 'sem-executavel' }
      // consola: abre a página do jogo na loja, sem pop-up de instalação nem vigia de processos
      const store = consoleStoreUrl(link.platform, game.name)
      if (store) {
        try {
          await deps.opener.openExternal(store)
          return { ok: true }
        } catch {
          return { ok: false, error: 'launcher' }
        }
      }
      let target: LaunchTarget
      // .exe escolhido à mão num jogo de loja que a app não vê instalado: abre-o diretamente
      const manualStoreExe = kind === 'play' && link.platform !== 'native' && link.installDir === null && game.exePath && repo.nativeOptions(db, id).exeManual
        ? game.exePath
        : null
      const own = manualStoreExe ? null : (await deps.storeTarget?.(link, kind)) ?? null
      if (typeof own === 'string') return { ok: false, error: own }
      if (own) {
        target = own
      } else if (manualStoreExe) {
        target = { kind: 'exe', value: manualStoreExe }
      } else if (kind === 'play') {
        try {
          target = await storePlayTarget(link, game)
        } catch {
          return { ok: false, error: 'sem-executavel' }
        }
        if (link.platform === 'native') target = { ...target, args: splitArgs(repo.nativeOptions(db, id).launchArgs) }
      } else {
        const uri = installTarget(link)
        if (uri === null) return { ok: false, error: 'sem-executavel' }
        target = { kind: 'uri' as const, value: uri }
      }
      console.info(`Jogar: ${game.name} (${link.platform}, ${kind}) -> ${target.kind} ${target.value}${target.args?.length ? ' ' + target.args.join(' ') : ''}`)
      try {
        await launch(target, deps.opener)
      } catch (e) {
        console.warn('Arranque falhou', e)
        return { ok: false, error: 'launcher' }
      }
      // jogo sem loja: vigia a pasta do executável escolhido (pode não ser a da ligação)
      const watchDir = (link.platform === 'native' || manualStoreExe) && game.exePath ? gameFolderOf(game.exePath) : link.installDir
      if (kind === 'play' && watchDir) deps.watcher.watch(id, watchDir)
      if (kind === 'play') repo.setSyncState(db, `last_store_${id}`, link.platform)
      startActivity(id, game, link, kind)
      return { ok: true }
    } catch (e) {
      console.warn('Pedido de arranque inválido', e)
      return { ok: false, error: 'nao-encontrado' }
    }
  }

  /** o jogo, se só tiver a secção Nativo (ou nenhuma loja); null nos jogos de loja */
  function nativeOnly(id: number): repo.GameWithPlatforms | null {
    const g = repo.listGames(db).find((x) => x.id === id)
    if (!g) throw new Error(`Jogo ${id} não encontrado`)
    return g.platforms.every((p) => p.platform === 'native') ? g : null
  }

  /** o jogo, se só se abrir por emulação (ou também sem loja); null nos jogos de loja */
  function emulatedOnly(id: number): repo.GameWithPlatforms | null {
    const g = repo.listGames(db).find((x) => x.id === id)
    if (!g) throw new Error(`Jogo ${id} não encontrado`)
    return g.platforms.length > 0 && g.platforms.every((p) => p.platform === 'emulacao' || p.platform === 'native') ? g : null
  }

  /** Janela do Windows para escolher o .exe, e a verificação da pasta (cracks e emuladores da Steam não). */
  async function pickCheckedExe(): Promise<{ ok: true; exePath: string } | { ok: false; error: NativeExeError }> {
    const exe = deps.pickExe ? await deps.pickExe() : null
    if (!exe) return { ok: false, error: 'cancelado' }
    if (!deps.fs) return { ok: false, error: 'nao-encontrado' }
    const check = await checkChosenExe(deps.fs, exe)
    return check === 'ok' ? { ok: true, exePath: win32.normalize(exe) } : { ok: false, error: check }
  }

  const nowSec = (): number => Math.floor(deps.now() / 1000)
  const keysOn = (): { ggdeals: boolean } => ({ ggdeals: !!priceKeys().ggdeals })

  /** Descobrir: pede uma atualização em segundo plano quando passou a validade (no máximo uma vez a cada 10 min) */
  let lastDiscoverKick = 0
  function kickDiscover(force: boolean): void {
    if (!deps.discover) return
    if (!force && (deps.now() - lastDiscoverKick < 10 * 60_000 || !discoverDue(db, nowSec()))) return
    lastDiscoverKick = deps.now()
    void deps.discover.refresh(force).catch((e) => console.warn('Descobrir: atualização falhou', e))
  }

  /** Pede em segundo plano os géneros que faltam (ADN de jogador e os objetos do tema Torres). */
  let lastGenres = 0
  function loadGenres(): void {
    if (!deps.http || deps.now() - lastGenres < GENRES_GAP_MS) return
    lastGenres = deps.now()
    const ids = cards(db).flatMap((g) => (g.steamAppId !== null ? [g.steamAppId] : []))
    void refreshGenres(db, deps.http, ids)
      .then((changed) => { if (changed) deps.onChanged?.() })
      .catch((e) => console.warn('Géneros: pedido falhou', e))
  }

  /** appids vistos nas últimas pesquisas (só esses, as promoções e a lista abrem na loja) */
  const searched = new Set<number>()
  let explore: ExploreService | null = null
  let giveaways: GiveawayService | null = null
  const exploreService = (): ExploreService | null => {
    if (!deps.http) return null
    explore ??= new ExploreService({ db, http: deps.http, now: deps.now, keys: priceKeys, changed: () => deps.onChanged?.('loja'), log: console.warn })
    return explore
  }
  const knownAppId = (id: number): boolean =>
    searched.has(id) ||
    explore?.urlOf(`steam:${id}`) != null ||
    (readPromos(db)?.items ?? []).some((p) => p.appId === id) ||
    wishlistView(db, keysOn()).some((w) => w.appId === id)

  async function openSteamApp(appId: number): Promise<void> {
    if (steamInstalled(db)) {
      try {
        await deps.opener.openExternal(`steam://store/${appId}`)
        return
      } catch {
        // sem a app da Steam: abre o site
      }
    }
    await deps.opener.openExternal(steamAppUrl(appId))
  }

  const requireWishId = (id: unknown): number => {
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) throw new Error('Jogo da lista inválido')
    return id
  }

  const requireDiscord = (): DiscordService => {
    if (!deps.discord) throw new Error('Liga primeiro o Discord')
    return deps.discord
  }

  return {
    async getHome() {
      if (activeSkin(readAppearance(db)) === 'torres') loadGenres()
      return homeView(db, undefined, deps.devices?.names())
    },
    async getDiscover() {
      kickDiscover(false)
      return discoverView(db, keysOn(), discoverRefreshing())
    },
    async refreshDiscover() {
      kickDiscover(true)
      deps.onChanged?.()
    },
    async addToWishlist(item) {
      if (!item || typeof item !== 'object') throw new Error('Jogo inválido')
      const appId = item.appId
      if (typeof appId !== 'number' || !Number.isInteger(appId) || appId <= 0) throw new Error('Jogo inválido')
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, MAX_TITLE) : ''
      if (!title) throw new Error('Jogo sem nome')
      addWishlistItem(db, { appId, title, imageUrl: steamImage(item.imageUrl), source: 'app', addedAt: nowSec() })
      deps.onChanged?.()
    },
    async removeFromWishlist(id) {
      removeWishlistItem(db, requireWishId(id))
      deps.onChanged?.()
    },
    async setWishlistTarget(id, target) {
      if (target !== null && (typeof target !== 'number' || !Number.isFinite(target) || target < 0 || target > 10_000)) {
        throw new Error('Preço alvo inválido')
      }
      setWishlistTarget(db, requireWishId(id), target === null ? null : Math.round(target * 100) / 100)
      deps.onChanged?.()
    },
    async setWishlistAlert(id, on) {
      if (typeof on !== 'boolean') throw new Error('Valor inválido')
      setWishlistAlert(db, requireWishId(id), on)
      deps.onChanged?.()
    },
    async searchStore(term) {
      if (typeof term !== 'string' || !deps.http) return []
      const res = await searchForWishlist(db, deps.http, term, keysOn())
      for (const r of res) {
        if (searched.size >= 500) searched.delete(searched.values().next().value as number)
        searched.add(r.appId)
      }
      return res
    },
    async getGiveaways() {
      if (!deps.http) return { items: [], problem: true }
      giveaways ??= new GiveawayService({ http: deps.http, now: deps.now })
      return giveaways.list()
    },
    async openGiveaway(id) {
      const url = typeof id === 'number' ? giveaways?.urlOf(id) : null
      if (!url) throw new Error('Oferta desconhecida')
      return deps.opener.openExternal(url)
    },
    async searchCatalog(term) {
      if (typeof term !== 'string') return []
      return searchCatalogNames(db, term.replace(/\s+/g, ' ').trim().slice(0, 80))
    },
    async getExplore(q) {
      const query = readExploreQuery(q)
      const svc = exploreService()
      if (!svc) return { items: [], total: 0, hasMore: false, problems: [], note: null }
      return svc.page(query)
    },
    async openDiscoverLink(link) {
      if (!link || typeof link !== 'object') throw new Error('Ligação inválida')
      switch (link.to) {
        case 'allkeyshop':
          return deps.opener.openExternal('https://www.allkeyshop.com/blog/')
        case 'ggdeals':
          return deps.opener.openExternal('https://gg.deals/')
        case 'steam': {
          const id = link.appId
          if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || !knownAppId(id)) throw new Error('Jogo desconhecido')
          return openSteamApp(id)
        }
        case 'explorar': {
          const key = typeof link.key === 'string' ? link.key : ''
          const url = explore?.urlOf(key) ?? null
          if (!url) throw new Error('Jogo desconhecido')
          const m = /^steam:(\d+)$/.exec(key)
          if (m) return openSteamApp(Number(m[1]))
          if (!isAllowedExternal(url)) throw new Error('Ligação inválida')
          return deps.opener.openExternal(url)
        }
        case 'ofertas': {
          const row = getWishlistItem(db, requireWishId(link.wishlistId))
          if (!row) throw new Error('Jogo da lista não encontrado')
          const v = wishlistView(db, keysOn()).find((w) => w.id === row.id)
          const url = [v?.allkeyshopUrl, v?.ggdealsUrl].find((u): u is string => typeof u === 'string' && isAllowedExternal(u))
          if (url) return deps.opener.openExternal(url)
          if (row.appId !== null) return openSteamApp(row.appId)
          return deps.opener.openExternal(aksSearchUrl(row.title))
        }
        default:
          throw new Error('Ligação inválida')
      }
    },
    getBacklog: async () => backlogView(db),
    async setBacklogHidden(gameId, hidden) {
      if (typeof hidden !== 'boolean') throw new Error('Valor inválido')
      setBacklogHidden(db, requireId(gameId), hidden)
      deps.onChanged?.()
    },
    async getChallenges() {
      refreshChallenges(db, nowSec())
      return challengesView(db, nowSec())
    },
    async swapChallenge(id) {
      swapChallenge(db, requireWishId(id), nowSec())
      refreshChallenges(db, nowSec())
      deps.onChanged?.()
      return challengesView(db, nowSec())
    },
    getNews: () => news(),
    async getOverlay() {
      const v = deps.overlay?.data() ?? { game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: EMPTY_TRACKER, achievements: { total: 0, unlocked: 0 }, hotkey: '' }
      const look = readAppearance(db)
      const skin = activeSkin(look)
      return { ...v, ...(isConsole(skin) ? { skin, tint: skinTint(look) ?? undefined } : {}), hotkey: hotkeyLabel(readOverlayHotkey(db)), ...(deps.hasPadCombo ? { padCombo: padComboLabel(readPadCombo(db)) } : {}) }
    },
    async setPadCombo(raw) {
      const combo = normalizePadCombo(raw)
      if (!combo) throw new Error('Combinação inválida')
      repo.setSyncState(db, 'overlay_pad_combo', combo.join('+'))
      deps.onChanged?.()
      return combo
    },
    async setOverlayHotkey(raw) {
      const accel = normalizeHotkey(raw)
      if (!accel) throw new Error('Atalho inválido')
      if (accel === readOverlayLayout(db).chatHotkey || isQuickHotkey(accel)) return { ok: false, hotkey: readOverlayHotkey(db) }
      if (deps.overlay?.setHotkey && !deps.overlay.setHotkey(accel)) return { ok: false, hotkey: readOverlayHotkey(db) }
      repo.setSyncState(db, 'overlay_hotkey', accel)
      deps.onChanged?.()
      return { ok: true, hotkey: accel }
    },
    async getTrackerList(gameId) {
      return Number.isSafeInteger(gameId) ? trackerList(db, gameId) : []
    },
    async setFollowed(id, on) {
      if (!Number.isSafeInteger(id)) return { ok: false, error: 'indisponivel' }
      const r = setFollowed(db, id, on === true, nowSec())
      if (r.ok) deps.onChanged?.()
      return r
    },
    async getOverlayLayout() {
      return readOverlayLayout(db)
    },
    async setOverlayLayout(raw) {
      const cur = readOverlayLayout(db)
      // o atalho do chat só muda em setChatHotkey (tem de ser registado primeiro)
      const next = { ...sanitizeOverlayLayout(raw, cur), chatHotkey: cur.chatHotkey }
      repo.setSyncState(db, OVERLAY_LAYOUT_KEY, JSON.stringify(next))
      deps.overlay?.layoutChanged?.()
      return next
    },
    async setChatHotkey(raw) {
      const accel = normalizeHotkey(raw)
      if (!accel) throw new Error('Atalho inválido')
      const cur = readOverlayLayout(db)
      if (accel === readOverlayHotkey(db) || isQuickHotkey(accel)) return { ok: false, hotkey: cur.chatHotkey }
      if (deps.overlay?.setChatHotkey && !deps.overlay.setChatHotkey(accel)) return { ok: false, hotkey: cur.chatHotkey }
      repo.setSyncState(db, OVERLAY_LAYOUT_KEY, JSON.stringify({ ...cur, chatHotkey: accel }))
      deps.onChanged?.()
      return { ok: true, hotkey: accel }
    },
    async arrangeOverlay() {
      deps.overlay?.arrange?.()
    },
    async endPinnedChat() {
      deps.overlay?.endChat?.()
    },
    async setPinnedInteractive(on) {
      deps.overlay?.setPinnedInteractive?.(on === true)
    },
    async markChatSeen(friendId) {
      if (typeof friendId === 'string') deps.overlay?.chatSeen?.(friendId)
    },
    async startPinnedChat() {
      deps.overlay?.startChat?.()
    },
    async getMedia() {
      if (useSpotify()) return deps.spotify!.state()
      return deps.overlay?.media() ?? null
    },
    async mediaControl(cmd) {
      if (!isMediaCommand(cmd)) throw new Error('Comando inválido')
      if (useSpotify()) await deps.spotify!.control(cmd)
      else deps.overlay?.control(cmd)
    },
    async openMusicApp() {
      await deps.musicApp?.open()
    },
    async getMusicLibrary() {
      if (!useSpotify() || !deps.spotify?.playlists) return { state: 'windows' }
      return deps.spotify.playlists()
    },
    async getPlaylistTracks(id) {
      if (!isSpotifyId(id)) throw new Error('Playlist inválida')
      if (!useSpotify() || !deps.spotify?.playlistTracks) return { state: 'ok', tracks: [] }
      return deps.spotify.playlistTracks(id)
    },
    async searchMusic(query) {
      if (typeof query !== 'string' || query.length > 200) throw new Error('Pesquisa inválida')
      if (!useSpotify() || !deps.spotify?.search) return { state: 'windows' }
      return deps.spotify.search(query)
    },
    async playMusic(playlistUri, trackUri) {
      if (playlistUri !== null && !isContextUri(playlistUri)) throw new Error('Playlist inválida')
      if (trackUri != null && !isItemUri(trackUri)) throw new Error('Música inválida')
      if (playlistUri === null && trackUri == null) throw new Error('Música inválida')
      if (!useSpotify() || !deps.spotify?.play) return 'reconnect'
      const launch = deps.musicApp ? () => deps.musicApp!.open() : undefined
      return deps.spotify.play({ playlistUri, trackUri: trackUri ?? null }, launch)
    },
    async playProfileSong(raw) {
      const song = cleanSong(raw)
      if (!song) throw new Error('Música inválida')
      if (song.uri && useSpotify() && deps.spotify?.play) {
        const launch = deps.musicApp ? () => deps.musicApp!.open() : undefined
        if (await deps.spotify.play({ playlistUri: null, trackUri: song.uri }, launch) === 'ok') return 'playing'
      }
      const path = song.uri ? `track/${song.uri.slice('spotify:track:'.length)}` : `search/${encodeURIComponent(`${song.title} ${song.artist}`.trim())}`
      await deps.opener.openExternal(`https://open.spotify.com/${path}`)
      return 'opened'
    },
    async readAvatar(url) {
      if (typeof url !== 'string' || !AVATAR_URL.test(url) || !deps.readImage) return null
      return deps.readImage(url).catch(() => null)
    },
    async setMusicSource(source) {
      if (source !== 'windows' && source !== 'spotify') throw new Error('Fonte inválida')
      repo.setSyncState(db, 'music_source', source)
      deps.onChanged?.()
    },
    async connectSpotify(clientId) {
      if (!deps.spotify) return { ok: false, error: 'O Spotify não está disponível nesta versão.' }
      if (!isSpotifyClientId(clientId)) return { ok: false, error: 'O Client ID tem 32 letras e números.' }
      const r = await deps.spotify.connect(clientId.trim())
      if (r.ok) {
        repo.setSyncState(db, 'spotify_client_id', clientId.trim())
        repo.setSyncState(db, 'music_source', 'spotify')
        deps.onChanged?.()
      }
      return r
    },
    async disconnectSpotify() {
      deps.spotify?.disconnect()
      repo.setSyncState(db, 'music_source', 'windows')
      deps.onChanged?.()
    },
    async readScene() {
      return (await deps.overlay?.scene?.()) ?? null
    },
    async closeOverlay() {
      deps.overlay?.close()
    },
    getArtPalette: (url) => artPalette(url),
    async openNews(steamAppId, id) {
      if (!Number.isInteger(steamAppId) || steamAppId <= 0 || typeof id !== 'string' || !/^\d{1,25}$/.test(id)) throw new Error('Notícia inválida')
      await deps.opener.openExternal(newsUrl(steamAppId, id))
    },
    getLibrary: async (filter) => libraryView(db, filter ?? {}),
    getGame: async (id) => gameView(db, requireId(id)),
    getGameDetails: async (id) => {
      const gameId = requireId(id)
      if (!deps.http) return null
      return gameDetails(db, gameId, { http: deps.http, nowSec: Math.floor(deps.now() / 1000) })
    },
    getGamePrices: async (id, refresh) => {
      const gameId = requireId(id)
      if (!deps.http) return null
      return gamePrices(db, gameId, { http: deps.http, keys: priceKeys(), nowSec: Math.floor(deps.now() / 1000), refresh: refresh === true })
    },
    async openPriceOffer(id, url) {
      const gameId = requireId(id)
      const keys = priceKeys()
      if (typeof url !== 'string' || !offerUrls(db, gameId, { ggdeals: !!keys.ggdeals }).has(url)) throw new Error('Endereço de compra desconhecido')
      const steamApp = steamStoreAppId(url)
      if (steamApp !== null && steamInstalled(db)) {
        try {
          await deps.opener.openExternal(`steam://store/${steamApp}`)
          return
        } catch {
          // sem a app da Steam: abre o site
        }
      }
      await deps.opener.openExternal(await resolveOfferUrl(db, gameId, url, deps.http))
    },
    async getStoreGame(ref) {
      return storeGameView(db, readStoreRef(ref), { http: deps.http, nowSec: nowSec() })
    },
    async getStorePrices(ref, refresh) {
      const subject = readStoreRef(ref)
      if (!deps.http) return null
      return subjectPrices(db, subject, { http: deps.http, keys: priceKeys(), nowSec: nowSec(), refresh: refresh === true })
    },
    async openStoreOffer(ref, url) {
      const subject = readStoreRef(ref)
      if (typeof url !== 'string' || !subjectOfferUrls(db, subject, keysOn()).has(url)) throw new Error('Endereço de compra desconhecido')
      const steamApp = steamStoreAppId(url)
      if (steamApp !== null) return openSteamApp(steamApp)
      await deps.opener.openExternal(await resolveSubjectOfferUrl(db, subject, url, deps.http))
    },
    async getStoreAchievements(appId) {
      if (typeof appId !== 'number' || !Number.isSafeInteger(appId) || appId <= 0) throw new Error('Jogo inválido')
      const key = loadSteamKey(deps.store, deps.cipher)
      return storeAchievements(appId, { api: deps.createApi(key ?? ''), hasKey: key !== null, nowSec: nowSec() })
    },
    async addStoreGame(ref) {
      const r = readStoreRef(ref)
      const res = addStoreGame(db, r)
      if (res.ok) {
        deps.onChanged?.()
        fireCycle()
      }
      return res
    },
    async setPriceKey(source, raw) {
      const s = requirePriceSource(source)
      const key = typeof raw === 'string' ? raw.trim() : ''
      if (!isValidPriceKeyFormat(key)) return { ok: false, error: 'formato' }
      // confirma primeiro: uma chave recusada não pode apagar a que já estava guardada
      const check = deps.http ? await checkPriceKey(deps.http, s, key, Math.floor(deps.now() / 1000)) : 'sem-resposta'
      if (check === 'invalida') return { ok: false, error: 'invalida' }
      try {
        savePriceKey(s, key, deps.store, deps.cipher)
      } catch {
        return { ok: false, error: 'cifra' }
      }
      deps.onChanged?.()
      return { ok: true, checked: check === 'ok' }
    },
    async clearPriceKey(source) {
      clearPriceKey(requirePriceSource(source), deps.store)
      deps.onChanged?.()
    },
    async setImageKey(raw) {
      const key = typeof raw === 'string' ? raw.trim() : ''
      if (!isValidPriceKeyFormat(key)) return { ok: false, error: 'formato' }
      const check = deps.http ? await checkSgdbKey(deps.http, key) : 'sem-resposta'
      if (check === 'invalida') return { ok: false, error: 'invalida' }
      try {
        saveImageKey(key, deps.store, deps.cipher)
      } catch {
        return { ok: false, error: 'cifra' }
      }
      // os jogos sem capa voltam a ser procurados já, agora também na SteamGridDB
      resetCoverChecks(db)
      resetExtraArtChecks(db)
      deps.onChanged?.()
      fireCycle()
      return { ok: true, checked: check === 'ok' }
    },
    async clearImageKey() {
      clearImageKey(deps.store)
      deps.onChanged?.()
    },
    getProfile: async () => fullProfile(),
    async getProfilePage() {
      const ov = deps.overlay?.data()
      const running = ov?.running && ov.game && ov.sessionStartedAt !== null ? { gameId: ov.game.id, startedAt: ov.sessionStartedAt } : null
      if (!profileCustomOf(db).hidden.includes('adn')) loadGenres()
      return profilePageView(db, { now: Math.floor(deps.now() / 1000), running })
    },
    async getProfileBlocks(blocks) {
      const mine = cleanBlocks(blocks) ?? []
      if (mine.some((b) => b.kind === 'adn')) loadGenres()
      return blockFacts(db, mine, Math.floor(deps.now() / 1000))
    },
    async setProfileBio(bio) {
      repo.setSyncState(db, 'profile_bio', cleanBio(bio))
      deps.onChanged?.()
    },
    async setProfileStatus(status) {
      if (!PROFILE_STATUSES.includes(status)) throw new Error('Estado inválido')
      repo.setSyncState(db, 'profile_status', status)
      deps.onChanged?.()
    },
    async setFavoriteGame(gameId) {
      if (gameId === null) repo.setSyncState(db, 'profile_favorite', '')
      else {
        const id = requireId(gameId)
        if (!db.prepare('SELECT 1 FROM games WHERE id = ?').get(id)) throw new Error('Jogo não encontrado')
        repo.setSyncState(db, 'profile_favorite', String(id))
      }
      deps.onChanged?.()
    },
    async setShowcase(items) {
      repo.setSyncState(db, 'profile_showcase', items === null ? '' : JSON.stringify(checkShowcase(db, items)))
      deps.onChanged?.()
    },
    getTimeline: async (limit) => timelineView(db, limit),
    getAllAchievements: async (filter) => allAchievementsView(db, filter ?? {}),

    play: (gameId, platform) => runLaunch(gameId, platform, 'play'),
    install: (gameId, platform) => runLaunch(gameId, platform, 'install'),

    async chooseGameExe(gameId) {
      const id = requireId(gameId)
      const g = nativeOnly(id)
      if (!g) {
        // jogo de loja que a app não vê instalado (EA, Epic…): o jogador aponta o .exe e o Jogar passa a abri-lo
        const full = repo.listGames(db).find((x) => x.id === id)
        if (!full || !full.platforms.some((p) => PC_STORES.includes(p.platform))) return { ok: false, error: 'loja' }
        const picked = await pickCheckedExe()
        if (!picked.ok) return picked
        repo.setManualExe(db, id, picked.exePath)
        deps.onChanged?.()
        return { ok: true, exePath: picked.exePath }
      }
      const picked = await pickCheckedExe()
      if (!picked.ok) return picked
      if (!g.platforms.some((p) => p.platform === 'native' && p.installDir !== null)) {
        // jogo juntado pela Loja: a ligação provisória ("loja:<appid>") dá lugar à pasta, como a deteção a vê
        for (const p of g.platforms) if (p.platform === 'native' && p.installDir === null) repo.removePlatformLink(db, 'native', p.platformGameId)
        const folder = gameFolderOf(picked.exePath)
        repo.addPlatformLink(db, g.id, { platform: 'native', platformGameId: folder.toLowerCase(), installDir: folder })
      }
      repo.setManualExe(db, g.id, picked.exePath)
      deps.onChanged?.()
      return { ok: true, exePath: picked.exePath }
    },

    async addNativeGame() {
      const picked = await pickCheckedExe()
      if (!picked.ok) return picked
      const folder = gameFolderOf(picked.exePath)
      const linkId = folder.toLowerCase()
      let id = repo.findGameIdByLink(db, 'native', linkId)
      if (id === null) {
        const name = cleanName(win32.basename(folder)) || cleanName(win32.basename(picked.exePath, '.exe')) || 'Jogo'
        id = repo.findGameIdByName(db, name) ?? repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: 'native', exePath: picked.exePath, installed: true })
        repo.addPlatformLink(db, id, { platform: 'native', platformGameId: linkId, installDir: folder })
      }
      repo.setManualExe(db, id, picked.exePath)
      // tirado antes da biblioteca e agora juntado à mão: volta a contar
      const ignored = readFolders(db, NATIVE_IGNORED_KEY)
      if (ignored.includes(linkId)) repo.setSyncState(db, NATIVE_IGNORED_KEY, JSON.stringify(ignored.filter((x) => x !== linkId)))
      deps.onChanged?.()
      fireCycle()
      return { ok: true, gameId: id }
    },

    async setGameLaunchArgs(gameId, args) {
      const g = nativeOnly(requireId(gameId))
      if (!g) throw new Error('Só jogos sem loja têm argumentos de arranque')
      if (args !== null && typeof args !== 'string') throw new Error('Argumentos inválidos')
      const clean = (args ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, MAX_ARGS)
      repo.setLaunchArgs(db, g.id, clean || null)
      deps.onChanged?.()
    },

    async renameGame(gameId, name) {
      const id = requireId(gameId)
      const g = nativeOnly(id) ?? emulatedOnly(id)
      if (!g) return { ok: false, error: 'loja' }
      const clean = typeof name === 'string' ? name.replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, MAX_NAME) : ''
      if (!clean) return { ok: false, error: 'vazio' }
      const other = repo.findGameIdByName(db, clean)
      if (other !== null && other !== g.id) return { ok: false, error: 'existe' }
      repo.renameGame(db, g.id, clean)
      deps.onChanged?.()
      return { ok: true }
    },

    async setGameCover(gameId, action) {
      const id = requireId(gameId)
      if (action !== 'escolher' && action !== 'automatica') throw new Error('Ação inválida')
      const game = repo.listGames(db).find((g) => g.id === id)
      if (!game) throw new Error('Jogo não encontrado')
      // os jogos da Steam mostram sempre a arte da Steam
      if (game.platforms.some((p) => p.platform === 'steam')) return { ok: false, error: 'steam' }
      const dir = deps.coversDir
      if (!dir) return { ok: false, error: 'cancelado' }
      if (action === 'automatica') {
        removeCustomCover(dir, id)
        repo.setCover(db, id, null)
        // volta a procurar a imagem automática no próximo ciclo
        repo.setSyncState(db, `cover_checked_${id}`, '0')
        deps.onChanged?.()
        return { ok: true }
      }
      const bytes = deps.pickImage ? await deps.pickImage() : null
      if (!bytes) return { ok: false, error: 'cancelado' }
      const err = saveCustomCover(dir, id, bytes)
      if (err) return { ok: false, error: err }
      repo.setCover(db, id, customCoverUrl(id, Date.now()))
      deps.onChanged?.()
      return { ok: true }
    },

    async removeNativeGame(gameId) {
      const g = nativeOnly(requireId(gameId))
      if (!g) throw new Error('Só se tiram da biblioteca jogos sem loja')
      // só as pastas ficam na lista das ignoradas (a ligação da Loja não é uma pasta)
      const ids = g.platforms.filter((p) => p.platform === 'native' && p.installDir !== null).map((p) => p.platformGameId.toLowerCase())
      const ignored = [...new Set([...readFolders(db, NATIVE_IGNORED_KEY), ...ids])].slice(-500)
      repo.setSyncState(db, NATIVE_IGNORED_KEY, JSON.stringify(ignored))
      repo.deleteGame(db, g.id)
      deps.onChanged?.()
    },

    async getSaves(gameId) {
      if (!deps.saves) return { status: 'sem-suporte', on: false, folders: [], chosen: false, cloud: false, problem: null, copies: [] }
      return deps.saves.view(requireId(gameId))
    },

    async copySave(gameId) {
      if (!deps.saves) return 'falhou'
      return deps.saves.copyNow(requireId(gameId))
    },

    async restoreSave(gameId, copyId) {
      if (!deps.saves || typeof copyId !== 'string') return { ok: false, error: 'falhou' }
      return deps.saves.restore(requireId(gameId), copyId)
    },

    async setSaveFolder(gameId, how) {
      const id = requireId(gameId)
      if (!deps.saves) return { ok: false, error: 'cancelado' }
      if (how === 'lista') return deps.saves.chooseFolder(id, null)
      const dir = await deps.pickFolder?.('Escolher a pasta onde o jogo guarda o save')
      return dir ? deps.saves.chooseFolder(id, dir) : { ok: false, error: 'cancelado' }
    },

    async getSaveSettings() {
      if (!deps.saves) throw new Error('Sem cópias de saves')
      return deps.saves.usage()
    },

    async setSaveSettings(p) {
      deps.saves?.set(p ?? {})
      deps.onChanged?.()
    },

    async moveSaveCopies() {
      const dir = deps.saves ? await deps.pickFolder?.('Escolher onde ficam as cópias dos saves') : null
      if (!dir) return false
      await deps.saves!.setFolder(dir)
      return true
    },

    async openGameFolder(gameId) {
      const g = nativeOnly(requireId(gameId))
      if (!g || !deps.openPath) return
      const dir = g.exePath ? gameFolderOf(g.exePath) : g.platforms.find((p) => p.platform === 'native')?.installDir
      if (dir) await deps.openPath(dir)
    },

    getDevices: async () => deps.devices?.view() ?? NO_DEVICES,
    syncDevices: async () => deps.devices?.sync() ?? NO_DEVICES,
    startDevicePairing: async () => deps.devices?.startPairing() ?? NO_DEVICES,
    cancelDevicePairing: async () => deps.devices?.cancelPairing() ?? NO_DEVICES,
    async enterDeviceCode(code) {
      if (typeof code !== 'string' || code.length > 100) throw new Error('Código inválido')
      return deps.devices?.enterCode(code) ?? NO_DEVICES
    },
    setDeviceSameLook: async (on) => deps.devices?.setSameLook(on === true) ?? NO_DEVICES,
    confirmDeviceLink: async () => deps.devices?.confirm() ?? NO_DEVICES,
    cancelDeviceLink: async () => deps.devices?.cancelLink() ?? NO_DEVICES,
    unlinkThisDevice: async (undo) => deps.devices?.unlink(undo === true) ?? NO_DEVICES,
    async removeDevice(id) {
      if (typeof id !== 'string') throw new Error('Aparelho inválido')
      return deps.devices?.remove(id) ?? NO_DEVICES
    },

    getMobile: async () => deps.mobile?.view() ?? NO_MOBILE,
    refreshMobile: async () => deps.mobile?.refresh() ?? NO_MOBILE,
    startMobilePairing: async () => deps.mobile?.startPairing() ?? NO_MOBILE,
    cancelMobilePairing: async () => deps.mobile?.cancelPairing() ?? NO_MOBILE,
    async unlinkMobile(id) {
      if (typeof id !== 'string') throw new Error('Telemóvel inválido')
      return deps.mobile?.unlink(id) ?? NO_MOBILE
    },

    async getDiscord() {
      return deps.discord?.view() ?? NO_DISCORD
    },
    async discordConnect() {
      return deps.discord ? deps.discord.connect() : NO_DISCORD
    },
    async discordDisconnect() {
      return deps.discord ? deps.discord.disconnect() : NO_DISCORD
    },
    async getDiscordChat(friendId) {
      return deps.discord && typeof friendId === 'string' ? deps.discord.chat(friendId) : []
    },
    async sendDiscordMessage(friendId, text) {
      if (!deps.discord) return { ok: false, error: 'desligado' }
      return deps.discord.send(friendId, text)
    },
    refreshFriends: async () => deps.discord?.refreshFriends(),
    async getFriendProfile(friendId) {
      return deps.discord && typeof friendId === 'string' ? deps.discord.friendProfile(friendId) : null
    },
    async getFriendPage(friendId) {
      return deps.discord && typeof friendId === 'string' ? deps.discord.friendPage(friendId) : null
    },
    async getCardImage(kind, owner, version) {
      if (!isCardImage(kind)) return null
      if (typeof owner !== 'string') return deps.mediaDir ? loadMedia(deps.mediaDir, kind) : null
      return deps.discord && isImageVersion(version) ? deps.discord.friendCardImage(owner, kind, version) : null
    },
    getCardFigure: async (pose, owner) => (isKnight(pose) ? deps.discord?.cardFigure(pose, typeof owner === 'string' ? owner : null) ?? null : null),
    getCardChoices: async () => cardChoices(db),
    async getFriendPlate(friendId) {
      return deps.discord && typeof friendId === 'string' ? deps.discord.friendPlate(friendId) : null
    },
    async setDiscordSettings(settings) {
      if (!settings || typeof settings !== 'object') throw new Error('Definições inválidas')
      if (!deps.discord) return NO_DISCORD.settings
      const r = await deps.discord.setSettings(settings)
      deps.onChanged?.()
      return r
    },

    getSecretSet: async (key, owner) => (typeof key === 'string' && secretSet(secretKey(key)) ? deps.discord?.secretSet(key, typeof owner === 'string' ? owner : null) ?? null : null),
    listSecretSets: async () => deps.discord?.secretSets() ?? [],
    listCardScenes: async () => deps.discord?.cardScenes() ?? [],
    listOwnThemes: async () => deps.discord?.ownThemes() ?? [],
    getOwnTheme: async (key) => (typeof key === 'string' && deps.discord?.ownTheme(key)) || null,
    getCardScene: async (key, owner) => deps.discord?.cardScene(key, typeof owner === 'string' ? owner : null) ?? null,
    async capturePart(area) {
      const { x, y, width, height } = (area ?? {}) as Partial<WindowArea>
      const ok = [x, y, width, height].every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 10_000) && !!width && !!height
      return ok ? deps.capture?.({ x, y, width, height } as WindowArea) ?? null : null
    },
    async refreshItems() {
      if (await deps.discord?.fetchItems()) deps.onChanged?.()
    },
    async useCode(code) {
      const r = (await deps.discord?.useCode(code)) ?? { ok: false as const, error: 'sem-sessao' as const }
      if (r.ok) deps.onChanged?.()
      return r
    },
    sendReaction: async (friendId, kind) => deps.discord?.sendReaction(friendId, kind) ?? 'sem-sessao',
    getPulse: async () => ({ gameOpen: (deps.runningGames?.() ?? 0) > 0, reactions: deps.discord?.takeReactions() ?? [] }),
    getOwnerPanel: async () => deps.discord?.ownerPanel() ?? null,
    async createCode(set, max) {
      if (typeof set !== 'string' || !Number.isInteger(max) || max < 1 || max > 1000) throw new Error('Código inválido')
      return requireDiscord().createCode(set, max)
    },
    cancelCode: async (id) => requireDiscord().cancelCode(String(id)),
    async uploadSecretSet(json) {
      if (typeof json !== 'string' || json.length > 8_000_000) throw new Error('O ficheiro é grande demais')
      return requireDiscord().uploadSet(json)
    },

    getActivities: async () => deps.activities?.list() ?? [],

    async dismissActivity(id) {
      deps.activities?.dismiss(requireId(id))
    },

    async getSessionRecap() {
      const r = deps.recap?.get() ?? null
      return r && { ...r, askNote: readAskNote(db) }
    },

    async dismissSessionRecap() {
      deps.recap?.clear()
    },

    getGameNotes: async () => readNotes(db),

    async setGameNote(gameId, text) {
      const id = requireId(gameId)
      if (typeof text !== 'string') throw new Error('Texto inválido')
      if (!db.prepare('SELECT 1 FROM games WHERE id = ?').get(id)) throw new Error('Esse jogo já não existe')
      setNote(db, id, text, nowSec())
      deps.onChanged?.('notas')
      void deps.devices?.soon().catch((e) => console.warn('Aparelhos: troca falhou', e))
    },

    async setAskNote(on) {
      if (typeof on !== 'boolean') throw new Error('Valor inválido')
      repo.setSyncState(db, ASK_NOTE_KEY, on ? '1' : '0')
      deps.onChanged?.()
    },

    async openGameInApp(gameId) {
      deps.openInApp?.(requireId(gameId))
    },

    async setChosenPlatform(gameId, platform) {
      const id = requireId(gameId)
      const p = platform === null ? null : requirePlatform(platform)
      if (p !== null && !repo.listGames(db).some((g) => g.id === id && g.platforms.some((l) => l.platform === p))) {
        throw new Error('Esse jogo não está nessa loja')
      }
      repo.setChosenPlatform(db, id, p)
      deps.onChanged?.()
    },

    async refresh() {
      await deps.triggerCycle()
    },

    async getSettings(): Promise<SettingsView> {
      const s = repo.getSyncState(db, 'steam_status')
      const steamStatus = STATUSES.includes(s as SteamStatus) ? (s as SteamStatus) : 'sem-chave'
      return {
        appearance: readAppearance(db),
        steamStatus,
        steamFrom: steamStatus === 'sem-chave' || steamStatus === 'sem-conta' ? deps.devices?.steamFrom() ?? null : null,
        steamErrors: parseStringArray(repo.getSyncState(db, 'steam_errors')),
        hasKey: loadSteamKey(deps.store, deps.cipher) !== null,
        steamName: repo.getProfile(db).name,
        accounts: ACCOUNT_IDS.map((id) => accountView(db, id, loadCredentials(id, deps.store, deps.cipher) !== null)),
        autoDetected: (['battlenet'] as const).map((platform) => ({ platform, installed: repo.installedCount(db, platform) })),
        appVersion: deps.appVersion ?? null,
        notifications: { ...readNotificationSettings(db), customSound: customSoundName() },
        gameFolders: { auto: readFolders(db, 'game_folders_auto'), custom: readFolders(db, 'game_folders') },
        overlayHotkey: readOverlayHotkey(db),
        ...(deps.hasPadCombo ? { padCombo: readPadCombo(db) } : {}),
        overlayLayout: readOverlayLayout(db),
        music: {
          source: readMusicSource(db),
          spotifyConnected: deps.spotify?.connected() ?? false,
          spotifyClientId: repo.getSyncState(db, 'spotify_client_id') || null,
          redirectUri: SPOTIFY_REDIRECT,
          spotifyNeedsReconnect: !!deps.spotify?.connected() && deps.spotify.canBrowse?.() === false
        },
        priceKeys: { ggdeals: loadPriceKey('ggdeals', deps.store, deps.cipher) !== null },
        imageKey: loadImageKey(deps.store, deps.cipher) !== null,
        steamFamily: familyView(db),
        bigPicture: readBigPicture(db, !!deps.deck),
        closeToTray: readCloseToTray(db),
        askNote: readAskNote(db),
        openAtLogin: deps.loginItem ? deps.loginItem.get() : null,
        ...(deps.pet ? { pet: readPet(db), petUnlocks: petUnlocks(db), pieceUnlocks: pieceUnlocks(db) } : {}),
        ...(deps.windows ? { windows: readWindows(db), quickTaken: deps.windows.quickTaken?.() ?? false } : {})
      }
    },

    async setBigPicture(on) {
      if (typeof on !== 'boolean') throw new Error('Valor inválido')
      deps.bigPicture?.set(on)
    },

    async returnToGame() {
      return (await deps.deck?.returnToGame()) ?? false
    },
    async openSteamKeyboard() {
      await deps.deck?.keyboard()
    },

    async setBigPictureSettings(p) {
      if (typeof p !== 'object' || p === null) throw new Error('Definições inválidas')
      if (p.onController !== undefined) {
        if (!CONTROLLER_CHOICES.includes(p.onController)) throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_on_controller', p.onController)
      }
      if (p.switchConfirm !== undefined) {
        if (p.switchConfirm !== 'direita' && p.switchConfirm !== 'baixo') throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_switch_confirm', p.switchConfirm)
      }
      if (p.theme !== undefined) {
        if (!BP_THEMES.includes(p.theme)) throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_theme', p.theme)
      }
      if (p.color !== undefined) {
        const { theme } = readBigPicture(db)
        if (!isBpColor(theme, p.color)) throw new Error('Escolha inválida')
        repo.setSyncState(db, `bp_color_${theme}`, String(p.color))
      }
      if (p.tint !== undefined) {
        if (p.tint !== null && !isTint(p.tint)) throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_tint', p.tint === null ? '' : String(p.tint))
      }
      if (p.sounds !== undefined) {
        if (typeof p.sounds !== 'boolean') throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_sounds', p.sounds ? '1' : '0')
      }
      if (p.bigText !== undefined) {
        if (typeof p.bigText !== 'boolean') throw new Error('Escolha inválida')
        repo.setSyncState(db, 'bp_big_text', p.bigText ? '1' : '0')
      }
      deps.onChanged?.()
      return readBigPicture(db, !!deps.deck)
    },

    async addGameFolder() {
      const picked = await deps.pickFolder?.()
      if (!picked) return null
      const path = picked.replace(/[\\/]+$/, '')
      if (!/^[A-Za-z]:\\/.test(path + '\\')) throw new Error('Pasta inválida')
      const list = readFolders(db, 'game_folders')
      if (!list.some((p) => p.toLowerCase() === path.toLowerCase())) {
        repo.setSyncState(db, 'game_folders', JSON.stringify([...list, path]))
        deps.onChanged?.()
        fireCycle()
      }
      return path
    },

    async removeGameFolder(path) {
      if (typeof path !== 'string') throw new Error('Pasta inválida')
      const list = readFolders(db, 'game_folders')
      repo.setSyncState(db, 'game_folders', JSON.stringify(list.filter((p) => p.toLowerCase() !== path.toLowerCase())))
      deps.onChanged?.()
      fireCycle()
    },

    async getEmulation(): Promise<EmulationView> {
      const list = await emulatorsNow()
      const games: Partial<Record<SystemId, number>> = {}
      const rows = db.prepare("SELECT DISTINCT game_id AS id, platform_game_id AS pid FROM game_platforms WHERE platform = 'emulacao'").all() as { id: number; pid: string }[]
      const counted = new Set<string>()
      for (const r of rows) {
        const at = parseEmuLinkId(r.pid)
        if (!at || counted.has(`${at.system}:${r.id}`)) continue
        counted.add(`${at.system}:${r.id}`)
        games[at.system] = (games[at.system] ?? 0) + 1
      }
      return {
        emulators: list.map((e) => ({ id: e.id, name: emulatorInfo(e.id).name, exePath: e.exePath, systems: systemsOf(e), manual: e.manual })),
        folders: readRomFolders(db),
        choices: readChoices(db),
        games,
        retro: retroView(db, loadRetroCredentials(deps.store, deps.cipher) !== null)
      }
    },

    async connectRetro(rawUser, rawKey) {
      const user = typeof rawUser === 'string' ? rawUser.trim() : ''
      const key = typeof rawKey === 'string' ? rawKey.trim() : ''
      if (!validUser(user) || !validKey(key)) return { ok: false, error: 'formato' }
      if (!deps.http) return { ok: false, error: 'sem-rede' }
      let name: string
      try {
        name = (await raProfile(deps.http, { user, key })).user
      } catch (e) {
        return { ok: false, error: e instanceof AccountExpiredError ? 'recusada' : 'sem-rede' }
      }
      try {
        saveRetroCredentials({ user, key }, deps.store, deps.cipher)
      } catch {
        return { ok: false, error: 'cifra' }
      }
      markRetroConnected(db, name)
      deps.onChanged?.()
      fireCycle()
      return { ok: true, user: name }
    },

    async disconnectRetro() {
      clearRetroCredentials(deps.store)
      markRetroDisconnected(db)
      deps.onChanged?.()
    },

    async chooseRomFile(gameId) {
      const id = requireId(gameId)
      const g = repo.listGames(db).find((x) => x.id === id)
      if (!g) throw new Error(`Jogo ${id} não encontrado`)
      const links = g.platforms.flatMap((l) => {
        const at = l.platform === 'emulacao' ? parseEmuLinkId(l.platformGameId) : null
        return at ? [{ ...at, pid: l.platformGameId }] : []
      })
      if (links.length === 0) return { ok: false, error: 'nao-emulacao' }
      const system = links[0].system
      const info = systemInfo(system)
      const exts = info.exts.map((e) => e.replace(/^\./, ''))
      const file = deps.pickFile ? await deps.pickFile(`Escolher o ficheiro de ${g.name} (${info.short})`, info.name, exts.length > 0 ? exts : ['*']) : null
      if (!file) return { ok: false, error: 'cancelado' }
      const path = win32.normalize(file)
      if (exts.length > 0 && !exts.some((e) => path.toLowerCase().endsWith(`.${e}`))) return { ok: false, error: 'extensao' }
      if (isBlockedFolder(path)) return { ok: false, error: 'bloqueada' }
      db.transaction(() => {
        // o ficheiro substitui a ligação sem ficheiro do RetroAchievements; as outras ficam
        for (const l of links) if (isRaPath(l.path)) repo.removePlatformLink(db, 'emulacao', l.pid)
        repo.addPlatformLink(db, id, { platform: 'emulacao', platformGameId: emuLinkId(system, path), installDir: win32.dirname(path) })
        // o jogo fica instalado enquanto o ficheiro existir, mesmo fora das pastas de jogos
        repo.setManualExe(db, id, path)
        repo.setInstalled(db, id, true)
      })()
      deps.onChanged?.()
      return { ok: true, path }
    },

    async addEmulator(): Promise<AddEmulatorResult> {
      const exe = deps.pickExe ? await deps.pickExe('Escolher o executável do emulador') : null
      if (!exe) return { ok: false, error: 'cancelado' }
      const id = emulatorOfExe(exe)
      if (!id) return { ok: false, error: 'desconhecido' }
      if (!deps.fs || !(await deps.fs.exists(exe).catch(() => false))) return { ok: false, error: 'nao-encontrado' }
      saveManualEmulators(db, [...readManualEmulators(db), win32.normalize(exe)])
      await emulatorsNow(true)
      deps.onChanged?.()
      fireCycle()
      return { ok: true, name: emulatorInfo(id).name }
    },

    async removeEmulator(exePath) {
      if (typeof exePath !== 'string') throw new Error('Emulador inválido')
      const key = win32.normalize(exePath).toLowerCase()
      saveManualEmulators(db, readManualEmulators(db).filter((p) => win32.normalize(p).toLowerCase() !== key))
      await emulatorsNow(true)
      deps.onChanged?.()
    },

    async addRomFolder(system): Promise<AddRomFolderResult> {
      if (!isSystemId(system)) throw new Error('Sistema inválido')
      const picked = await deps.pickFolder?.(`Escolher a pasta dos jogos de ${systemInfo(system).name}`)
      if (!picked) return { ok: false, error: 'cancelado' }
      const path = win32.normalize(picked).replace(/[\\/]+$/, '')
      if (!/^[A-Za-z]:\\./.test(path)) return { ok: false, error: 'invalida' }
      // regra do projeto: nunca as pastas de BIOS, firmware ou chaves dos emuladores
      if (isBlockedFolder(path)) return { ok: false, error: 'bloqueada' }
      const list = readRomFolders(db)
      if (!list.some((f) => f.system === system && f.path.toLowerCase() === path.toLowerCase())) {
        saveRomFolders(db, [...list, { system, path }])
        deps.onChanged?.()
        fireCycle()
      }
      return { ok: true, path }
    },

    async removeRomFolder(system, path) {
      if (!isSystemId(system) || typeof path !== 'string') throw new Error('Pasta inválida')
      saveRomFolders(db, readRomFolders(db).filter((f) => !(f.system === system && f.path.toLowerCase() === path.toLowerCase())))
      // os jogos dessa pasta saem; os que já foram jogados ou têm uma nota ficam, como não instalados
      const rows = db.prepare("SELECT game_id AS id, platform_game_id AS pid FROM game_platforms WHERE platform = 'emulacao'").all() as { id: number; pid: string }[]
      const stillCovered = (p: { system: SystemId; path: string }): boolean => readRomFolders(db).some((f) => f.system === p.system && isInside(p.path, f.path))
      db.transaction(() => {
        for (const r of rows) {
          const at = parseEmuLinkId(r.pid)
          if (!at || at.system !== system || !isInside(at.path, path) || stillCovered(at)) continue
          const links = (db.prepare('SELECT COUNT(*) AS n FROM game_platforms WHERE game_id = ?').get(r.id) as { n: number }).n
          const played = repo.playTime(db, r.id).seconds > 0 || (db.prepare('SELECT 1 FROM sessions WHERE game_id = ? LIMIT 1').get(r.id) !== undefined)
          if (links > 1) repo.removePlatformLink(db, 'emulacao', r.pid)
          else if (!played && !hasNote(db, r.id)) repo.deleteGame(db, r.id)
          else repo.setInstalled(db, r.id, false)
        }
      })()
      deps.onChanged?.()
      fireCycle()
    },

    async setSystemEmulator(system, emulator) {
      if (!isSystemId(system) || (emulator !== null && !isEmulatorId(emulator))) throw new Error('Escolha inválida')
      saveChoice(db, system, emulator)
      deps.onChanged?.()
    },

    async playEmulated(gameId, emulator, remember) {
      if (!isEmulatorId(emulator)) throw new Error('Emulador inválido')
      const id = requireId(gameId)
      const game = repo.listGames(db).find((g) => g.id === id)
      if (!game) return { ok: false, error: 'nao-encontrado' }
      try {
        return await playEmulation(id, game, emulator, remember === true)
      } catch (e) {
        console.warn('Arranque pelo emulador falhou', e)
        return { ok: false, error: 'launcher' }
      }
    },

    async setNotifications(n) {
      saveNotificationSettings(db, n)
      deps.onChanged?.()
    },

    async setCloseToTray(on) {
      if (typeof on !== 'boolean') throw new Error('Valor inválido')
      repo.setSyncState(db, CLOSE_TO_TRAY_KEY, on ? '1' : '0')
      deps.onChanged?.()
    },

    async setOpenAtLogin(on) {
      if (typeof on !== 'boolean') throw new Error('Valor inválido')
      if (!deps.loginItem) throw new Error('Indisponível')
      deps.loginItem.set(on)
      repo.setSyncState(db, LOGIN_FOR_BP, '0')
      // sem iniciar com o Windows, o Big Picture ao ligar o PC não acontecia
      if (!on && readWindows(db).bigPicture) saveWindows(db, { bigPicture: false })
      deps.onChanged?.()
    },

    async setPet(patch) {
      if (!deps.pet) throw new Error('Indisponível')
      if (patch?.pet && PET_IDS.includes(patch.pet) && !isPetOpen(db, patch.pet)) throw new Error('Este pet ainda não está aberto')
      if (patch?.wear && validPet('wear', patch.wear) && !isWearOpen(db, patch.wear)) throw new Error('Esta peça ainda não está aberta')
      savePet(db, patch)
      deps.pet.changed()
      deps.onChanged?.()
    },

    async getPetApps() {
      return deps.pet?.apps() ?? []
    },

    async petPointer(kind) {
      if (!PET_POINTERS.includes(kind)) throw new Error('Valor inválido')
      deps.pet?.pointer(kind)
    },

    async petOver(on) {
      deps.pet?.over(on === true)
    },

    async setWindows(patch) {
      if (!deps.windows) throw new Error('Indisponível')
      // as teclas têm de ser registadas primeiro: setQuickHotkey
      if (patch && 'quickHotkey' in patch) throw new Error('Valor inválido')
      const before = readWindows(db)
      const { bigPicture } = saveWindows(db, patch)
      if (deps.loginItem && bigPicture !== before.bigPicture) {
        if (bigPicture && !deps.loginItem.get()) {
          deps.loginItem.set(true)
          repo.setSyncState(db, LOGIN_FOR_BP, '1')
        } else if (!bigPicture && repo.getSyncState(db, LOGIN_FOR_BP) === '1') {
          deps.loginItem.set(false)
          repo.setSyncState(db, LOGIN_FOR_BP, '0')
        }
      }
      deps.windows.changed()
      deps.onChanged?.()
    },

    async setQuickHotkey(raw) {
      const accel = normalizeHotkey(raw)
      if (!accel || !deps.windows) throw new Error('Atalho inválido')
      const now = readWindows(db).quickHotkey
      if (accel === readOverlayHotkey(db) || accel === readOverlayLayout(db).chatHotkey || deps.windows.setQuickHotkey?.(accel) === false) return { ok: false, hotkey: now }
      saveWindows(db, { quickHotkey: accel })
      deps.onChanged?.()
      return { ok: true, hotkey: accel }
    },
    async quickOpen(gameId, how) {
      deps.windows?.quickOpen?.(requireId(gameId), how === 'jogar' ? 'jogar' : 'pagina')
    },
    async quickClose() {
      deps.windows?.quickClose?.()
    },
    async getShareLink(what) {
      const id = what === 'perfil' ? deps.discord?.view().me?.id : 'appId' in what ? what.appId : repo.steamAppIdOf(db, requireId(what.gameId))
      const link = id ? parseAppLink(appLink({ kind: what === 'perfil' ? 'perfil' : 'jogo', id: String(id) })) : null
      return link && PROFILE_SERVER_URL ? webLink(PROFILE_SERVER_URL, link) : null
    },

    async getInStartMenu(gameId) {
      if (!deps.windows) return null
      const id = requireId(gameId)
      const { startMenu } = readWindows(db)
      return startMenu === 'todos' ? 'todos' : startMenu === 'escolhidos' && readStartGames(db).includes(id) ? 'sim' : 'nao'
    },

    async setInStartMenu(gameId, on) {
      const id = requireId(gameId)
      if (!deps.windows || typeof on !== 'boolean') throw new Error('Valor inválido')
      if (!repo.listGames(db).some((g) => g.id === id)) throw new Error('Jogo não encontrado')
      // com "Nenhum", os escolhidos de antes não voltam por arrasto
      if (on && readWindows(db).startMenu === 'nenhum') for (const old of readStartGames(db)) saveStartGame(db, old, false)
      saveStartGame(db, id, on)
      if (on && readWindows(db).startMenu === 'nenhum') saveWindows(db, { startMenu: 'escolhidos' })
      deps.windows.changed()
      deps.onChanged?.()
    },

    async createDesktopShortcut(gameId) {
      return (await deps.windows?.desktop(requireId(gameId))) ?? false
    },

    async showLogFile() {
      if (!deps.showLogFile) throw new Error('Indisponível')
      deps.showLogFile()
    },

    async testNotification() {
      deps.notifications?.test()
    },

    async setNotificationSoundFile(file): Promise<SetSoundFileResult> {
      if (!deps.soundDir) throw new Error('Sem pasta para sons')
      const current = readNotificationSettings(db)
      if (file === null) {
        clearSoundFile(deps.soundDir)
        repo.setSyncState(db, 'notif_sound_name', '')
        if (current.sound === 'proprio') saveNotificationSettings(db, { ...current, sound: DEFAULT_SOUND })
        deps.onChanged?.()
        return { ok: true }
      }
      const r = saveSoundFile(deps.soundDir, file?.base64)
      if (!r.ok) return r
      repo.setSyncState(db, 'notif_sound_name', cleanSoundName(file?.name))
      saveNotificationSettings(db, { ...current, sound: 'proprio' })
      deps.onChanged?.()
      return r
    },

    async getNotificationSound(choice?: SoundChoice) {
      if (choice !== undefined && !SOUND_CHOICES.includes(choice)) throw new Error('Som inválido')
      const n = readNotificationSettings(db)
      return soundFor(choice ?? n.sound, n.volume, deps.soundDir)
    },

    async setSteamKey(raw): Promise<SetSteamKeyResult> {
      const key = typeof raw === 'string' ? raw.trim() : ''
      if (!isValidSteamKeyFormat(key)) return { ok: false, error: 'formato' }
      if (!deps.cipher.isAvailable()) return { ok: false, error: 'cifra' }
      const hadKey = loadSteamKey(deps.store, deps.cipher) !== null
      const keep = (): boolean => {
        try {
          saveSteamKey(key, deps.store, deps.cipher)
          return true
        } catch {
          return false
        }
      }
      let steamId: string | null = null
      try {
        steamId = await deps.resolveSteamId()
      } catch {
        steamId = null
      }
      if (!steamId) {
        // sem conta da Steam neste PC não dá para confirmar: guarda-a para quando houver
        if (!keep()) return { ok: false, error: 'cifra' }
        repo.setSyncState(db, 'steam_status', 'sem-conta')
        return { ok: false, error: 'sem-conta' }
      }
      try {
        const summary = await deps.createApi(key).playerSummary(steamId)
        if (!keep()) return { ok: false, error: 'cifra' }
        repo.saveProfile(db, { name: summary.name || null, avatarUrl: summary.avatarUrl || null, steamId })
        fireCycle()
        return { ok: true, name: summary.name }
      } catch (e) {
        if (e instanceof SteamKeyError) {
          // a chave nova foi recusada: a que já estava guardada (se havia) continua a valer
          if (!hadKey) repo.setSyncState(db, 'steam_status', 'chave')
          return { ok: false, error: 'chave' }
        }
        if (!keep()) return { ok: false, error: 'cifra' }
        if (e instanceof SteamPrivateProfileError) {
          repo.setSyncState(db, 'steam_status', 'perfil-privado')
          return { ok: false, error: 'perfil-privado' }
        }
        if (e instanceof SteamOfflineError) {
          repo.setSyncState(db, 'steam_status', 'offline')
          return { ok: false, error: 'offline' }
        }
        repo.setSyncState(db, 'steam_status', 'erro')
        return { ok: false, error: 'erro' }
      }
    },

    async loginPad(raw) {
      const p = asLoginPad(raw)
      if (!p) throw new Error('Pedido inválido')
      deps.loginPad?.(p)
    },
    async connectAccount(raw, rawFrame): Promise<ConnectAccountResult> {
      const provider = providers[requireAccount(raw)]
      if (!deps.openLogin || !deps.http) return { ok: false, error: 'erro' }
      if (!deps.cipher.isAvailable()) return { ok: false, error: 'cifra' }
      let code: string | null
      try {
        code = await deps.openLogin(provider, asLoginFrame(rawFrame) ?? undefined)
      } catch (e) {
        console.warn('Janela de login falhou', e)
        return { ok: false, error: 'erro' }
      }
      if (!code) return { ok: false, error: 'cancelado' }
      try {
        const name = await completeLogin(provider, code, {
          db,
          store: deps.store,
          cipher: deps.cipher,
          http: deps.http,
          nowSec: () => Math.floor(deps.now() / 1000),
          log: (m) => console.warn(m)
        })
        deps.onChanged?.()
        fireCycle()
        return { ok: true, name }
      } catch (e) {
        console.warn(`${provider.id}: login falhou`, e instanceof Error ? e.message : String(e))
        return { ok: false, error: e instanceof AccountOfflineError ? 'offline' : 'erro' }
      }
    },

    async connectSteamFamily(): Promise<ConnectSteamFamilyResult> {
      if (!deps.steamFamilyLogin || !deps.http) return { ok: false, error: 'erro' }
      let token: string | null
      try {
        // começa sempre do zero: uma sessão antiga que a Steam já recusou fechava a janela sem ligar nada
        await deps.clearSession?.(STEAM_STORE_PARTITION).catch(() => undefined)
        token = await deps.steamFamilyLogin()
      } catch (e) {
        console.warn('Janela de login da Steam falhou', e instanceof Error ? e.message : String(e))
        return { ok: false, error: e instanceof AccountOfflineError ? 'offline' : 'erro' }
      }
      if (!token) return { ok: false, error: 'cancelado' }
      setFamilyConnected(db)
      // primeira leitura já, com o acesso que acabou de chegar
      await syncSteamFamily({ db, http: deps.http, token: async () => token, log: (m) => console.warn(m) })
      deps.onChanged?.()
      const { status } = familyView(db)
      return status === 'expirada' ? { ok: false, error: 'recusado' } : { ok: true, status }
    },

    async disconnectSteamFamily() {
      disconnectFamily(db)
      await deps.clearSession?.(STEAM_STORE_PARTITION).catch(() => undefined)
      deps.onChanged?.()
    },

    async disconnectAccount(raw) {
      const provider = providers[requireAccount(raw)]
      disconnect(provider, { db, store: deps.store })
      // Rockstar: termina também a sessão do Social Club guardada na app
      if (provider.partition) await deps.clearSession?.(provider.partition).catch(() => undefined)
      deps.onChanged?.()
    },

    async getUpdateState() {
      return deps.updates?.state() ?? null
    },
    async getWhatsNew() {
      if (!deps.appVersion) return null
      return whatsNewSince(repo.getSyncState(db, 'last_seen_version'), deps.appVersion)
    },
    async getReleaseNotes() {
      return deps.appVersion ? whatsNewSince(null, deps.appVersion) : null
    },
    async getLastStore(gameId) {
      return (repo.getSyncState(db, `last_store_${requireId(gameId)}`) as Platform | undefined) ?? null
    },
    async dismissWhatsNew() {
      if (deps.appVersion) repo.setSyncState(db, 'last_seen_version', deps.appVersion)
    },
    async installUpdate() {
      deps.updates?.install()
    },
    async checkForUpdates() {
      return deps.updates ? deps.updates.check() : { status: 'unavailable', reason: 'dev' }
    },
    async setProfileLook(look) {
      const lv = level()
      const earned = earnedTags(db)
      const emblem = look?.emblem ?? null
      const tags = Array.isArray(look?.tags) ? [...new Set(look.tags)] : []
      if (emblem !== null) {
        const e = EMBLEMS.find((x) => x.key === emblem)
        if (!e || e.level > lv) throw new Error('Emblema não disponível')
      }
      if (tags.length > MAX_TAGS) throw new Error(`No máximo ${MAX_TAGS} etiquetas`)
      for (const k of tags) {
        const x = TAGS.find((y) => y.key === k)
        if (x ? x.level > lv : !earned.includes(k)) throw new Error(`Etiqueta não disponível: ${String(k)}`)
      }
      repo.setSyncState(db, 'profile_emblem', emblem ?? '')
      repo.setSyncState(db, 'profile_tags', JSON.stringify(tags))
      deps.onChanged?.()
    },

    async setProfileCustom(c) {
      // o que já lá estava pode ter vindo de outro aparelho, com o código usado lá: não impede de mudar o resto
      const before = parseProfileCustom(repo.getSyncState(db, 'profile_custom'))
      const sets = [...(deps.discord?.openSets() ?? []), ...secretSetsOf(before)]
      const scenes = [...(deps.discord?.openScenes() ?? []), before.cardScene, ...(usesKnight(before.cardFree) ? [KNIGHT_SCENE] : [])]
      const pets = [...openItems(db), ...(before.pet ? [petKey(before.pet)] : [])]
      const next = checkProfileCustom(c, level(), earnedTags(db), sets, scenes, pets)
      repo.setSyncState(db, 'profile_custom', JSON.stringify(next))
      // as imagens que saíram do cartão Novo deixam de ocupar lugar
      const used = cardImagesOf(next.cardFree)
      if (deps.mediaDir) for (const k of cardImagesOf(before.cardFree)) if (!used.includes(k)) saveMedia(deps.mediaDir, k, null)
      deps.onChanged?.()
    },

    async markTagsSeen() {
      markTagsSeen(db)
      deps.onChanged?.()
    },

    async setAppearance(a) {
      if (!a || !MODES.includes(a.mode) || !COLORS.includes(a.colors) || !LOOKS.includes(a.look) || !LAYOUTS.includes(a.layout) ||
        !DARK_TONES.some((t) => t.key === a.darkTone) || !LIGHT_TONES.some((t) => t.key === a.lightTone) ||
        !PLATFORM_LABELS.includes(a.platformLabels ?? 'nome')) throw new Error('Aparência inválida')
      const platformLabels = a.platformLabels ?? 'nome'
      const custom = a.custom === undefined ? undefined : checkAppStyle(a.custom)
      if (custom === null) throw new Error('Aparência inválida')
      const icon = APP_ICONS.find((i) => i.key === custom?.icon)
      // um ícone já escolhido mantém-se, mesmo que o nível tenha descido
      if (icon && icon.level > level() && readAppearance(db).custom?.icon !== icon.key) throw new Error('Ícone não disponível')
      // com um tema completo as opções do Windows estão em pausa; sem ele, escolher à mão o modo ou a cor desliga-as
      const shown = readAppearance(db)
      const windows = readWindows(db)
      const following = styleOf(shown).palette === 'sempre' && styleOf({ ...a, custom: custom ?? shown.custom }).palette === 'sempre'
      if (following && shown.windowsAccent && (a.colors !== shown.colors || (custom ?? styleOf(shown)).accent !== styleOf(shown).accent)) saveWindows(db, { accent: false })
      const keepMode = following && windows.theme && a.mode === shown.mode
      if (following && windows.theme && !keepMode) saveWindows(db, { theme: false })
      if (!keepMode) repo.setSyncState(db, 'appearance_mode', a.mode)
      repo.setSyncState(db, 'appearance_colors', a.colors)
      repo.setSyncState(db, 'appearance_look', a.look)
      repo.setSyncState(db, 'appearance_layout', a.layout)
      repo.setSyncState(db, 'appearance_dark_tone', a.darkTone)
      repo.setSyncState(db, 'appearance_light_tone', a.lightTone)
      repo.setSyncState(db, 'appearance_platform_labels', platformLabels)
      if (custom) repo.setSyncState(db, 'appearance_custom', JSON.stringify(custom))
      deps.applyAppearance(readAppearance(db))
      deps.onChanged?.()
    },

    async getMyThemes() {
      return readMyThemes(db)
    },

    async setMyThemes(themes) {
      const clean = parseMyThemes(themes, readAppearance(db))
      if (!Array.isArray(themes) || clean.length !== themes.length) throw new Error('Tema inválido')
      repo.setSyncState(db, MY_THEMES_KEY, clean.length > 0 ? JSON.stringify(clean) : '')
      deps.onChanged?.()
    },

    async getOwnPhoto() {
      return deps.photoDir ? loadOwnPhoto(deps.photoDir) : null
    },

    async setOwnPhoto(file) {
      if (!deps.photoDir) throw new Error('Sem pasta para imagens')
      try {
        saveOwnPhoto(deps.photoDir, file === null ? null : file?.base64)
      } catch (e) {
        if (e instanceof MediaError) throw new Error(e.message)
        throw e
      }
    },

    async setTitleEffect(effect) {
      const e = TITLE_EFFECTS.find((x) => x.key === effect)
      if (!e || !isOpen(e, level(), earnedTags(db))) throw new Error('Efeito não disponível')
      repo.setSyncState(db, 'title_effect', e.key)
      deps.onChanged?.()
    },

    async setBannerPreset(key) {
      if (!BANNER_PRESETS.some((b) => b.key === key)) throw new Error('Banner inválido')
      repo.setSyncState(db, 'profile_banner', key)
      deps.onChanged?.()
    },

    async setProfileMedia(kind: MediaKind, file) {
      if (!deps.mediaDir) throw new Error('Sem pasta para imagens')
      try {
        saveMedia(deps.mediaDir, kind, file === null ? null : file?.base64)
      } catch (e) {
        if (e instanceof MediaError) throw new Error(e.message)
        throw e
      }
      if (kind === 'banner') {
        if (file !== null) repo.setSyncState(db, 'profile_banner', 'file')
        else if (repo.getSyncState(db, 'profile_banner') === 'file') repo.setSyncState(db, 'profile_banner', BANNER_PRESETS[0].key)
      }
      if (kind === 'fundo') {
        // carregar uma imagem passa o fundo para ela; apagá-la volta à arte do jogo
        const custom = profileCustomOf(db)
        const background = file !== null ? 'imagem' : custom.background === 'imagem' ? 'jogo' : custom.background
        repo.setSyncState(db, 'profile_custom', JSON.stringify({ ...custom, background }))
      }
      if (kind === 'placa') {
        const custom = profileCustomOf(db)
        const plate = file !== null ? 'minha' : custom.plate === 'minha' ? 'nenhuma' : custom.plate
        repo.setSyncState(db, 'profile_custom', JSON.stringify({ ...custom, plate }))
      }
      deps.onChanged?.()
    },

    async setFeaturedBadges(ids) {
      if (!Array.isArray(ids) || ids.some((i) => typeof i !== 'string')) throw new Error('Distintivos inválidos')
      const unique = [...new Set(ids)]
      if (unique.length > 3) throw new Error('No máximo 3 distintivos em destaque')
      const badges = currentBadges(db)
      for (const id of unique) {
        const b = badges.find((x) => x.id === id)
        if (!b || b.tier < 1) throw new Error(`Distintivo não disponível: ${id}`)
      }
      repo.saveProfile(db, { featuredBadges: JSON.stringify(unique) })
      deps.onChanged?.()
    },

    async setTitle(t, custom = false) {
      if (t !== null && typeof t !== 'string') throw new Error('Título inválido')
      if (t !== null && custom) {
        t = t.replace(/[\u0000-\u001f\u007f]/g, '').trim()
        if (t.length === 0 || t.length > MAX_CUSTOM_TITLE) throw new Error(`O título tem de ter entre 1 e ${MAX_CUSTOM_TITLE} caracteres`)
      } else if (t !== null && !titlesNow().includes(t)) throw new Error('Título não disponível')
      repo.saveProfile(db, { title: t })
      repo.setSyncState(db, 'title_chosen', '1')
      repo.setSyncState(db, 'title_custom', t !== null && custom ? '1' : '')
      deps.onChanged?.()
    }
  }
}

/** Liga os handlers aos canais 'ourox:<método>'. `ipc` é o ipcMain do Electron. */
export function registerIpc(
  handlers: Handlers,
  ipc: { handle(channel: string, fn: (e: unknown, ...args: unknown[]) => unknown): void }
): void {
  for (const m of INVOKE_METHODS) {
    const fn = handlers[m as InvokeMethod] as (...a: unknown[]) => unknown
    ipc.handle(channelOf(m), (_e, ...args: unknown[]) => fn(...args))
  }
}
