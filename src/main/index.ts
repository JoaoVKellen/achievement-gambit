import { createHash } from 'node:crypto'
import { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, powerMonitor, protocol, safeStorage, shell, systemPreferences, Tray, type MenuItemConstructorOptions } from 'electron'
import { readFile } from 'fs/promises'
import { COVER_SCHEME, readCustomCover } from './library/customCovers'
import { isDiscordFault } from './discord/koffiTypes'
import { darkTone, lightTone } from '../shared/tones'
import { homedir, hostname } from 'os'
import { join } from 'path'
import { pathToFileURL } from 'url'
import { openDatabase, type Db } from './db/database'
import * as repo from './db/repo'
import { runSyncCycle, syncAfterClose, type RetroAccess, type SavesConfig, type SteamAccess } from './cycle'
import { isAllowedExternal, isOwnPage } from './externalLinks'
import { createCoalescingRunner, needsWindow, shouldQuitOnAllClosed } from './lifecycle'
import { createMediaBridge } from './overlay/media'
import { createSpotify } from './music/spotify'
import { overlayView } from './overlay/data'
import { createOverlay, overlayHotkey, releaseOverlay } from './overlay/window'
import { createLightWindow } from './overlay/lightWindow'
import { createSceneReader } from './overlay/scene'
import { chatHotkey, createPinned } from './overlay/pinned'
import { FRONT_CHECK_MS, createGameFront, loadForegroundPid } from './overlay/foreground'
import { OVERLAY_LAYOUT_KEY, pinnedWanted } from '../shared/overlayLayout'
import { createHandlers, readAppearance, readCloseToTray, readOverlayHotkey, readOverlayLayout, readPadCombo, readFolders, registerIpc, upgradeSavedLook, NATIVE_IGNORED_KEY, type IpcDeps } from './ipc'
import { findAksGame } from './store/allkeyshop'
import { readShortcuts } from './platform/shortcuts'
import { createNativeDetector } from './platform/native'
import { detectXbox } from './platform/xbox'
import { electronOpener } from './launch/launcher'
import { SessionWatcher, psListProcesses, closeProcessShell } from './launch/sessions'
import { RecapHolder, sessionRecap } from './launch/recap'
import { createLiveSync } from './launch/live'
import { ExeIndex } from './launch/exeIndex'
import { detectEa } from './platform/ea'
import { detectEpic } from './platform/epic'
import { detectGog } from './platform/gog'
import { nodeFileSystem } from './platform/nodeFileSystem'
import { playerFile, type ProgressStep } from './steam/progress'
import { detectSteam, readSteamManifest, steamLibraries, steamPath } from './platform/steam'
import { ActivityTracker } from './activities'
import { readNotificationSettings, takeNewUnlocks, testToast, toastsFor } from './notify/feed'
import { activePalette, bootQuery, iconFile, litAppearance, styleOf, themeCode, toastLook } from '../shared/appStyle'
import { createToaster, toastStyleFor } from './notify/toaster'
import { mergeDuplicateGames } from './library/duplicates'
import { refreshLibrary } from './library/refresh'
import { detectUbisoft } from './platform/ubisoft'
import { detectBattleNet } from './platform/battlenet'
import { detectRockstar } from './platform/rockstar'
import { winRegistry as windowsRegistry } from './platform/winRegistry'
import { createEmulationDetector } from './emulation/detector'
import { createSpotifyOpener } from './music/spotifyApp'
import { electronCipher, fileSecretStore, forgetItadKey, loadImageKey, loadPriceKey, loadRetroCredentials, loadSteamKey, type SecretStore } from './secrets'
import { discoverDue, refreshDiscover } from './discover/discover'
import { takeNewlyCompleted } from './challenges'
import { takeNewTags } from './xp/tags'
import { earnedTag } from '../shared/profileTags'
import { detectSteamId } from './steam/account'
import { createSteamApi } from './steam/api'
import { createDataNotice } from './dataNotice'
import { checkNow, installUpdate, startUpdates, updateState } from './updates'
import { PROVIDERS } from './accounts'
import { loginPad } from './accounts/loginView'
import { openLoginWindow } from './accounts/loginWindow'
import { steamFamilyLogin } from './steam/family'
import { steamStoreToken } from './steam/storeSession'
import { setRockstarFetch } from './accounts/rockstar'
import { createRockstarPage } from './accounts/rockstarPage'
import { createPet, type Pet } from './pet/pet'
import { readPet, savePet } from './pet/settings'
import { isPetOpen, isWearOpen, takeNewItems } from './pet/unlocks'
import { isPiece, itemName } from '../shared/pet/unlocks'
import type { PetSettings } from '../shared/pet/settings'
import { DATA_CHANGED_CHANNEL, INVOKE_METHODS, OVERLAY_EVENT_CHANNEL, type Appearance, type DataTopic, type MediaKind, type PageMediaKind, type ToastPayload, type OverlayEvent } from '../shared/api'
import { DiscordService } from './discord/service'
import { createExtrasServer } from './discord/extrasServer'
import { createSceneFiles } from './sceneFiles'
import { createNativeSocial, sdkLibraryPath } from './discord/nativeSocial'
import { unavailableSocial } from './discord/social'
import { createProfileServer, imageVersion, type ProfileFetch } from './discord/profileServer'
import { buildFriendPage, buildProfilePayload, profileLookKey } from './discord/profilePayload'
import { loadMedia, mediaStamp, readMedia } from './profileMedia'
import { loadCredentials } from './accounts/credentials'
import { accountView } from './accounts/sync'
import { ACCOUNT_IDS } from '../shared/api'
import { FRIEND_PAGE_LIMITS } from '../shared/friendPage'
import { MobileService } from './mobile/service'
import { mediaFiles } from './devices/media'
import { DeviceService } from './devices/service'
import { createDeviceClient, withTimeout } from './devices/client'
import { FRESH_UNLOCK_S } from './devices/merge'
import { backupDb } from './db/backup'
import { SaveCopies } from './copies/service'
import { SaveIndex } from './copies/places'
import { createMobileClient } from './mobile/client'
import { buildSnapshot } from './mobile/snapshot'
import { ambientFromPixels, isArtUrl, type AmbientPalette } from '../shared/ambient'
import { DISCORD_APP_ID, PROFILE_SERVER_URL, sdkFile } from './discord/config'
import { cards } from './views'
import { installLogFile } from './logFile'
import { dropOldDownloads, openDataDir } from './dataDir'
import { moveLoginItem } from './startup'
import { createWindowsDesktop, type WindowsDesktop } from './windows/desktop'
import { gameFromArgs } from './windows/games'
import { createQuickWindow, quickHotkey } from './windows/quickWindow'
import { APP_SCHEME, linkFromArgs, type AppLink } from '../shared/links'
import { readSystemLook, readWindows, setSystemLook } from './windows/settings'
import { isGameMode, isLinux } from './deck/env'
import { createLinuxOpener } from './deck/opener'
import { createDeckOverlay, spawnOverlay, type DeckOverlay } from './deck/overlayHost'
import { OVERLAY_FLAG, ROOT_DISPLAY } from './deck/overlayMessages'
import { runOverlayProcess } from './deck/overlayProcess'
import { createDeckFocus, ownAppId, type DeckFocus } from './deck/focus'
import { watchPadCombo } from './deck/pad'
import { openRootProps, xid } from './deck/x11'
import { listLinuxProcesses } from './deck/processes'
import { createLinuxRegistry } from './deck/steamRoot'
import { createHeroicEpic, createHeroicGog, hasHeroic, hasHeroicFlatpak, heroicRoots, linuxStoreTarget } from './deck/heroic'
import { ensureShortcut } from './deck/shortcut'

// Steam Deck: em Linux há a Steam e, pelo Heroic, a Epic e a GOG; no Modo de Jogo a app abre no Big Picture e o overlay vive
// noutro processo (ver deck/overlayMessages.ts)
const LINUX = isLinux()
const GAME_MODE = isGameMode()
const winRegistry = LINUX ? createLinuxRegistry(nodeFileSystem, homedir()) : windowsRegistry
const opener = LINUX ? createLinuxOpener(electronOpener, () => hasHeroicFlatpak(nodeFileSystem, homedir())) : electronOpener
if (LINUX) {
  // sem um porta-chaves no Modo de Jogo, a cifra tem de ser a mesma nos dois modos (o X11 pede-o scripts/linux-x11.cjs)
  app.commandLine.appendSwitch('password-store', 'basic')
}

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000
/** Descobrir: vê de 30 em 30 min se já passaram as 6 h de validade (lista, promoções, preços e alertas) */
const DISCOVER_CHECK_MS = 30 * 60 * 1000
const WATCH_INTERVAL_MS = 5000
/** ao acordar, o Wi-Fi demora uns segundos a voltar */
const WAKE_NETWORK_MS = 10_000
const ACTIVITY_INTERVAL_MS = 1500
/** Durante o jogo, as conquistas dele (Steam, contas das lojas e regras de save) são lidas de 2 em 2 minutos. */
const LIVE_SYNC_INTERVAL_MS = 2 * 60 * 1000
/** e de 10 em 10 s vê-se se a Steam registou alguma coisa nova no disco */
const LIVE_CHECK_MS = 10_000
/** Jogos sem loja: D:\Games, E:\Jogos… e as pastas juntadas em Definições. */
const detectNative = createNativeDetector({
  customRoots: () => (db ? readFolders(db, 'game_folders') : []),
  onRoots: (roots) => {
    if (db) repo.setSyncState(db, 'game_folders_auto', JSON.stringify(roots))
  },
  ignored: () => (db ? readFolders(db, NATIVE_IGNORED_KEY) : []),
  // atalhos do menu Iniciar e do ambiente de trabalho (só os de jogos do catálogo da Allkeyshop)
  shortcuts: () => readShortcuts(),
  knownGame: (name) => (db ? findAksGame(db, name)?.name ?? null : null),
  now: Date.now
})
/** Emulação: emuladores que o jogador já tem e os jogos das pastas que escolheu (Definições › Emulação). */
const detectEmulation = createEmulationDetector({
  db: () => db ?? null,
  env: process.env,
  extraRoots: () => (db ? [...readFolders(db, 'game_folders'), ...readFolders(db, 'game_folders_auto')] : [])
})
const DETECTORS = LINUX ? [detectSteam, createHeroicEpic(homedir()), createHeroicGog(homedir())] : [detectSteam, detectEpic, detectUbisoft, detectGog, detectEa, detectBattleNet, detectRockstar, detectXbox, detectNative, detectEmulation]

let db: Db

/** Pedidos às lojas: só aos servidores da própria loja, com um identificador de cliente genérico. */
const storeFetch: ProfileFetch = (url, init) =>
  fetch(url, { ...init, headers: { 'User-Agent': 'Ourox', ...(init?.headers ?? {}) } })
/** Foto de perfil em data: para o cartão de jogador (uma imagem de outro site não se pode guardar a partir da página). */
async function readImage(url: string): Promise<string | null> {
  const res = await fetch(url, { headers: { 'User-Agent': 'Ourox' }, signal: AbortSignal.timeout(10_000) })
  const type = res.headers.get('content-type')?.split(';')[0] ?? ''
  if (!res.ok || !/^image\/(png|jpeg|gif|webp)$/.test(type)) return null
  const buf = Buffer.from(await res.arrayBuffer())
  return buf.length <= 2 * 1024 * 1024 ? `data:${type};base64,${buf.toString('base64')}` : null
}
/** Arte do jogo em píxeis pequenos (48 px de largura) para tirar as cores; imagens até 8 MB, 10 s. */
async function artPixels(url: string): Promise<{ data: Uint8Array; order: 'bgra' } | null> {
  const res = await fetch(url, { headers: { 'User-Agent': 'Ourox' }, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) return null
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf.length > 8 * 1024 * 1024) return null
  const img = nativeImage.createFromBuffer(buf)
  if (img.isEmpty()) return null
  // toBitmap devolve BGRA no Windows
  return { data: new Uint8Array(img.resize({ width: 48, quality: 'good' }).toBitmap()), order: 'bgra' }
}
/**
 * Imagem do perfil reduzida para os amigos (data: URL JPEG). GIF e WebP o Electron não lê: seguem
 * como estão se forem pequenos; senão vão inteiros à parte (page.images, /v1/imagem).
 */
const THUMB_SIZE = { banner: { width: 1200, limit: FRIEND_PAGE_LIMITS.banner }, fundo: { width: 800, limit: FRIEND_PAGE_LIMITS.background }, avatar: { width: 192, limit: FRIEND_PAGE_LIMITS.avatar } } as const
const thumbs = new Map<PageMediaKind, { stamp: string; url: string | null }>()
/** reduzir uma imagem é pesado: só se repete quando ela muda */
function profileThumb(kind: PageMediaKind): string | null {
  const stamp = mediaStamp(join(app.getPath('userData'), 'perfil'), kind)
  const known = thumbs.get(kind)
  if (known?.stamp === stamp) return known.url
  const url = makeThumb(kind)
  thumbs.set(kind, { stamp, url })
  return url
}
function makeThumb(kind: PageMediaKind): string | null {
  const url = loadMedia(join(app.getPath('userData'), 'perfil'), kind)
  if (!url) return null
  const { width, limit } = THUMB_SIZE[kind]
  const img = nativeImage.createFromDataURL(url)
  if (img.isEmpty()) return url.length <= limit ? url : null
  const small = img.getSize().width > width ? img.resize({ width, quality: 'good' }) : img
  for (const q of [78, 64, 50]) {
    const out = `data:image/jpeg;base64,${small.toJPEG(q).toString('base64')}`
    if (out.length <= limit) return out
  }
  return null
}
const profileImage = (kind: MediaKind): Buffer<ArrayBuffer> | null => readMedia(join(app.getPath('userData'), 'perfil'), kind) as Buffer<ArrayBuffer> | null
const profileImageVersion = (kind: MediaKind): string | null => {
  const bytes = profileImage(kind)
  return bytes ? imageVersion(bytes) : null
}
/** lojas ligadas à conta (os símbolos ao lado do nome no perfil) */
function linkedStores(store: SecretStore): string[] {
  const out: string[] = loadSteamKey(store, electronCipher) !== null ? ['steam'] : []
  for (const id of ACCOUNT_IDS) {
    if (accountView(db, id, loadCredentials(id, store, electronCipher) !== null).status === 'ligado') out.push(id)
  }
  return out
}
/** RetroAchievements: a conta guardada cifrada no PC */
const retroAccess: RetroAccess = {
  http: storeFetch,
  creds: () => loadRetroCredentials(fileSecretStore(app.getPath('userData')), electronCipher)
}
let watcher: SessionWatcher
let discord: DiscordService | null = null
/** Discord (0.11.0): carrega o Social SDK em segundo plano; sem configuração fica "indisponível" */
async function startDiscord(store: SecretStore, onReady: (svc: DiscordService) => void): Promise<void> {
  const social = await createNativeSocial({
    appId: DISCORD_APP_ID,
    libraryPath: sdkLibraryPath(app.isPackaged ? process.resourcesPath : undefined, process.cwd(), sdkFile()),
    fs: nodeFileSystem,
    store,
    cipher: electronCipher,
    log: console.warn
  }).catch((e) => unavailableSocial(`O Discord não arrancou (${String(e)}).`))
  const svc = new DiscordService({
    db,
    social,
    server: PROFILE_SERVER_URL ? createProfileServer(PROFILE_SERVER_URL, storeFetch) : null,
    extras: PROFILE_SERVER_URL ? createExtrasServer(PROFILE_SERVER_URL, storeFetch) : null,
    sceneFiles: createSceneFiles(join(app.getPath('userData'), 'cenas')),
    now: Date.now,
    buildProfile: () => buildProfilePayload(db, Date.now(), profileImageVersion),
    buildPage: () => buildFriendPage(db, Date.now(), profileThumb, linkedStores(store), profileImageVersion, themeCode(readAppearance(db))),
    lookKey: () => profileLookKey(db, (kind) => mediaStamp(join(app.getPath('userData'), 'perfil'), kind)),
    readImage: profileImage,
    log: console.warn,
    changed: () => notifyDataChanged('discord'),
    // mensagem nova: os fixos mostram-na por cima do jogo durante uns segundos
    onMessage: (friendId) => { pinned.send({ kind: 'message', friendId }); overlay.send({ kind: 'message', friendId }) }
  })
  discord = svc
  onReady(svc)
  await svc.start()
  // um jogo que já estava aberto antes de o Discord arrancar também aparece
  const open = watcher?.runningGames()[0]
  if (open !== undefined) discordPlaying(open)
  setInterval(() => void svc.tick().catch((e) => console.warn('Discord: atualização falhou', e)), 60_000)
}
function discordPlaying(gameId: number | null): void {
  if (!discord) return
  const c = gameId === null ? null : cards(db).find((x) => x.id === gameId)
  void discord.setPlaying(c ? { name: c.name, unlocked: c.achievementsUnlocked, total: c.achievementsTotal } : null).catch(() => undefined)
}
let mobile: MobileService | null = null
/** Cores da arte do último jogo, para o telemóvel ficar com as mesmas; guarda-se a última. */
let lastPalette: { url: string; palette: AmbientPalette | null } | null = null
async function paletteOf(url: string): Promise<AmbientPalette | null> {
  if (lastPalette?.url === url) return lastPalette.palette
  const px = await artPixels(url).catch(() => undefined)
  // sem rede não se guarda: na próxima volta a tentar
  if (px === undefined) return null
  const palette = px ? ambientFromPixels(px.data, px.order) : null
  lastPalette = { url, palette }
  return palette
}
/** Ourox no telemóvel: envia o resumo cifrado aos telemóveis ligados. */
function startMobile(store: SecretStore): MobileService {
  const svc = new MobileService({
    store,
    cipher: electronCipher,
    site: PROFILE_SERVER_URL,
    client: createMobileClient(PROFILE_SERVER_URL, withTimeout(storeFetch)),
    async build() {
      const last = [...cards(db)].sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0))[0]
      const art = last?.steamAppId ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${last.steamAppId}/header.jpg` : last?.coverUrl
      return buildSnapshot(db, {
        now: Date.now(),
        appearance: readAppearance(db),
        palette: isArtUrl(art) ? await paletteOf(art) : null,
        thumbs: profileThumb,
        linked: linkedStores(store)
      })
    },
    now: Date.now,
    log: console.warn,
    changed: () => notifyDataChanged('telemovel')
  })
  setInterval(() => void svc.tick().catch((e) => console.warn('Telemóvel: atualização falhou', e)), 60_000)
  return svc
}
let devices: DeviceService | null = null
/** O mesmo Ourox no PC e na Steam Deck: troca o histórico ao abrir, ao fechar um jogo e de 5 em 5 minutos. */
function startDevices(store: SecretStore): DeviceService {
  const svc = new DeviceService({
    db,
    store,
    cipher: electronCipher,
    client: createDeviceClient(PROFILE_SERVER_URL, withTimeout(storeFetch)),
    me: { name: hostname().slice(0, 40) || (LINUX ? 'Steam Deck' : 'PC'), kind: LINUX ? 'deck' : 'pc' },
    backup: () => void backupDb(db, join(app.getPath('userData'), 'copias'), 'antes-de-ligar', Date.now()),
    now: Date.now,
    log: console.warn,
    media: mediaFiles(join(app.getPath('userData'), 'perfil'), join(app.getPath('userData'), 'sons'), join(app.getPath('userData'), 'copias', 'perfil-antes-de-ligar')),
    changed: (look) => {
      if (look) applyAppearance(readAppearance(db))
      notifyDataChanged()
      // uma conquista acabada de fazer no outro aparelho também se avisa neste
      flushNotifications()
      void readPlayedElsewhere().catch((e) => console.warn('Conquistas do outro aparelho por ler', e))
    }
  })
  const run = (): void => void svc.sync().catch((e) => console.warn('Aparelhos: troca falhou', e))
  run()
  setInterval(() => void svc.tick().catch((e) => console.warn('Aparelhos: troca falhou', e)), 60_000)
  return svc
}
/** Ao voltar à janela ou ao acordar: o que se jogou no outro aparelho entretanto aparece logo. */
function syncDevicesSoon(): void {
  void devices?.soon().catch((e) => console.warn('Aparelhos: troca falhou', e))
}
let activities: ActivityTracker

/** Bibliotecas da Steam, guardadas 1 minuto (o progresso da instalação lê-se a cada 1,5 s). */
let steamLibCache: { at: number; libs: string[] } | null = null
async function cachedSteamLibraries(): Promise<string[]> {
  if (steamLibCache && Date.now() - steamLibCache.at < 60_000) return steamLibCache.libs
  const main = await steamPath(winRegistry)
  const libs = main ? await steamLibraries(nodeFileSystem, main, console.warn) : []
  steamLibCache = { at: Date.now(), libs }
  return libs
}

function isOwnOrigin(url: string): boolean {
  return isOwnPage(url, process.env['ELECTRON_RENDERER_URL'], pathToFileURL(join(__dirname, '../renderer/index.html')).href)
}

/** Altura da barra de título própria (a do Windows fica escondida). */
const TITLE_BAR_HEIGHT = 36

function overlayFor(a: Appearance): { color: string; symbolColor: string; height: number } {
  // fundo transparente: a barra desenhada pela app vê-se por trás dos botões da janela
  return { color: '#00000000', symbolColor: a.mode === 'claro' ? '#474C58' : '#A3A8B5', height: TITLE_BAR_HEIGHT }
}

/** O ícone no material escolhido em Definições › Aparência; o de ouro é o do instalador. */
function appIcon(a: Appearance): string {
  const file = iconFile(styleOf(a))
  // o Linux não lê ícones .ico
  if (LINUX) return app.isPackaged ? join(process.resourcesPath, 'tray.png') : join(process.cwd(), 'build', 'icon.png')
  if (file) return app.isPackaged ? join(process.resourcesPath, 'icones', `${file}.ico`) : join(process.cwd(), 'build', 'icones', `${file}.ico`)
  return app.isPackaged ? join(process.resourcesPath, 'tray.ico') : join(process.cwd(), 'build', 'icon.ico')
}

function createWindow(): BrowserWindow {
  const look = litAppearance(readAppearance(db))
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Ourox',
    // sem a moldura nem o menu do Windows: a app desenha a sua barra e o Windows só os botões
    titleBarStyle: 'hidden',
    titleBarOverlay: overlayFor(look),
    icon: appIcon(look),
    backgroundColor: activePalette(look)?.bg ?? (look.mode === 'claro' ? lightTone(look.lightTone).bg : darkTone(look.darkTone).bg),
    webPreferences: {
      // electron-vite gera o preload em CommonJS (out/preload/index.js), exigido por sandbox: true
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternal(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.on('focus', syncDevicesSoon)
  win.on('focus', () => desktop?.seen())
  win.webContents.on('will-navigate', (event, url) => {
    if (isOwnOrigin(url)) return
    event.preventDefault()
    if (isAllowedExternal(url)) void shell.openExternal(url)
  })
  // o arranque do tema só aparece quando se abre o Ourox, nunca quando ele começa sozinho com o Windows
    const boot = (process.argv.includes(STARTUP_FLAG) || startGame !== null) && !mainWindow ? null : bootQuery(look)
    const search = [GAME_MODE && 'deck=1', !mainWindow && opensBig() && 'grande=1', boot].filter(Boolean).join('&')
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}?${search}`)
  else win.loadFile(join(__dirname, '../renderer/index.html'), { search })
  return win
}

const sendDataNotice = createDataNotice((topics) => {
  discord?.touched()
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(DATA_CHANGED_CHANNEL, topics)
  }
  deckOverlay?.dataChanged()
  // preços, amigos e telemóveis não mexem nos atalhos dos jogos
  if (!topics) desktop?.refresh()
  onPadComboChange?.()
}, 200)
/** Avisa as janelas de que os dados mudaram; com o assunto, os ecrãs que não o mostram não voltam a ler. */
function notifyDataChanged(topic?: DataTopic): void {
  // o resumo que segue para o telemóvel não leva amigos, preços nem atualizações
  if (topic === undefined || topic === 'telemovel') mobile?.changed()
  sendDataNotice(topic)
}

interface SteamResolution {
  access: SteamAccess | null
  /** Porquê não há acesso (quando access é null). */
  status: 'sem-chave' | 'sem-conta'
}

/** Página escondida do Social Club, por onde passam os pedidos da conta Rockstar. */
const rockstarPage = createRockstarPage()
setRockstarFetch(rockstarPage.fetch)

/** Pastas do Windows para as regras de save, e a pasta com pacotes extra do utilizador. */
function savesConfig(): SavesConfig {
  const home = process.env['USERPROFILE'] ?? app.getPath('home')
  return {
    env: {
      USERPROFILE: home,
      APPDATA: process.env['APPDATA'] ?? app.getPath('appData'),
      LOCALAPPDATA: process.env['LOCALAPPDATA'] ?? join(home, 'AppData', 'Local'),
      PROGRAMDATA: process.env['PROGRAMDATA'] ?? 'C:\\ProgramData',
      // getPath segue a pasta Documentos mesmo quando está no OneDrive
      DOCUMENTS: app.getPath('documents'),
      SAVEDGAMES: join(home, 'Saved Games')
    },
    userPackDir: join(app.getPath('userData'), 'regras-de-save')
  }
}

/** Chave e SteamID são lidos a cada ciclo (a chave pode ser guardada depois do arranque). */
async function resolveSteam(): Promise<SteamResolution> {
  try {
    const key = loadSteamKey(fileSecretStore(app.getPath('userData')), electronCipher)
    if (!key) return { access: null, status: 'sem-chave' }
    const path = await steamPath(winRegistry)
    const steamId = path ? await detectSteamId(nodeFileSystem, path) : null
    if (!steamId) return { access: null, status: 'sem-conta' }
    return { access: { api: createSteamApi(key, fetch), steamId, path: path ?? undefined }, status: 'sem-conta' }
  } catch (e) {
    console.warn('Steam: não foi possível preparar a recolha', e)
    return { access: null, status: 'sem-conta' }
  }
}

/** A Steam deste aparelho, com ou sem chave; guardada 1 minuto, porque com um jogo aberto se vê de 10 em 10 s. */
let localSteamCache: { at: number; value: { path: string; steamId: string } | null } | null = null
async function localSteam(): Promise<{ path: string; steamId: string } | null> {
  if (localSteamCache && Date.now() - localSteamCache.at < 60_000) return localSteamCache.value
  const path = await steamPath(winRegistry).catch(() => null)
  const steamId = path ? await detectSteamId(nodeFileSystem, path).catch(() => null) : null
  localSteamCache = { at: Date.now(), value: path && steamId ? { path, steamId } : null }
  return localSteamCache.value
}

/** Lê já as conquistas destes jogos, mostra os avisos e, se houver novas, passa-as logo aos outros aparelhos. */
async function readGames(gameIds: number[], live: boolean): Promise<ProgressStep[]> {
  const count = (): number => (db.prepare('SELECT COUNT(*) AS n FROM unlocks').get() as { n: number }).n
  const before = count()
  const steps: ProgressStep[] = []
  try {
    const steam = (await resolveSteam()).access
    const local = await localSteam()
    for (const gameId of gameIds) {
      steps.push(...(await syncAfterClose({
        db, now: Date.now, steam, live, fs: nodeFileSystem, log: console.warn, saves: savesConfig(), retro: retroAccess,
        // as percentagens são públicas: este pedido não leva chave
        steamLocal: local && { ...local, rarity: (appId) => createSteamApi('', fetch).globalPercentages(appId) },
        accounts: {
          providers: Object.values(PROVIDERS),
          deps: { store: fileSecretStore(app.getPath('userData')), cipher: electronCipher, http: withTimeout(storeFetch) }
        }
      }, gameId)))
    }
  } finally {
    flushNotifications()
    if (count() > before) void devices?.sync().catch((e) => console.warn('Aparelhos: troca falhou', e))
  }
  return steps
}

/** Sessões acabadas noutro aparelho já tratadas. */
const readElsewhere = new Set<string>()
/** Um jogo acabado de fechar no outro aparelho: a conta da loja pode só estar ligada neste, por isso lê-se já aqui. */
async function readPlayedElsewhere(): Promise<void> {
  const rows = db.prepare('SELECT game_id AS id, MAX(ended_at) AS at FROM sessions WHERE device IS NOT NULL AND ended_at >= ? GROUP BY game_id')
    .all(Math.floor(Date.now() / 1000) - FRESH_UNLOCK_S) as { id: number; at: number }[]
  const fresh = rows.filter((r) => !readElsewhere.has(`${r.id}:${r.at}`))
  if (fresh.length === 0) return
  for (const r of fresh) readElsewhere.add(`${r.id}:${r.at}`)
  await readGames(fresh.map((r) => r.id), false)
  notifyDataChanged()
}

async function cycle(): Promise<void> {
  const steam = await resolveSteam()
  const { errors } = await runSyncCycle({
    db,
    detectors: DETECTORS,
    fs: nodeFileSystem,
    reg: winRegistry,
    log: console.warn,
    now: Date.now,
    steam: steam.access,
    noSteamStatus: steam.status,
    onStep: () => notifyDataChanged(),
    accounts: {
      providers: Object.values(PROVIDERS),
      deps: { store: fileSecretStore(app.getPath('userData')), cipher: electronCipher, http: storeFetch }
    },
    fallback: { http: storeFetch, sgdbKey: () => loadImageKey(fileSecretStore(app.getPath('userData')), electronCipher) },
    saves: savesConfig(),
    steamFamily: { http: storeFetch, token: steamStoreToken },
    retro: retroAccess
  })
  repo.setSyncState(db, 'steam_errors', JSON.stringify(errors))
}

const mediaBridge = createMediaBridge()
// sem janela principal (o jogo continua e a app fica a vigiar) o overlay ainda abre, mas não fica escondido a segurar a app
const deckOverlay: DeckOverlay | null = GAME_MODE
  ? createDeckOverlay({
      start: () => spawnOverlay(app.isPackaged ? [] : [app.getAppPath()]),
      call: async (method, args) => {
        if (!handlers || !(INVOKE_METHODS as readonly string[]).includes(method)) throw new Error(`Pedido desconhecido: ${method}`)
        return (handlers[method as keyof typeof handlers] as (...a: unknown[]) => unknown)(...args)
      },
      onShow: () => { if (watcher && watcher.runningGames().length === 0) void watchTick(true) },
      // espera que o overlay saia: o gamescope pode aceitar um de cada vez
      onHide: () => { setTimeout(showLateToasts, 600) },
      log: (m) => console.warn(m)
    })
  : null
const overlay = deckOverlay ?? createOverlay({
  preload: join(__dirname, '../preload/index.js'),
  keepWindow: () => !needsWindow(mainWindow),
  // o jogo pode ter sido aberto pela Steam há menos de 30 s: procura já
  onShow: () => {
    pinned.update({ overlayOpen: true })
    pet?.update({ overlayOpen: true })
    // abrir o overlay volta a mostrar os fixos minimizados
    const l = readOverlayLayout(db)
    if (l.minimized.length > 0) {
      repo.setSyncState(db, OVERLAY_LAYOUT_KEY, JSON.stringify({ ...l, minimized: [] }))
      notifyDataChanged()
    }
    if (watcher && watcher.runningGames().length === 0) void watchTick(true)
  },
  onHide: () => { pinned.update({ overlayOpen: false }); pet?.update({ overlayOpen: false }) }
})
// widgets fixos por cima do jogo: aparecem com um jogo aberto e o overlay fechado
const pinned = createPinned({ preload: join(__dirname, '../preload/index.js'), keepWindow: () => !needsWindow(mainWindow) })
// o pet do ecrã (Definições › No jogo); só no Windows, e só existe depois de a base de dados abrir
let pet: Pet | null = null
function savePetFrom(patch: Partial<PetSettings>): void {
  if ((patch.pet && !isPetOpen(db, patch.pet)) || (patch.wear && !isWearOpen(db, patch.wear))) return
  savePet(db, patch)
  pet?.refresh()
  notifyDataChanged()
}
// luz do jogo para o vidro dos widgets: o ecrã em 32x18 pontos, só na memória
const lightDisplay = (): number | null => (!LINUX && readOverlayLayout(db).followLight ? overlay.displayId() ?? pinned.displayId() : null)
const lightWindow = createLightWindow({ wanted: () => lightDisplay() !== null })
const sceneReader = createSceneReader({
  grab: (id) => lightWindow.grab(id),
  displayId: lightDisplay
})
/** Steam Deck: trocar entre o jogo e o Ourox sem fechar nenhum */
let deckFocus: DeckFocus | null = null
/** Steam Deck: volta a ler os botões do overlay quando as Definições mudam */
let onPadComboChange: (() => void) | null = null
let hotkey: ReturnType<typeof overlayHotkey> | null = null
let chatKey: ReturnType<typeof chatHotkey> | null = null
/** o atalho do chat escreve no overlay, se estiver aberto; senão, nos fixos por cima do jogo */
function startChat(): void {
  if (overlay.isOpen()) overlay.open({ kind: 'chat' })
  else pinned.startChat()
}
const windowToaster = createToaster({ position: () => readNotificationSettings(db).position, look: () => toastLook(readAppearance(db)), preload: join(__dirname, '../preload/index.js') })

const lateToasts: ToastPayload[] = []
function showLateToasts(): void {
  if (lateToasts.length > 0) toaster.show(lateToasts.splice(0))
}
// no Modo de Jogo uma janela solta tapava o jogo: os avisos saem pela janela do overlay, por cima dele
const toaster: ReturnType<typeof createToaster> = deckOverlay
  ? {
      show(items) {
        // com o overlay aberto, a conquista aparece na ilha dele
        if (deckOverlay.isOpen()) {
          const l = readOverlayLayout(db)
          // sem ilha não havia onde a mostrar: fica para quando o overlay fechar
          if (l.island && l.widgets.musica.overlay) deckOverlay.send({ kind: 'news', items })
          else lateToasts.push(...items)
          return
        }
        const look = toastLook(readAppearance(db))
        const position = readNotificationSettings(db).position
        for (const payload of items) deckOverlay.toast({ payload, style: toastStyleFor(payload, look), color: look.color, position })
      }
    }
  : windowToaster

/** Com o overlay ou a ilha à vista, as conquistas aparecem nela; senão, no pop-up do canto. */
function showUnlocks(items: ToastPayload[]): void {
  const l = readOverlayLayout(db)
  // com um estilo próprio, o aviso é sempre o pop-up desse estilo
  if (toastLook(readAppearance(db)).style !== 'ilha') toaster.show(items)
  else if (l.island && overlay.isOpen() && l.widgets.musica.overlay) overlay.send({ kind: 'news', items })
  else if (l.island && !overlay.isOpen() && pinned.isVisible()) pinned.send({ kind: 'news', items })
  // a app está mesmo à frente do jogador: conta-as na ilha dela, sem pop-up por cima (o Big Picture não tem ilha)
  else if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible() && mainWindow.isFocused() && !mainWindow.isFullScreen()) mainWindow.webContents.send(OVERLAY_EVENT_CHANNEL, { kind: 'news', items })
  else toaster.show(items)
}

/** Uma conquista seguida avançou: a ilha mostra a mais adiantada. Sem ilha à vista, fica só no widget. */
function showProgress(steps: ProgressStep[]): void {
  const l = readOverlayLayout(db)
  const best = [...steps].sort((a, b) => b.current / b.total - a.current / a.total)[0]
  if (overlay.isOpen()) { if (l.island && l.widgets.musica.overlay) overlay.send({ kind: 'progress', ...best }) }
  else if (pinned.isVisible()) pinned.send({ kind: 'progress', ...best })
}

/**
 * Pop-ups das conquistas desbloqueadas desde a última vez. prime: a primeira recolha completa
 * só marca o que já existe como visto (a biblioteca inteira não vira centenas de pop-ups).
 */
function flushNotifications(prime = false): void {
  try {
    const items = takeNewUnlocks(db, Math.floor(Date.now() / 1000), { prime })
    // desafios cumpridos: marcados como vistos mesmo com os pop-ups desligados
    const done = takeNewlyCompleted(db)
    const opened = takeNewItems(db), clothes = opened.filter(isPiece).map(itemName), pets = opened.filter((k) => !isPiece(k)).map(itemName)
    const tags = takeNewTags(db).map((k) => earnedTag(k)?.name ?? k)
    // o ponto na barra de tarefas e a festa do pet têm as suas opções: não dependem dos pop-ups
    if (items.length + done.length + tags.length + opened.length > 0) {
      pet?.celebrate()
      desktop?.news()
    }
    if (!readNotificationSettings(db).enabled) return
    const dark = readAppearance(db).mode !== 'claro'
    const toasts = [
      ...(items.length > 0 ? toastsFor(items, dark) : []),
      ...done.map((c) => ({ kind: 'challenge' as const, title: c.title, xp: c.xp, rewardTitle: c.rewardTitle, dark })),
      ...(tags.length > 0 ? [{ kind: 'tag' as const, names: tags, dark }] : []),
      ...(pets.length > 0 ? [{ kind: 'tag' as const, what: 'pet' as const, names: pets, dark }] : []),
      ...(clothes.length > 0 ? [{ kind: 'tag' as const, what: 'roupa' as const, names: clothes, dark }] : [])
    ]
    if (toasts.length > 0) showUnlocks(toasts)
  } catch (e) {
    console.warn('Notificações falharam', e)
  }
}

/**
 * Descobrir: importa a lista de desejos da Steam, as promoções e os preços (um de cada vez) e mostra
 * o pop-up dos jogos que chegaram ao preço alvo.
 */
async function refreshDiscoverNow(force: boolean): Promise<void> {
  const steam = await resolveSteam()
  const store = fileSecretStore(app.getPath('userData'))
  notifyDataChanged('loja')
  try {
    const alerts = await refreshDiscover(
      {
        db,
        http: storeFetch,
        keys: { ggdeals: loadPriceKey('ggdeals', store, electronCipher) },
        nowSec: Math.floor(Date.now() / 1000),
        steam: steam.access,
        noSteam: steam.status,
        log: console.warn
      },
      { force }
    )
    if (alerts.length > 0 && readNotificationSettings(db).enabled) {
      const dark = readAppearance(db).mode !== 'claro'
      toaster.show(alerts.map((a) => ({ kind: 'price' as const, title: a.title, price: a.price, currency: a.currency, shop: a.shop, target: a.target, imageUrl: a.imageUrl, dark })))
    }
  } finally {
    notifyDataChanged('loja')
  }
}

/** Um ciclo de cada vez; pedidos durante um ciclo dão um único ciclo seguinte (partilhado). */
const cycleRunner = createCoalescingRunner(
  async () => {
    try {
      await cycle()
      flushNotifications(true)
    } finally {
      notifyDataChanged()
    }
  },
  (e) => console.warn('Ciclo de recolha falhou', e)
)
const runCycle = (): Promise<void> => cycleRunner.run()

const recap = new RecapHolder(() => Math.floor(Date.now() / 1000))

/** Recolhas ao fechar um jogo ainda a decorrer (a app não sai antes de acabarem). */
let pendingCloseSyncs = 0
let saves: SaveCopies | null = null

/** Cópias dos saves: ao fechar cada jogo, e Repor na página dele. */
function startSaves(): SaveCopies {
  const { env } = savesConfig()
  return new SaveCopies({
    db,
    index: () => SaveIndex.read(app.isPackaged ? join(process.resourcesPath, 'lugares.json.gz') : join(process.cwd(), 'build', 'saves', 'lugares.json.gz')),
    machine: {
      linux: LINUX,
      home: LINUX ? homedir() : env.USERPROFILE,
      documents: app.getPath('documents'),
      appData: env.APPDATA,
      localAppData: env.LOCALAPPDATA,
      programData: env.PROGRAMDATA ?? 'C:\\ProgramData',
      publicDir: process.env['PUBLIC'] ?? 'C:\\Users\\Public',
      winDir: LINUX ? '' : process.env['WINDIR'] ?? 'C:\\Windows',
      steam: async () => {
        const path = await steamPath(winRegistry).catch(() => null)
        return path ? { path, steamId: await detectSteamId(nodeFileSystem, path) } : null
      },
      ubisoftDir: async () => (await winRegistry.values('HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher').catch(() => ({}) as Record<string, string>)).InstallDir || null,
      heroicRoots: LINUX ? heroicRoots(homedir()) : []
    },
    dataDir: join(app.getPath('userData'), 'saves'),
    // o vigia só procura jogos novos de 30 em 30 s: aqui vê-se já
    isOpen: (gameId) => watcher.isOpenNow(gameId),
    now: Date.now,
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log: console.warn
  })
}

function quitIfIdle(): void {
  if (BrowserWindow.getAllWindows().length > 0) return
  if (shouldQuitOnAllClosed({ watcherActive: watcher.hasActive(), pendingCloseSyncs })) app.quit()
}

function startBackground(): void {
  void runCycle().finally(() => {
    if (discoverDue(db, Math.floor(Date.now() / 1000))) void refreshDiscoverNow(false).catch((e) => console.warn('Descobrir falhou', e))
  })
  setInterval(() => {
    if (!cycleRunner.isRunning()) void runCycle()
  }, SYNC_INTERVAL_MS)
  setInterval(() => {
    if (discoverDue(db, Math.floor(Date.now() / 1000))) void refreshDiscoverNow(false).catch((e) => console.warn('Descobrir falhou', e))
  }, DISCOVER_CHECK_MS)

  const exeIndex = new ExeIndex()
  watcher = new SessionWatcher({
    listProcesses: LINUX ? () => listLinuxProcesses() : psListProcesses,
    now: Date.now,
    db,
    // jogos abertos pela Steam, pela Epic ou por atalho também contam
    installedDirs: () => repo.installedGameDirs(db),
    // sem caminho legível (anti-batota) ou por outro caminho, o jogo reconhece-se pelos executáveis da pasta
    exesOf: (dir) => exeIndex.get(dir),
    onSessionStarted: (gameId) => {
      recap.clear()
      notifyDataChanged()
      discordPlaying(gameId)
    },
    onGameClosed: (gameId) => {
      // à parte da recolha: esperar que o save pare de mudar não atrasa os avisos nem o outro aparelho
      if (saves) {
        pendingCloseSyncs++
        void saves.afterClose(gameId).finally(() => {
          pendingCloseSyncs--
          notifyDataChanged()
          quitIfIdle()
        })
      }
      const still = watcher.runningGames().find((id) => id !== gameId)
      discordPlaying(still ?? null)
      pendingCloseSyncs++
      void (async () => {
        try {
          await readGames([gameId], false)
        } catch (e) {
          console.warn('Recolha ao fechar o jogo falhou', e)
        } finally {
          try {
            // só depois da recolha, para as conquistas da sessão já contarem; com outro jogo aberto não se interrompe
            if (watcher.runningGames().length === 0) recap.set(sessionRecap(db, gameId))
          } catch (e) {
            console.warn('Resumo da sessão falhou', e)
          }
          flushNotifications()
          notifyDataChanged()
          // o outro aparelho já encontra esta sessão quando lá abrires o Ourox
          await devices?.sync().catch((e) => console.warn('Aparelhos: troca falhou', e))
          pendingCloseSyncs--
          quitIfIdle()
        }
      })()
    }
  })
  activities = new ActivityTracker({
    now: Date.now,
    readSteamManifest: async (appId) => {
      const libs = await cachedSteamLibraries()
      const m = await readSteamManifest(nodeFileSystem, libs, appId)
      // jogo instalado numa biblioteca nova: volta a ler a lista na próxima vez
      if (!m) steamLibCache = null
      return m
    },
    refreshInstalled: async () => {
      try {
        await refreshLibrary(db, DETECTORS, { fs: nodeFileSystem, reg: winRegistry, log: console.warn })
      } catch (e) {
        console.warn('Leitura dos jogos instalados falhou', e)
      }
    },
    isInstalled: (gameId) => repo.isInstalled(db, gameId),
    playStatus: (gameId) => watcher.status(gameId),
    onInstalled: () => notifyDataChanged()
  })
  setInterval(() => {
    if (activities.hasActive()) void activities.tick()
    desktop?.progress(activities.list())
  }, ACTIVITY_INTERVAL_MS)

  // conquistas em direto: com um jogo aberto, lê as dele de 2 em 2 minutos, ou logo que a Steam regista uma, e mostra o pop-up
  const live = createLiveSync({
    running: () => watcher.runningGames(),
    stamp: async (gameId) => {
      const appId = repo.steamAppIdOf(db, gameId)
      const steam = appId === null ? null : await localSteam()
      const file = steam && appId !== null ? await playerFile(nodeFileSystem, steam.path, steam.steamId, appId) : null
      return file && createHash('sha256').update(file).digest('hex')
    },
    sync: async (gameIds) => {
      const steps = await readGames(gameIds, true)
      if (steps.length > 0) showProgress(steps)
      // o progresso novo aparece logo no que está à vista
      if (overlay.isOpen() || pinned.isVisible()) notifyDataChanged()
    },
    now: Date.now,
    log: console.warn
  }, LIVE_SYNC_INTERVAL_MS)
  setInterval(() => void live(), LIVE_CHECK_MS)

  setInterval(() => void watchTick(), WATCH_INTERVAL_MS)
  // suspender com o jogo aberto (o normal na Steam Deck) não é tempo de jogo
  powerMonitor.on('suspend', () => watcher?.suspended())
  powerMonitor.on('resume', () => { watcher?.resumed(); void watchTick(); setTimeout(syncDevicesSoon, WAKE_NETWORK_MS) })

  // os fixos escondem-se quando o jogo não está à frente (sem esta leitura, ficam à vista como antes)
  void loadForegroundPid().then((foregroundPid) => {
    if (!foregroundPid) return
    const gameFront = createGameFront({
      foregroundPid,
      gamePids: () => watcher.runningPids(),
      ownPid: process.pid,
      appFocused: () => !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()
    })
    setInterval(() => { const front = gameFront(); pinned.update({ front }); pet?.update({ front, sure: gameFront.sure() }) }, FRONT_CHECK_MS)
  })
}

// powershell é caro: nunca sobrepor ticks
let ticking = false
let scanAfter = false
/** Um tick do vigia de processos. `scan`: procurar já jogos abertos fora do Ourox (ao abrir o overlay). */
function watchTick(scan = false): Promise<void> {
  if (!watcher) return Promise.resolve()
  if (ticking) { scanAfter ||= scan; return Promise.resolve() }
  ticking = true
  return watcher.tick({ scan }).finally(() => {
    ticking = false
    pinned.update({ game: watcher.runningGames().length > 0 })
    pet?.update({ game: watcher.runningGames().length > 0 })
    // com um jogo aberto, as teclas da procura rápida são dele
    quickKeys.update({ playing: watcher.runningGames().length > 0 })
    // vigia pendente que expirou sem janela aberta: nada mais a esperar
    quitIfIdle()
    if (scanAfter) { scanAfter = false; void watchTick(true) }
  })
}

/** Definições › Windows: ler o claro/escuro e a cor do Windows; true se mudaram. */
function readWindowsLook(a: Appearance): boolean {
  const w = readWindows(db)
  if (LINUX || (!w.theme && !w.accent)) return false
  // só sem uma escolha da app é que o Electron diz qual é o modo do Windows
  if (followsWindows(a)) nativeTheme.themeSource = 'system'
  const dark = followsWindows(a) ? nativeTheme.shouldUseDarkColors : readSystemLook(db)?.dark ?? a.mode === 'escuro'
  return setSystemLook(db, { dark, accent: `#${systemPreferences.getAccentColor().slice(0, 6)}`.toUpperCase() })
}
/** com um tema completo, o modo é o do tema */
const followsWindows = (a: Appearance): boolean => !LINUX && readWindows(db).theme && styleOf(a).palette === 'sempre'
function windowsLookChanged(): void {
  if (!readWindowsLook(readAppearance(db))) return
  applyAppearance(readAppearance(db))
  notifyDataChanged()
}

let shownIcon: string | null = null
function applyAppearance(chosen: Appearance): void {
  const a = litAppearance(readWindowsLook(chosen) ? readAppearance(db) : chosen)
  nativeTheme.themeSource = followsWindows(a) ? 'system' : a.mode === 'claro' ? 'light' : 'dark'
  for (const w of BrowserWindow.getAllWindows()) {
    if (w.isDestroyed()) continue
    try {
      w.setTitleBarOverlay(overlayFor(a))
    } catch {
      // janelas sem barra própria (login das lojas) não têm overlay
    }
  }
  const icon = appIcon(a)
  if (icon === shownIcon) return
  shownIcon = icon
  try {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.setIcon(icon)
    tray?.setImage(icon)
  } catch (e) {
    console.warn('Não foi possível mudar o ícone', e)
  }
}

let mainWindow: BrowserWindow | null = null
let ipcDeps: IpcDeps | null = null
let handlers: ReturnType<typeof createHandlers> | null = null

/** Segundo plano (0.16.2): o X esconde a janela e fica o ícone junto ao relógio; Sair (ou a atualização) fecha mesmo. */
let quitting = false
/** argumento do arranque com o Windows (Definições › Geral) */
const STARTUP_FLAG = '--com-o-windows'
// na versão portátil o process.execPath é uma cópia temporária: o Windows tem de abrir o .exe portátil
const loginPath = process.env['PORTABLE_EXECUTABLE_FILE'] || process.execPath
/** o nome que a entrada sempre teve; sem o dizer, o Electron usava o identificador da app na barra de tarefas */
const LOGIN_NAME = 'electron.app.Ourox'
const loginItem = {
  get: (): boolean => (app.getLoginItemSettings({ path: loginPath }).launchItems ?? []).some((i) => i.name === LOGIN_NAME),
  set: (on: boolean): void => app.setLoginItemSettings({ openAtLogin: on, name: LOGIN_NAME, path: loginPath, args: [STARTUP_FLAG] })
}
/** ícone da barra de tarefas, menu Iniciar e atalhos dos jogos; só na app instalada no Windows */
let desktop: WindowsDesktop | null = null
const quick = createQuickWindow(join(__dirname, '../preload/index.js'))
const quickKeys = quickHotkey(() => quick.toggle())
function applyQuickSearch(): void {
  const w = readWindows(db)
  if (!w.quick) quick.destroy()
  quickKeys.update({ on: w.quick, accel: w.quickHotkey })
}
/** o Windows passa a abrir os links do Ourox com esta app, ou deixa de o fazer */
function applyLinks(): void {
  if (readWindows(db).links) app.setAsDefaultProtocolClient(APP_SCHEME, loginPath, [])
  else app.removeAsDefaultProtocolClient(APP_SCHEME, loginPath, [])
}
/** Um link que um amigo mandou: só mostra a página do jogo ou do perfil. */
function openLink(link: AppLink): void {
  if (!readWindows(db).links) { showMainWindow(); return }
  if (link.kind === 'perfil') { tellApp({ kind: 'open-friend', id: link.id }); return }
  const appId = Number(link.id)
  const mine = cards(db).find((g) => g.steamAppId === appId)
  tellApp(mine ? { kind: 'open-game', gameId: mine.id } : { kind: 'open-store', appId })
}
/** o jogo de um atalho, quando foi ele que abriu o Ourox */
const startGame = gameFromArgs(process.argv)
/** aberto pelo Windows ao ligar o PC, com a opção de ir logo para o Big Picture */
const opensBig = (): boolean => !LINUX && process.argv.includes(STARTUP_FLAG) && readWindows(db).bigPicture
/** Jogar a partir do Windows: em segundo plano; se não der, a janela abre na página do jogo. */
async function playFromWindows(gameId: number): Promise<void> {
  if (!handlers) return
  const r = await handlers.play(gameId).catch(() => null)
  if (r?.ok) return
  if (repo.listGames(db).some((g) => g.id === gameId)) openInApp(gameId)
  else showMainWindow()
}
let tray: Tray | null = null
let logFile: string | null = null
function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = openMainWindow()
    return
  }
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}
/** Botão do overlay: a janela da app na página do jogo. */
const openInApp = (gameId: number): void => tellApp({ kind: 'open-game', gameId })
function tellApp(e: OverlayEvent): void {
  overlay.hide()
  showMainWindow()
  const w = mainWindow
  if (!w) return
  const fresh = w.webContents.isLoading()
  const tell = (): void => { if (!w.isDestroyed()) w.webContents.send(OVERLAY_EVENT_CHANNEL, e) }
  // uma janela acabada de criar ainda não está a ouvir
  if (fresh) w.webContents.once('did-finish-load', () => setTimeout(tell, 300))
  else tell()
}
function ensureTray(): void {
  if (tray) return
  tray = new Tray(appIcon(readAppearance(db)))
  tray.setToolTip('Ourox')
  setTrayMenu([])
  tray.on('click', showMainWindow)
}
/** os jogos recentes ficam por cima de Abrir e Sair */
function setTrayMenu(games: MenuItemConstructorOptions[]): void {
  tray?.setContextMenu(Menu.buildFromTemplate([
    ...games,
    ...(games.length > 0 ? [{ type: 'separator' as const }] : []),
    { label: 'Abrir o Ourox', click: showMainWindow },
    { type: 'separator' },
    { label: 'Sair', click: () => { quitting = true; app.quit() } }
  ]))
}

/** Janela principal. A página escondida do Social Club e o overlay escondido não podem manter a app viva sem ela. */
function openMainWindow(): BrowserWindow {
  const w = createWindow()
  // o Windows a desligar ou a terminar a sessão fecha mesmo
  w.on('session-end', () => { quitting = true })
  w.on('show', () => pet?.refresh())
  // uma janela que já nasce à vista não avisa, e o pet saiu com a anterior
  setTimeout(() => pet?.refresh(), 0)
  w.on('close', (e) => {
    if (quitting || GAME_MODE || !db || !readCloseToTray(db)) return
    e.preventDefault()
    w.hide()
    try {
      ensureTray()
    } catch (err) {
      // sem ícone não há como voltar a abrir: fecha como dantes
      console.warn('Ícone de segundo plano falhou', err)
      quitting = true
      w.close()
    }
  })
  w.on('closed', () => {
    rockstarPage.close()
    quick.destroy()
    pet?.destroy()
    releaseOverlay(overlay)
    if (!pinned.isVisible()) pinned.destroy()
    mediaBridge.stop()
  })
  return w
}

// capas escolhidas à mão: <img src="ourox-capa://jogo/7"> (tem de ser registado antes de a app estar pronta)
// Rede de segurança: um erro da ligação ao Discord nunca fecha nem bloqueia a app com a caixa de erro.
process.on('uncaughtException', (e) => {
  if (isDiscordFault(e)) {
    console.warn('Discord: erro apanhado', e)
    return
  }
  console.error(e)
  dialog.showErrorBox('Ourox', `Ocorreu um erro inesperado.\n\n${e instanceof Error ? (e.stack ?? e.message) : String(e)}`)
})

protocol.registerSchemesAsPrivileged([{ scheme: COVER_SCHEME, privileges: { standard: true, secure: true } }])
const coversDir = (): string => join(app.getPath('userData'), 'capas')

// a pasta dos dados muda de nome antes de o Electron a abrir (o processo do overlay da Deck tem a dele)
const data = process.argv.includes(OVERLAY_FLAG) ? null : openDataDir(app.getPath('appData'))
if (data) app.setPath('userData', data.dir)

if (!data) {
  runOverlayProcess()
} else if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    const game = gameFromArgs(argv)
    if (game !== null) { void playFromWindows(game); return }
    const link = linkFromArgs(argv)
    if (link && handlers) { openLink(link); return }
    if (needsWindow(mainWindow) || !mainWindow) {
      mainWindow = openMainWindow()
      return
    }
    // escondida em segundo plano: volta a aparecer
    showMainWindow()
  })

  // o mesmo identificador do atalho que o instalador cria: sem ele, a lista de jogos não aparecia no ícone afixado
  if (!LINUX) app.setAppUserModelId('pt.ourox.app')

  app
    .whenReady()
    .then(() => {
      if (LINUX) safeStorage.setUsePlainTextEncryption(true)
      logFile = installLogFile(app.getPath('userData'))
      console.info(`Ourox ${app.getVersion()} a arrancar (${process.platform} ${process.arch})`)
      if (data.problem) console.warn('Dados ainda com o nome antigo', data.problem)
      db = openDatabase(data.db)
      repo.closeOrphanSessions(db)
      upgradeSavedLook(db)
      // antes de a app usar os ids dos jogos: repetidos de versões antigas, com cópia de segurança
      mergeDuplicateGames(db, { backupDir: join(app.getPath('userData'), 'copias'), nowMs: Date.now(), log: console.warn })
      protocol.handle(COVER_SCHEME, (req) => {
        try {
          const img = readCustomCover(coversDir(), req.url)
          if (img) return new Response(new Uint8Array(img.bytes), { headers: { 'Content-Type': img.mime, 'Cache-Control': 'max-age=31536000' } })
        } catch (e) {
          console.warn('Capa escolhida ilegível', e)
        }
        return new Response(null, { status: 404 })
      })
      Menu.setApplicationMenu(null)
      applyAppearance(readAppearance(db))
      startBackground()
      const store = fileSecretStore(app.getPath('userData'))
      forgetItadKey(store)
      mobile = startMobile(store)
      devices = startDevices(store)
      saves = startSaves()
      // saves de uma reposição que ficou a meio: voltam antes de se poder abrir o jogo
      void saves.recoverAll().catch((e) => console.warn('Saves: não foi possível acabar uma troca interrompida', e))
      registerIpc(
        (handlers = createHandlers((ipcDeps = {
          mobile,
          devices,
          saves,
          runningGames: () => watcher.runningGames().length,
          db,
          opener,
          hasPadCombo: LINUX,
          storeTarget: LINUX ? (link, kind) => linuxStoreTarget(link, kind, () => hasHeroic(nodeFileSystem, homedir())) : undefined,
          watcher,
          store,
          cipher: electronCipher,
          createApi: (key) => createSteamApi(key, fetch),
          resolveSteamId: async () => {
            const path = await steamPath(winRegistry)
            return path ? detectSteamId(nodeFileSystem, path) : null
          },
          triggerCycle: runCycle,
          applyAppearance,
          mediaDir: join(app.getPath('userData'), 'perfil'),
          photoDir: join(app.getPath('userData'), 'fundo'),
          soundDir: join(app.getPath('userData'), 'sons'),
          onChanged: (topic) => {
            devices?.noticeChanges()
            notifyDataChanged(topic)
          },
          now: Date.now,
          http: storeFetch,
          readImage,
          artPixels,
          capture: async (a) => {
            const page = mainWindow && !mainWindow.isDestroyed() ? mainWindow.webContents : null
            if (!page) return null
            const zoom = page.getZoomFactor()
            const shot = await page.capturePage({ x: Math.round(a.x * zoom), y: Math.round(a.y * zoom), width: Math.round(a.width * zoom), height: Math.round(a.height * zoom) })
            return shot.isEmpty() ? null : shot.toPNG()
          },
          openLogin: (provider, frame) => openLoginWindow(provider, mainWindow ?? undefined, frame),
          loginPad,
          steamFamilyLogin: () => openLoginWindow(steamFamilyLogin, mainWindow ?? undefined),
          clearSession: async (partition) => {
            rockstarPage.close()
            const { session } = await import('electron')
            await session.fromPartition(partition).clearStorageData()
          },
          updates: { state: updateState, install: installUpdate, check: () => checkNow() },
          loginItem: app.isPackaged && !LINUX ? loginItem : undefined,
          pet: LINUX ? undefined : { changed: () => pet?.refresh(), apps: () => pet?.apps() ?? [], pointer: (k) => pet?.pointer(k), over: (on) => pet?.over(on) },
          windows: app.isPackaged && !LINUX
            ? {
                changed: () => { applyAppearance(readAppearance(db)); desktop?.refresh(); applyLinks(); applyQuickSearch() },
                desktop: async (gameId) => (await desktop?.desktopShortcut(gameId)) ?? false,
                setQuickHotkey: (accel) => quickKeys.change(accel),
                quickTaken: () => quickKeys.taken(),
                quickOpen: (gameId, how) => {
                  quick.hide()
                  if (how === 'jogar') void playFromWindows(gameId)
                  else openInApp(gameId)
                },
                quickClose: () => quick.hide()
              }
            : undefined,
          pickExe: async (title?: string) => {
            const opts = {
              title: title ?? 'Escolher o executável do jogo',
              properties: ['openFile' as const],
              filters: [{ name: 'Executável', extensions: ['exe'] }]
            }
            const r = mainWindow ? await dialog.showOpenDialog(mainWindow, opts) : await dialog.showOpenDialog(opts)
            return r.canceled ? null : (r.filePaths[0] ?? null)
          },
          pickFile: async (title, filterName, extensions) => {
            const opts = { title, properties: ['openFile' as const], filters: [{ name: filterName, extensions }] }
            const r = mainWindow ? await dialog.showOpenDialog(mainWindow, opts) : await dialog.showOpenDialog(opts)
            return r.canceled ? null : (r.filePaths[0] ?? null)
          },
          coversDir: coversDir(),
          pickImage: async () => {
            const opts = {
              title: 'Escolher a imagem do jogo',
              properties: ['openFile' as const],
              filters: [{ name: 'Imagem', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
            }
            const r = mainWindow ? await dialog.showOpenDialog(mainWindow, opts) : await dialog.showOpenDialog(opts)
            const file = r.canceled ? null : r.filePaths[0]
            return file ? readFile(file) : null
          },
          fs: nodeFileSystem,
          reg: winRegistry,
          env: process.env,
          showLogFile: () => {
            if (logFile) shell.showItemInFolder(logFile)
          },
          openPath: async (dir) => {
            const err = await shell.openPath(dir)
            if (err) throw new Error(err)
          },
          pickFolder: async (title?: string) => {
            const opts = { title: title ?? 'Escolher uma pasta de jogos', properties: ['openDirectory' as const] }
            const r = mainWindow ? await dialog.showOpenDialog(mainWindow, opts) : await dialog.showOpenDialog(opts)
            return r.canceled ? null : (r.filePaths[0] ?? null)
          },
          notifications: { test: () => toaster.show([testToast(readAppearance(db).mode !== 'claro')]) },
          activities: { start: (a) => activities.start(a), list: () => activities.list(), dismiss: (id) => activities.dismiss(id), wake: () => void activities.tick() },
          recap,
          openInApp,
          overlay: {
            data: () => overlayView(db, watcher.runningGames()),
            media: () => mediaBridge.state(),
            control: (cmd) => mediaBridge.control(cmd),
            close: () => overlay.hide(),
            scene: () => sceneReader.read(),
            setHotkey: (accel) => hotkey?.set(accel) ?? false,
            setChatHotkey: (accel) => chatKey?.set(accel) ?? false,
            layoutChanged: () => {
              if (!GAME_MODE) pinned.update({ wanted: pinnedWanted(readOverlayLayout(db)) })
              notifyDataChanged()
            },
            arrange: () => overlay.open({ kind: 'arrange' }),
            endChat: () => pinned.endChat(),
            setPinnedInteractive: (on) => pinned.setInteractive(on),
            chatSeen: (friendId) => pinned.send({ kind: 'seen', friendId }),
            startChat: () => pinned.startChat()
          },
          discover: { refresh: refreshDiscoverNow },
          bigPicture: {
            set: (on) => {
              if (!mainWindow || mainWindow.isDestroyed()) return
              if (on && mainWindow.isMinimized()) mainWindow.restore()
              mainWindow.setFullScreen(on)
              if (on) mainWindow.focus()
            }
          },
          deck: GAME_MODE
            ? {
                returnToGame: async () => (await deckFocus?.toGame()) ?? false,
                keyboard: () => opener.openExternal('steam://open/keyboard')
              }
            : undefined,
          musicApp: createSpotifyOpener({ reg: winRegistry, openExternal: (u) => opener.openExternal(u) }),
          spotify: createSpotify({ http: storeFetch, store, cipher: electronCipher, openExternal: (u) => shell.openExternal(u), now: Date.now }),
          appVersion: app.isPackaged ? app.getVersion() : undefined
        }))),
        ipcMain
      )
      void startDiscord(store, (svc) => {
        if (ipcDeps) ipcDeps.discord = svc
      }).catch((e) => console.warn('Discord falhou', e))
      mainWindow = openMainWindow()
      if (app.isPackaged) dropOldDownloads(process.env, homedir()).catch(() => undefined)
      if (app.isPackaged && !LINUX) {
        moveLoginItem(winRegistry, loginPath, STARTUP_FLAG, {
          remove: (name) => app.setLoginItemSettings({ openAtLogin: false, name, path: loginPath, args: [STARTUP_FLAG] }),
          enable: () => loginItem.set(true)
        }).catch((e) => console.warn('Iniciar com o Windows: não foi possível passar para o nome novo', e))
      }
      // o ícone junto ao relógio fica sempre enquanto a app corre
      try {
        if (!GAME_MODE) ensureTray()
        // aberto pelo Windows ao ligar o PC: fica em segundo plano
        if ((process.argv.includes(STARTUP_FLAG) && !opensBig()) || startGame !== null) mainWindow.hide()
      } catch (err) {
        console.warn('Ícone de segundo plano falhou', err)
      }
      if (app.isPackaged && !LINUX) {
        desktop = createWindowsDesktop({
          db, reg: winRegistry, exe: loginPath,
          games: () => cards(db),
          window: () => mainWindow,
          play: (gameId) => void playFromWindows(gameId),
          trayChanged: setTrayMenu
        })
        desktop.refresh()
        applyLinks()
        applyQuickSearch()
        nativeTheme.on('updated', windowsLookChanged)
        systemPreferences.on('accent-color-changed', windowsLookChanged)
      }
      if (startGame !== null) void playFromWindows(startGame)
      const link = LINUX ? null : linkFromArgs(process.argv)
      if (link) openLink(link)
      // o atalho do overlay fica ativo enquanto a app estiver aberta, mesmo com a janela fechada a meio de um jogo
      if (GAME_MODE) {
        // no Modo de Jogo não há atalhos globais nem widgets fixos: dois botões do comando abrem e fecham o overlay
        let padCombo = readPadCombo(db)
        onPadComboChange = () => { padCombo = readPadCombo(db) }
        const inFront = (): boolean => !!mainWindow && !mainWindow.isDestroyed() && mainWindow.isFocused()
        const stop = watchPadCombo(() => { if (!inFront()) overlay.toggle() }, {
          combo: () => padCombo,
          log: console.warn,
          // manter os botões carregados troca entre o jogo e o Ourox
          onHold: () => {
            if (!deckFocus) return
            if (inFront()) { void deckFocus.toGame(); return }
            if (!mainWindow || mainWindow.isDestroyed()) return
            overlay.hide()
            void deckFocus.toOurox(xid(mainWindow.getNativeWindowHandle())).then((ok) => { if (!ok) console.warn('Ourox: não foi possível passar para a frente do jogo') })
          }
        })
        openRootProps(ROOT_DISPLAY).then((props) => {
          const focus = createDeckFocus(props, { own: ownAppId(process.env) })
          deckFocus = focus
          // o gamescope demora um instante a dizer quem ficou à frente
          const learn = (): void => { setTimeout(() => { if (inFront()) focus.learnOwn() }, 1000) }
          mainWindow?.on('focus', learn)
          learn()
        }).catch((e) => console.warn('Troca entre o jogo e o Ourox indisponível', e))
        app.on('will-quit', () => { stop(); deckFocus?.stop(); overlay.destroy() })
      } else {
        hotkey = overlayHotkey(overlay, readOverlayHotkey(db))
        const layout = readOverlayLayout(db)
        chatKey = chatHotkey(startChat, layout.chatHotkey)
        pinned.update({ wanted: pinnedWanted(layout) })
        if (!LINUX) {
          pet = createPet({
            preload: join(__dirname, '../preload/index.js'),
            settings: () => readPet(db),
            save: savePetFrom,
            alive: () => !quitting && !needsWindow(mainWindow),
            isOpen: (id) => isPetOpen(db, id),
            openSettings: () => tellApp({ kind: 'open-pet' }),
            widgets: () => pinned.widgets()
          })
        }
      }
      // em Linux só o AppImage se sabe atualizar (troca o seu próprio ficheiro)
      const appImage = process.env['APPIMAGE']
      if (!LINUX || appImage) void startUpdates(app.isPackaged, () => notifyDataChanged('atualizacao'))
      if (LINUX && app.isPackaged) {
        ensureShortcut({ appImage, home: homedir(), icon: join(process.resourcesPath, 'tray.png') })
          .catch((e) => console.warn('Atalho do Ourox: não foi possível criar', e))
      }
    })
    .catch((e) => {
      dialog.showErrorBox('Ourox', `Não foi possível arrancar a aplicação.\n\n${String(e)}`)
      app.quit()
    })
  // com um jogo a ser vigiado a app fica viva sem janela e sai quando a recolha final acabar
  app.on('window-all-closed', () => {
    if (shouldQuitOnAllClosed({ watcherActive: watcher?.hasActive() ?? false, pendingCloseSyncs })) app.quit()
  })
  app.on('will-quit', () => { globalShortcut.unregisterAll(); mediaBridge.stop(); closeProcessShell() })
  app.on('before-quit', () => {
    quitting = true
    pet?.destroy()
    // sessões ainda abertas (a app termina antes do jogo) não ficam órfãs
    if (db) repo.endOpenSessions(db, Math.floor(Date.now() / 1000))
  })
}
