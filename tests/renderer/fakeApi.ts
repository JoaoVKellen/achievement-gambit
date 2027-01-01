import type { PadCombo } from '../../src/shared/padCombo'
import { vi } from 'vitest'
import { PIECES } from '../../src/shared/pet/outfits'
import { PET_IDS } from '../../src/shared/pet/settings'
import { defaultOverlayLayout, type OverlayLayout } from '../../src/shared/overlayLayout'
import { DEFAULT_PROFILE_CUSTOM } from '../../src/shared/profileCustom'
import type {
  AchievementView, BacklogView, ChallengesView, DevicesView, DiscordView, DiscoverView, OuroxApi, GameCard, GameView, HomeView, MobileView, MusicLibrary, MusicSearch, MusicTrack, MusicTracks, PlayResult, ProfilePageView, ProfileView, SavesView, SettingsView
} from '../../src/shared/api'

export const profile: ProfileView = {
  name: 'João', avatarUrl: null, title: 'Completista', level: 12, xpTotal: 6000, xpIntoLevel: 840, xpForNext: 1200,
  featuredBadges: [], badges: [], availableTitles: ['Completista'], emblem: 'coroa', tags: ['ouro-coroa'], earnedTags: [], tagProgress: {}, newTags: [],
  pets: PET_IDS.map((pet) => ({ pet, open: true, goals: [] })),
  pieces: PIECES.map((piece) => ({ piece, open: true, goals: [] })),
  titleCustom: false, titleEffect: 'liso', banner: { kind: 'preset', key: 'montanhas' }, customAvatarUrl: null,
  steamName: 'João', custom: DEFAULT_PROFILE_CUSTOM, backgroundUrl: null, plateUrl: null, hasStrip: false, cardImages: {},
  stats: { games: 3, hoursPlayed: 120, achievements: 10, legendary: 1 }
}

export function ach(p: Partial<AchievementView> & { id: number; name: string }): AchievementView {
  return {
    gameId: 1, gameName: 'Jogo', origin: 'platform', platform: 'steam', description: null, iconUrl: null,
    rarityPct: 12, rarityTier: 'rara', xp: 50, unlockedAt: null, progress: null, pending: false, saveState: null, ...p
  }
}

export const savesView: SavesView = {
  status: 'ok', on: true, folders: ['C:\\Users\\j\\Saved Games\\Dark Souls'], chosen: false, cloud: true, problem: null,
  copies: [
    { id: 'c2', at: 1_766_000_000, kind: 'sessao', files: 3, bytes: 2_400_000 },
    { id: 'c1', at: 1_765_900_000, kind: 'antes', files: 3, bytes: 2_300_000 }
  ]
}

export const discover: DiscoverView = {
  featured: null,
  wishlist: [],
  wishlistStatus: 'ok',
  wishlistSyncedAt: null,
  promos: [],
  promosAt: null,
  refreshing: false
}

export const discordView: DiscordView = {
  status: 'ligado',
  detail: null,
  me: { id: '111111111111', name: 'João', avatarUrl: null },
  friends: [
    { id: '222222222222', name: 'Diogo', avatarUrl: null, status: 'online', playing: { name: 'Peggle', since: 1_766_000_000_000 }, hasOurox: true },
    { id: '333333333333', name: 'Rita', avatarUrl: null, status: 'idle', playing: null, hasOurox: false },
    { id: '444444444444', name: 'Tiago', avatarUrl: null, status: 'offline', playing: null, hasOurox: true }
  ],
  settings: { presence: true, shareProfile: true, notifyMessages: true, reactions: true }
}

export const backlog: BacklogView = { items: [], hidden: [], totals: { games: 0, left: 0, hoursLeft: 0, xpLeft: 0 } }

export const challenges: ChallengesView = { week: [], month: null, weekEndsAt: 1798412399, monthEndsAt: 1798757999, swapUsed: false }

export const game: GameView = {
  id: 1, name: 'Dark Souls', steamAppId: 570, coverUrl: null, platforms: ['steam'], preferredPlatform: 'steam', chosenPlatform: null, installedPlatforms: ['steam'], installed: true,
  hoursPlayed: 46, lastPlayedAt: null, achievementsUnlocked: 1, achievementsTotal: 2, hoursSource: 'steam', accountLost: false, subscription: false, family: false,
  native: null,
  official: [
    ach({ id: 1, name: 'Fim da saga', unlockedAt: 1_766_000_000 }),
    ach({ id: 2, name: 'Lenda nórdica', rarityPct: 0.8, rarityTier: 'lendaria', xp: 200 })
  ],
  app: [ach({ id: 3, name: 'Primeira sessão', origin: 'app', platform: null, unlockedAt: 1_766_000_000, rarityPct: null, rarityTier: 'sem-dados', xp: 25 })]
}

export function card(p: Partial<GameCard> & { id: number; name: string }): GameCard {
  return {
    steamAppId: null, coverUrl: null, platforms: ['steam'], preferredPlatform: 'steam', chosenPlatform: null, installedPlatforms: [], installed: false,
    hoursPlayed: 10, lastPlayedAt: null, achievementsUnlocked: 5, achievementsTotal: 10, hoursSource: 'steam', accountLost: false, subscription: false, family: false, ...p
  }
}

export const profilePage: ProfilePageView = {
  bio: 'Caçador de platinas.',
  status: 'auto',
  playing: null,
  favorite: card({ id: 1, name: 'Dark Souls', steamAppId: 570, hoursPlayed: 46, achievementsUnlocked: 30, achievementsTotal: 41 }),
  favoriteChosen: false,
  numbers: { games: 3, stores: 2, hours: 120, hoursThisMonth: 6.5, achievements: 10, achievementsThisMonth: 2, completionPct: 41, complete: 1 },
  rarest: ach({ id: 9, name: 'Sem um arranhão', gameName: 'Dark Souls', rarityPct: 0.4, rarityTier: 'lendaria', unlockedAt: 1_766_000_000 }),
  showcase: [
    { kind: 'game', game: card({ id: 1, name: 'Dark Souls', steamAppId: 570, hoursPlayed: 46 }) },
    { kind: 'achievement', achievement: ach({ id: 1, name: 'Fim da saga', gameName: 'Dark Souls', rarityPct: 3.2, unlockedAt: 1_766_000_000 }) }
  ],
  showcaseChosen: false,
  activity: { today: '2026-12-20', days: [{ day: '2026-12-18', seconds: 7200, unlocks: 2 }, { day: '2026-12-20', seconds: 1800, unlocks: 0 }] },
  stores: [{ platform: 'steam', hours: 100, achievements: 8 }, { platform: 'epic', hours: 20, achievements: 2 }],
  recent: [
    { kind: 'unlock', at: 1_766_000_000, achievement: ach({ id: 9, name: 'Sem um arranhão', gameName: 'Dark Souls', unlockedAt: 1_766_000_000 }) },
    { kind: 'session', at: 1_765_990_000, gameId: 1, gameName: 'Dark Souls', seconds: 8040 }
  ],
  completed: [{ game: card({ id: 2, name: 'Hades', achievementsUnlocked: 49, achievementsTotal: 49 }), at: 1_765_000_000 }],
  nearComplete: [
    { game: card({ id: 4, name: 'Celeste', achievementsUnlocked: 30, achievementsTotal: 32 }), left: 2 },
    { game: card({ id: 1, name: 'Dark Souls', steamAppId: 570, hoursPlayed: 46, achievementsUnlocked: 30, achievementsTotal: 41 }), left: 11 }
  ],
  genres: [{ key: 'rpg', pct: 60 }, { key: 'acao', pct: 40 }],
  timeline: [{ kind: 'first', at: 1_466_000_000, gameName: 'Portal 2', n: 1 }, { kind: 'complete', at: 1_560_000_000, gameName: 'Hades', n: 1 }]
}

export const settings: SettingsView = {
  appearance: { mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' }, steamStatus: 'ok', steamFrom: null, steamErrors: [], hasKey: true, steamName: 'joao',
  accounts: [{ id: 'gog', status: 'desligado', userName: null, gameCount: null }], autoDetected: [], appVersion: '0.4.0',
  notifications: { enabled: true, position: 'inferior-direito', sound: 'bolha', volume: 70, customSound: null },
  gameFolders: { auto: ['D:\\Games'], custom: [] },
  overlayHotkey: 'CommandOrControl+Shift+G',
  overlayLayout: defaultOverlayLayout(),
  music: { source: 'windows', spotifyConnected: false, spotifyClientId: null, redirectUri: 'http://127.0.0.1:43821/callback', spotifyNeedsReconnect: false },
  priceKeys: { ggdeals: false },
  imageKey: false,
  steamFamily: { status: 'desligado', name: null, gameCount: null, members: null },
  bigPicture: { onController: 'perguntar', switchConfirm: 'direita', theme: 'ourox', tint: null, color: 0, sounds: true, bigText: false },
  closeToTray: true,
  askNote: true,
  openAtLogin: false
}

export const devices: DevicesView = { available: true, linked: false, sameLook: true, devices: [], full: false, pairing: null, preview: null, syncedAt: null, problem: null }
const mobile: MobileView = { available: true, devices: [], full: false, pairing: null, problem: null }

export function installFakeApi(over: Partial<OuroxApi> = {}): OuroxApi {
  const home: HomeView = { recentGames: [], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }
  const api: OuroxApi = {
    getHome: vi.fn(async () => home),
    getSaves: vi.fn(async () => savesView),
    copySave: vi.fn(async () => 'ok' as const),
    restoreSave: vi.fn(async () => ({ ok: true as const, same: false, undo: 'antes-1' })),
    setSaveFolder: vi.fn(async () => ({ ok: true as const })),
    getSaveSettings: vi.fn(async () => ({ on: true, maxGb: 5, choices: [1, 5, 10, 25, 50], folder: 'C:\\copias', missing: false, used: 120_000_000 })),
    setSaveSettings: vi.fn(async () => undefined),
    moveSaveCopies: vi.fn(async () => true),
    getDevices: vi.fn(async () => devices),
    setDeviceSameLook: vi.fn(async () => devices),
    syncDevices: vi.fn(async () => devices),
    startDevicePairing: vi.fn(async () => devices),
    cancelDevicePairing: vi.fn(async () => devices),
    enterDeviceCode: vi.fn(async () => devices),
    confirmDeviceLink: vi.fn(async () => devices),
    cancelDeviceLink: vi.fn(async () => devices),
    unlinkThisDevice: vi.fn(async () => devices),
    removeDevice: vi.fn(async () => devices),
    getMobile: vi.fn(async () => mobile),
    refreshMobile: vi.fn(async () => mobile),
    startMobilePairing: vi.fn(async () => mobile),
    cancelMobilePairing: vi.fn(async () => mobile),
    unlinkMobile: vi.fn(async () => mobile),
    getNews: vi.fn(async () => []),
    getDiscover: vi.fn(async () => discover),
    refreshDiscover: vi.fn(async () => undefined),
    addToWishlist: vi.fn(async () => undefined),
    removeFromWishlist: vi.fn(async () => undefined),
    setWishlistTarget: vi.fn(async () => undefined),
    setWishlistAlert: vi.fn(async () => undefined),
    searchStore: vi.fn(async () => []),
    getGiveaways: vi.fn(async () => ({ items: [], problem: false })),
    openGiveaway: vi.fn(async () => undefined),
    searchCatalog: vi.fn(async () => []),
    getExplore: vi.fn(async () => ({ items: [], total: 0, hasMore: false, problems: [], note: null })),
    openDiscoverLink: vi.fn(async () => undefined),
    getBacklog: vi.fn(async () => backlog),
    setBacklogHidden: vi.fn(async () => undefined),
    getChallenges: vi.fn(async () => challenges),
    swapChallenge: vi.fn(async () => challenges),
    getProfilePage: vi.fn(async () => profilePage),
    getProfileBlocks: vi.fn(async () => ({})),
    setProfileBio: vi.fn(async () => undefined),
    setProfileStatus: vi.fn(async () => undefined),
    setFavoriteGame: vi.fn(async () => undefined),
    setShowcase: vi.fn(async () => undefined),
    getOverlay: vi.fn(async () => ({ game: { id: 1, name: 'Dark Souls', steamAppId: 570, coverUrl: null }, running: true, sessionStartedAt: Math.floor(Date.now() / 1000) - 6150, sessionUnlocks: 2, sessionXp: 150, tracker: { followed: [], suggestions: [{ why: 'comum' as const, item: { id: 9, name: 'Lenda nórdica', description: 'Vence o boss final', iconUrl: null, rarityPct: 4.2, progress: null, hidden: false, followed: false } }], staleAt: null }, achievements: { total: 40, unlocked: 12 }, hotkey: 'Ctrl+Shift+G' })),
    getTrackerList: vi.fn(async () => []),
    setFollowed: vi.fn(async () => ({ ok: true as const })),
    getMedia: vi.fn(async () => ({ source: 'windows' as const, app: 'Spotify', title: 'Midnight Drive', artist: 'Neon Coast', album: 'Night', playing: true, position: 92, duration: 216, updatedAt: Date.now(), cover: null })),
    mediaControl: vi.fn(async () => undefined),
    openMusicApp: vi.fn(async () => undefined),
    closeOverlay: vi.fn(async () => undefined),
    readScene: vi.fn(async () => null),
    setOverlayHotkey: vi.fn(async (accel: string) => ({ ok: true, hotkey: accel })),
    getOverlayLayout: vi.fn(async () => defaultOverlayLayout()),
    setOverlayLayout: vi.fn(async (l: OverlayLayout) => l),
    setPadCombo: vi.fn(async (c: PadCombo) => c),
    setChatHotkey: vi.fn(async (accel: string) => ({ ok: true, hotkey: accel })),
    arrangeOverlay: vi.fn(async () => undefined),
    endPinnedChat: vi.fn(async () => undefined),
    setPinnedInteractive: vi.fn(async () => undefined),
    markChatSeen: vi.fn(async () => undefined),
    startPinnedChat: vi.fn(async () => undefined),
    setMusicSource: vi.fn(async () => undefined),
    getMusicLibrary: vi.fn(async (): Promise<MusicLibrary> => ({ state: 'windows' })),
    getPlaylistTracks: vi.fn(async (): Promise<MusicTracks> => ({ state: 'ok', tracks: [] })),
    playMusic: vi.fn(async (): Promise<PlayResult> => 'ok'),
    playProfileSong: vi.fn(async () => 'opened' as const),
    readAvatar: vi.fn(async () => null),
    searchMusic: vi.fn(async (): Promise<MusicSearch> => ({ state: 'ok', tracks: [], playlists: [] })),
    connectSpotify: vi.fn(async () => ({ ok: true })),
    disconnectSpotify: vi.fn(async () => undefined),
    getArtPalette: vi.fn(async () => null),
    openNews: vi.fn(async () => undefined),
    getLibrary: vi.fn(async () => []),
    getGame: vi.fn(async () => game),
    getGameDetails: vi.fn(async () => null),
    getGamePrices: vi.fn(async () => null),
    openPriceOffer: vi.fn(async () => undefined),
    getStoreGame: vi.fn(async (ref: { appId: number; title: string }) => ({ appId: ref.appId, name: ref.title, details: null, libraryGameId: null, wishlistId: null })),
    getStorePrices: vi.fn(async () => null),
    openStoreOffer: vi.fn(async () => undefined),
    getStoreAchievements: vi.fn(async () => ({ status: 'ok' as const, total: 0, list: [] })),
    addStoreGame: vi.fn(async () => ({ ok: true as const, gameId: 1 })),
    getEmulation: vi.fn(async () => ({ emulators: [], folders: [], choices: {}, games: {}, retro: { status: 'desligado' as const, user: null, games: null, withFile: null, lastSync: null } })),
    connectRetro: vi.fn(async (user: string) => ({ ok: true as const, user })),
    disconnectRetro: vi.fn(async () => undefined),
    chooseRomFile: vi.fn(async () => ({ ok: false as const, error: 'cancelado' as const })),
    addEmulator: vi.fn(async () => ({ ok: false as const, error: 'cancelado' as const })),
    removeEmulator: vi.fn(async () => undefined),
    addRomFolder: vi.fn(async () => ({ ok: false as const, error: 'cancelado' as const })),
    removeRomFolder: vi.fn(async () => undefined),
    setSystemEmulator: vi.fn(async () => undefined),
    playEmulated: vi.fn(async () => ({ ok: true })),
    setPriceKey: vi.fn(async () => ({ ok: true as const, checked: true })),
    clearPriceKey: vi.fn(async () => undefined),
    setImageKey: vi.fn(async () => ({ ok: true as const, checked: true })),
    clearImageKey: vi.fn(async () => undefined),
    connectSteamFamily: vi.fn(async () => ({ ok: true as const, status: 'ligado' as const })),
    disconnectSteamFamily: vi.fn(async () => undefined),
    getProfile: vi.fn(async () => profile),
    getTimeline: vi.fn(async () => []),
    getAllAchievements: vi.fn(async () => []),
    play: vi.fn(async () => ({ ok: true })),
    install: vi.fn(async () => ({ ok: true })),
    chooseGameExe: vi.fn(async () => ({ ok: true as const, exePath: 'D:\\Jogos\\Jogo\\jogo.exe' })),
    addNativeGame: vi.fn(async () => ({ ok: true as const, gameId: 1 })),
    setGameLaunchArgs: vi.fn(async () => undefined),
    renameGame: vi.fn(async () => ({ ok: true as const })),
    setGameCover: vi.fn(async () => ({ ok: true as const })),
    removeNativeGame: vi.fn(async () => undefined),
    openGameFolder: vi.fn(async () => undefined),
    getDiscord: vi.fn(async () => discordView),
    discordConnect: vi.fn(async () => discordView),
    discordDisconnect: vi.fn(async () => ({ ...discordView, status: 'desligado' as const, me: null, friends: [] })),
    getDiscordChat: vi.fn(async () => []),
    sendDiscordMessage: vi.fn(async () => ({ ok: true as const })),
    getFriendProfile: vi.fn(async () => null),
    getFriendPage: vi.fn(async () => null),
    getFriendPlate: vi.fn(async () => null),
    getCardImage: vi.fn(async () => null),
    getCardFigure: vi.fn(async () => null),
    getCardChoices: vi.fn(async () => ({ platinums: [], games: [], favorite: null })),
    refreshFriends: vi.fn(async () => undefined),
    setDiscordSettings: vi.fn(async (p) => ({ ...discordView.settings, ...p })),
    setChosenPlatform: vi.fn(async () => undefined),
    getActivities: vi.fn(async () => []),
    getSessionRecap: vi.fn(async () => null),
    dismissSessionRecap: vi.fn(async () => undefined),
    getGameNotes: vi.fn(async () => ({})),
    setGameNote: vi.fn(async () => undefined),
    setAskNote: vi.fn(async () => undefined),
    openGameInApp: vi.fn(async () => undefined),
    dismissActivity: vi.fn(async () => undefined),
    refresh: vi.fn(async () => undefined),
    getSettings: vi.fn(async () => settings),
    getOwnPhoto: vi.fn(async () => null),
    setOwnPhoto: vi.fn(async () => undefined),
    setBigPicture: vi.fn(async () => undefined),
    returnToGame: vi.fn(async () => true),
    openSteamKeyboard: vi.fn(async () => undefined),
    setBigPictureSettings: vi.fn(async (p) => ({ ...settings.bigPicture, ...p })),
    setSteamKey: vi.fn(async () => ({ ok: true })),
    setAppearance: vi.fn(async () => undefined),
    getMyThemes: vi.fn(async () => []),
    setMyThemes: vi.fn(async () => undefined),
    setTitleEffect: vi.fn(async () => undefined),
    setBannerPreset: vi.fn(async () => undefined),
    setProfileMedia: vi.fn(async () => undefined),
    setFeaturedBadges: vi.fn(async () => undefined),
    setTitle: vi.fn(async () => undefined),
    connectAccount: vi.fn(async () => ({ ok: true, name: 'joao_gog' })),
    disconnectAccount: vi.fn(async () => undefined),
    setProfileLook: vi.fn(async () => undefined),
    setProfileCustom: vi.fn(async () => undefined),
    getSecretSet: vi.fn(async () => null),
    listSecretSets: vi.fn(async () => []),
    listCardScenes: vi.fn(async () => []),
    getCardScene: vi.fn(async () => null),
    listOwnThemes: vi.fn(async () => []),
    getOwnTheme: vi.fn(async () => null),
    capturePart: vi.fn(async () => null),
    useCode: vi.fn(async () => ({ ok: false as const, error: 'invalido' as const })),
    sendReaction: vi.fn(async () => 'ok' as const),
    getPulse: vi.fn(async () => ({ gameOpen: false, reactions: [] })),
    getOwnerPanel: vi.fn(async () => null),
    createCode: vi.fn(async () => 'ABCD-EFGH-JKLM'),
    cancelCode: vi.fn(async () => undefined),
    uploadSecretSet: vi.fn(async () => undefined),
    markTagsSeen: vi.fn(async () => undefined),
    getUpdateState: vi.fn(async () => null),
    getWhatsNew: vi.fn(async () => null),
    getReleaseNotes: vi.fn(async () => null),
    getLastStore: vi.fn(async () => null),
    loginPad: vi.fn(async () => undefined),
    dismissWhatsNew: vi.fn(async () => undefined),
    installUpdate: vi.fn(async () => undefined),
    checkForUpdates: vi.fn(async () => ({ status: 'latest' as const })),
    setNotifications: vi.fn(async () => undefined),
    setCloseToTray: vi.fn(async () => undefined),
    setOpenAtLogin: vi.fn(async () => undefined),
    setWindows: vi.fn(async () => undefined),
    getInStartMenu: vi.fn(async () => null),
    setInStartMenu: vi.fn(async () => undefined),
    createDesktopShortcut: vi.fn(async () => true),
    setQuickHotkey: vi.fn(async (hotkey: string) => ({ ok: true, hotkey })),
    setPet: vi.fn(async () => undefined),
    getPetApps: vi.fn(async () => []),
    petPointer: vi.fn(async () => undefined),
    petOver: vi.fn(async () => undefined),
    refreshItems: vi.fn(async () => undefined),
    onPetEvent: vi.fn(() => () => undefined),
    quickOpen: vi.fn(async () => undefined),
    quickClose: vi.fn(async () => undefined),
    getShareLink: vi.fn(async () => null),
    showLogFile: vi.fn(async () => undefined),
    addGameFolder: vi.fn(async () => 'E:\\Coisas\\Jogos'),
    removeGameFolder: vi.fn(async () => undefined),
    testNotification: vi.fn(async () => undefined),
    setNotificationSoundFile: vi.fn(async () => ({ ok: true as const })),
    getNotificationSound: vi.fn(async () => ({ url: 'data:audio/wav;base64,UklGRg==', volume: 0.7 })),
    onDataChanged: vi.fn(() => () => undefined),
    onOverlayEvent: vi.fn(() => () => undefined),
    ...over
  }
  ;(window as unknown as { ourox: OuroxApi }).ourox = api
  return api
}

export function mockSystemDark(dark: boolean): void {
  window.matchMedia = ((q: string) => ({
    matches: dark && q.includes('dark'), media: q, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false
  })) as unknown as typeof window.matchMedia
}
