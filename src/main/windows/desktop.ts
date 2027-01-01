import { existsSync, mkdirSync, promises as fsp } from 'node:fs'
import { join, win32 } from 'node:path'
import { app, nativeImage, shell, type BrowserWindow, type MenuItemConstructorOptions } from 'electron'
import type { ActivityView, GameCard } from '../../shared/api'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { listExes } from '../launch/exeIndex'
import type { RegistryReader } from '../platform/types'
import { playArg, recentGames, shortcutNames, startMenuGames, taskbarProgress } from './games'
import { readStartGames, readWindows } from './settings'
import { freeName, gameIcon, syncStartMenu, type Link, type LinkStore } from './shortcuts'

export interface WindowsDeps {
  db: Db
  reg: RegistryReader
  /** o .exe que os atalhos abrem (na versão portátil, o que a pessoa abriu) */
  exe: string
  games(): GameCard[]
  window(): BrowserWindow | null
  play(gameId: number): void
  /** os jogos recentes do menu do ícone junto ao relógio mudaram */
  trayChanged(items: MenuItemConstructorOptions[]): void
}

/** muitas mudanças seguidas (uma recolha) dão uma só passagem */
const SETTLE_MS = 2000
const UNINSTALL = 'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall'

function readLink(path: string): Link | null {
  try {
    const l = shell.readShortcutLink(path)
    return { target: l.target, args: l.args ?? '', icon: l.icon ?? '' }
  } catch {
    return null
  }
}

/** Pasta "Ourox" do menu Iniciar. */
function startMenuStore(dir: string): LinkStore {
  const file = (name: string): string => join(dir, `${name}.lnk`)
  return {
    list: async () => (await fsp.readdir(dir).catch(() => [] as string[])).filter((f) => /\.lnk$/i.test(f)).map((f) => f.slice(0, -4)),
    read: (name) => readLink(file(name)),
    write: (name, l) => {
      mkdirSync(dir, { recursive: true })
      if (!writeLink(file(name), l)) throw new Error('O Windows recusou o atalho')
    },
    remove: (name) => fsp.rm(file(name), { force: true }),
    // só sai vazia
    dropIfEmpty: () => fsp.rmdir(dir).catch(() => undefined)
  }
}

const writeLink = (path: string, l: Link): boolean =>
  shell.writeShortcutLink(path, 'create', { target: l.target, args: l.args, icon: l.icon, iconIndex: 0, cwd: win32.dirname(l.target), description: 'Abrir pelo Ourox' })

/** Ponto dourado de 32 px, com a borda suave. */
function goldDot(): Electron.NativeImage {
  const n = 32, px = Buffer.alloc(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = Math.max(0, Math.min(1, 13.5 - Math.hypot(x - 15.5, y - 15.5)))
    // BGRA com a transparência já multiplicada
    px.set([0x3c, 0xb8, 0xf2, 0xff].map((c) => Math.round(c * a)), (y * n + x) * 4)
  }
  return nativeImage.createFromBitmap(px, { width: n, height: n })
}

export interface WindowsDesktop {
  /** as opções ou os jogos mudaram */
  refresh(): void
  /** o que está a instalar, a cada volta */
  progress(items: ActivityView[]): void
  /** conquistas novas: ponto dourado no ícone até a janela ser vista */
  news(): void
  seen(): void
  desktopShortcut(gameId: number): Promise<boolean>
}

export function createWindowsDesktop(deps: WindowsDeps): WindowsDesktop {
  const icons = new Map<string, Promise<string | null>>()
  const iconOf = async (g: GameCard): Promise<string> => {
    const row = repo.listGames(deps.db).find((x) => x.id === g.id)
    const dirs = row?.platforms.flatMap((p) => (p.installDir ? [p.installDir] : [])) ?? []
    const key = JSON.stringify([g.id, g.name, row?.exePath, dirs])
    let icon = icons.get(key)
    if (!icon) {
      icon = gameIcon({ name: g.name, exePath: row?.exePath ?? null, steamAppId: g.platforms.includes('steam') ? g.steamAppId : null, dirs }, {
        steamIcon: async (id) => (await deps.reg.values(`${UNINSTALL}\\Steam App ${id}`)).DisplayIcon || null,
        exes: (dir) => listExes(dir)
      }).catch(() => null)
      icons.set(key, icon)
    }
    return (await icon) ?? deps.exe
  }
  const linkOf = async (g: GameCard): Promise<Link> => ({ target: deps.exe, args: playArg(g.id), icon: await iconOf(g) })
  const store = startMenuStore(join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Ourox'))

  let lastRecent = '', lastStart = ''
  async function recent(cards: GameCard[], on: boolean): Promise<void> {
    const list = on ? await Promise.all(recentGames(cards).map(async (g) => ({ id: g.id, name: g.name, icon: await iconOf(g) }))) : []
    const key = JSON.stringify(list)
    if (key === lastRecent) return
    lastRecent = key
    deps.trayChanged(list.map((g) => ({ label: g.name.replace(/&/g, '&&'), click: () => deps.play(g.id) })))
    if (list.length === 0) { app.setJumpList(null); return }
    // o Windows não deixa voltar a pôr já o que a pessoa tirou da lista
    const removed = new Set(app.getJumpListSettings().removedItems.map((i) => i.args))
    const items = list.filter((g) => !removed.has(playArg(g.id))).map((g) => ({
      type: 'task' as const, title: g.name, description: `Jogar ${g.name}`.slice(0, 250), program: deps.exe, args: playArg(g.id), iconPath: g.icon, iconIndex: 0
    }))
    const r = app.setJumpList([{ type: 'custom', name: 'Jogos recentes', items }])
    // com os itens recentes do Windows desligados não há lista; ficam os do ícone junto ao relógio
    if (r !== 'ok') console.info(`Jogos recentes na barra de tarefas: ${r}`)
  }
  async function startMenu(cards: GameCard[]): Promise<void> {
    const games = startMenuGames(cards, readWindows(deps.db).startMenu, readStartGames(deps.db))
    const names = shortcutNames(games)
    const wanted = new Map<string, Link>()
    for (const g of games) wanted.set(names.get(g.id)!, await linkOf(g))
    const key = JSON.stringify([...wanted])
    if (key === lastStart) return
    await syncStartMenu(store, wanted)
    lastStart = key
  }

  let timer: NodeJS.Timeout | null = null
  let running: Promise<void> = Promise.resolve()
  const run = async (): Promise<void> => {
    try {
      const cards = deps.games()
      await recent(cards, readWindows(deps.db).recent)
      await startMenu(cards)
    } catch (e) {
      console.warn('Windows: atalhos por atualizar', e)
    }
  }

  let shown: ReturnType<typeof taskbarProgress> = null
  let dot = false
  const win = (): BrowserWindow | null => { const w = deps.window(); return w && !w.isDestroyed() ? w : null }
  const seen = (): void => {
    if (!dot) return
    dot = false
    win()?.setOverlayIcon(null, '')
  }
  return {
    refresh() {
      if (!readWindows(deps.db).progress) seen()
      if (timer) return
      timer = setTimeout(() => { timer = null; running = running.then(run) }, SETTLE_MS)
    },
    progress(items) {
      const next = readWindows(deps.db).progress ? taskbarProgress(items) : null
      if (next === shown) return
      shown = next
      if (next === 'sem-fim') win()?.setProgressBar(2, { mode: 'indeterminate' })
      else win()?.setProgressBar(next ?? -1)
    },
    news() {
      const w = win()
      if (!w || (w.isVisible() && w.isFocused()) || !readWindows(deps.db).progress) return
      dot = true
      w.setOverlayIcon(goldDot(), 'Conquistas novas')
    },
    seen,
    async desktopShortcut(gameId) {
      const g = deps.games().find((x) => x.id === gameId)
      if (!g) return false
      const path = (name: string): string => join(app.getPath('desktop'), `${name}.lnk`)
      const name = freeName(shortcutNames([g]).get(g.id)!, g.id, (n) => (existsSync(path(n)) ? readLink(path(n)) : undefined))
      return writeLink(path(name), await linkOf(g))
    }
  }
}
