import { app, BrowserWindow } from 'electron'
import { join } from 'path'
import { openDatabase, type Db } from './db/database'
import * as repo from './db/repo'
import { runSyncCycle, syncAfterClose, type SteamAccess } from './cycle'
import { SessionWatcher, psListProcesses } from './launch/sessions'
import { detectEa } from './platform/ea'
import { detectEpic } from './platform/epic'
import { detectGog } from './platform/gog'
import { nodeFileSystem } from './platform/nodeFileSystem'
import { detectSteam, steamPath } from './platform/steam'
import { detectUbisoft } from './platform/ubisoft'
import { winRegistry } from './platform/winRegistry'
import { electronCipher, fileSecretStore, loadSteamKey } from './secrets'
import { detectSteamId } from './steam/account'
import { createSteamApi } from './steam/api'

const SYNC_INTERVAL_MS = 6 * 60 * 60 * 1000
const WATCH_INTERVAL_MS = 5000

let db: Db
let watcher: SessionWatcher

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Achievement Gambit',
    webPreferences: { preload: join(__dirname, '../preload/index.js') }
  })
  if (process.env['ELECTRON_RENDERER_URL']) win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

/** Chave e SteamID são lidos a cada ciclo (a chave pode ser guardada depois do arranque). */
async function resolveSteam(): Promise<SteamAccess | null> {
  try {
    const key = loadSteamKey(fileSecretStore(app.getPath('userData')), electronCipher)
    const path = await steamPath(winRegistry)
    if (!key || !path) return null
    const steamId = await detectSteamId(nodeFileSystem, path)
    return steamId ? { api: createSteamApi(key, fetch), steamId } : null
  } catch (e) {
    console.warn('Steam: não foi possível preparar a recolha', e)
    return null
  }
}

async function cycle(): Promise<void> {
  await runSyncCycle({
    db,
    detectors: [detectSteam, detectEpic, detectUbisoft, detectGog, detectEa],
    fs: nodeFileSystem,
    reg: winRegistry,
    log: console.warn,
    now: Date.now,
    steam: await resolveSteam()
  })
}

function startBackground(): void {
  let syncing = false
  const guardedCycle = async (): Promise<void> => {
    if (syncing) return
    syncing = true
    try {
      await cycle()
    } catch (e) {
      console.warn('Ciclo de recolha falhou', e)
    } finally {
      syncing = false
    }
  }
  void guardedCycle()
  setInterval(() => void guardedCycle(), SYNC_INTERVAL_MS)

  watcher = new SessionWatcher({
    listProcesses: psListProcesses,
    now: Date.now,
    db,
    onGameClosed: (gameId) => {
      void (async () => {
        try {
          await syncAfterClose({ db, now: Date.now, steam: await resolveSteam() }, gameId)
        } catch (e) {
          console.warn('Recolha ao fechar o jogo falhou', e)
        }
      })()
    }
  })
  // powershell é caro: nunca sobrepor ticks
  let ticking = false
  setInterval(() => {
    if (ticking) return
    ticking = true
    void watcher.tick().finally(() => {
      ticking = false
    })
  }, WATCH_INTERVAL_MS)
}

app.whenReady().then(() => {
  db = openDatabase(join(app.getPath('userData'), 'gambit.db'))
  repo.closeOrphanSessions(db)
  createWindow()
  startBackground()
})
app.on('window-all-closed', () => app.quit())
