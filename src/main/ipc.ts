import type { Db } from './db/database'
import * as repo from './db/repo'
import { installTarget, launch, playTarget, type Opener } from './launch/launcher'
import { clearSteamKey, isValidSteamKeyFormat, loadSteamKey, saveSteamKey, type Cipher, type SecretStore } from './secrets'
import { SteamKeyError, SteamOfflineError, SteamPrivateProfileError, type SteamApi } from './steam/api'
import { allAchievementsView, currentBadges, gameView, homeView, libraryView, profileView, timelineView } from './views'
import { titlesFor } from './xp/badges'
import {
  INVOKE_METHODS,
  channelOf,
  type GambitApi,
  type InvokeMethod,
  type LaunchResult,
  type Platform,
  type SettingsView,
  type SetSteamKeyResult,
  type SteamStatus,
  type ThemeChoice
} from '../shared/api'

export interface IpcDeps {
  db: Db
  opener: Opener
  watcher: { watch(gameId: number, installDir: string): void }
  store: SecretStore
  cipher: Cipher
  createApi(key: string): SteamApi
  /** SteamID da conta local, ou null se não houver Steam/conta. */
  resolveSteamId(): Promise<string | null>
  triggerCycle(): Promise<void> | void
  applyTheme(source: 'system' | 'light' | 'dark'): void
  /** Avisa a interface de que os dados mudaram (tema, título, distintivos em destaque). */
  onChanged?(): void
  /** milissegundos */
  now(): number
}

export type Handlers = Omit<GambitApi, 'onDataChanged'>

const THEMES: ThemeChoice[] = ['sistema', 'claro', 'escuro']
const PLATFORMS: Platform[] = ['steam', 'epic', 'ea', 'ubisoft', 'gog', 'native']
const STATUSES: SteamStatus[] = ['ok', 'offline', 'perfil-privado', 'chave', 'erro', 'sem-chave', 'sem-conta']

export function themeSource(t: ThemeChoice): 'system' | 'light' | 'dark' {
  return t === 'claro' ? 'light' : t === 'escuro' ? 'dark' : 'system'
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

function requireId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id)) throw new Error('Identificador de jogo inválido')
  return id
}

function requirePlatform(p: unknown): Platform {
  if (typeof p !== 'string' || !PLATFORMS.includes(p as Platform)) throw new Error('Plataforma inválida')
  return p as Platform
}

export function createHandlers(deps: IpcDeps): Handlers {
  const { db } = deps

  const fireCycle = (): void => {
    try {
      void Promise.resolve(deps.triggerCycle()).catch((e) => console.warn('Ciclo falhou', e))
    } catch (e) {
      console.warn('Ciclo falhou', e)
    }
  }

  function savedTheme(): ThemeChoice {
    const t = repo.getSyncState(db, 'theme')
    return THEMES.includes(t as ThemeChoice) ? (t as ThemeChoice) : 'sistema'
  }

  async function runLaunch(
    gameId: unknown,
    platform: Platform | undefined,
    kind: 'play' | 'install'
  ): Promise<LaunchResult> {
    try {
      const id = requireId(gameId)
      const game = repo.listGames(db).find((g) => g.id === id)
      if (!game) return { ok: false, error: 'nao-encontrado' }
      const wanted = platform !== undefined ? requirePlatform(platform) : (game.preferredPlatform ?? game.platforms[0]?.platform)
      const link = game.platforms.find((p) => p.platform === wanted)
      if (!link) return { ok: false, error: 'nao-encontrado' }
      let target
      if (kind === 'play') {
        try {
          target = playTarget(link, game.exePath)
        } catch {
          return { ok: false, error: 'sem-executavel' }
        }
      } else {
        const uri = installTarget(link)
        if (uri === null) return { ok: false, error: 'sem-executavel' }
        target = { kind: 'uri' as const, value: uri }
      }
      try {
        await launch(target, deps.opener)
      } catch (e) {
        console.warn('Arranque falhou', e)
        return { ok: false, error: 'launcher' }
      }
      if (kind === 'play' && link.installDir) deps.watcher.watch(id, link.installDir)
      return { ok: true }
    } catch (e) {
      console.warn('Pedido de arranque inválido', e)
      return { ok: false, error: 'nao-encontrado' }
    }
  }

  return {
    getHome: async () => homeView(db),
    getLibrary: async (filter) => libraryView(db, filter ?? {}),
    getGame: async (id) => gameView(db, requireId(id)),
    getProfile: async () => profileView(db),
    getTimeline: async (limit) => timelineView(db, limit),
    getAllAchievements: async (filter) => allAchievementsView(db, filter ?? {}),

    play: (gameId, platform) => runLaunch(gameId, platform, 'play'),
    install: (gameId, platform) => runLaunch(gameId, platform, 'install'),

    async refresh() {
      await deps.triggerCycle()
    },

    async getSettings(): Promise<SettingsView> {
      const s = repo.getSyncState(db, 'steam_status')
      return {
        theme: savedTheme(),
        steamStatus: STATUSES.includes(s as SteamStatus) ? (s as SteamStatus) : 'sem-chave',
        steamErrors: parseStringArray(repo.getSyncState(db, 'steam_errors')),
        hasKey: loadSteamKey(deps.store, deps.cipher) !== null,
        steamName: repo.getProfile(db).name
      }
    },

    async setSteamKey(raw): Promise<SetSteamKeyResult> {
      const key = typeof raw === 'string' ? raw.trim() : ''
      if (!isValidSteamKeyFormat(key)) return { ok: false, error: 'formato' }
      try {
        saveSteamKey(key, deps.store, deps.cipher)
      } catch {
        return { ok: false, error: 'cifra' }
      }
      let steamId: string | null = null
      try {
        steamId = await deps.resolveSteamId()
      } catch {
        steamId = null
      }
      if (!steamId) {
        repo.setSyncState(db, 'steam_status', 'sem-conta')
        return { ok: false, error: 'sem-conta' }
      }
      try {
        const summary = await deps.createApi(key).playerSummary(steamId)
        repo.saveProfile(db, { name: summary.name || null, avatarUrl: summary.avatarUrl || null, steamId })
        fireCycle()
        return { ok: true, name: summary.name }
      } catch (e) {
        if (e instanceof SteamKeyError) {
          clearSteamKey(deps.store)
          repo.setSyncState(db, 'steam_status', 'chave')
          return { ok: false, error: 'chave' }
        }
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

    async setTheme(t) {
      if (!THEMES.includes(t)) throw new Error('Tema inválido')
      repo.setSyncState(db, 'theme', t)
      deps.applyTheme(themeSource(t))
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

    async setTitle(t) {
      if (t !== null && !titlesFor(currentBadges(db)).includes(t)) throw new Error('Título não disponível')
      repo.saveProfile(db, { title: t })
      repo.setSyncState(db, 'title_chosen', '1')
      deps.onChanged?.()
    }
  }
}

/** Liga os handlers aos canais 'gambit:<método>'. `ipc` é o ipcMain do Electron. */
export function registerIpc(
  handlers: Handlers,
  ipc: { handle(channel: string, fn: (e: unknown, ...args: unknown[]) => unknown): void }
): void {
  for (const m of INVOKE_METHODS) {
    const fn = handlers[m as InvokeMethod] as (...a: unknown[]) => unknown
    ipc.handle(channelOf(m), (_e, ...args: unknown[]) => fn(...args))
  }
}
