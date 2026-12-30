import type { AccountId, AccountStatus, AccountView } from '../../shared/api'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Cipher, SecretStore } from '../secrets'
import { clearCredentials, loadCredentials, saveCredentials } from './credentials'
import { readNow } from './due'
import { xpFor } from '../xp/rules'
import { AccountExpiredError, AccountOfflineError, type AccountAchievement, type AccountGame, type AccountProvider, type Credentials, type Fetch, type ProviderCache } from './types'

export interface AccountDeps {
  db: Db
  store: SecretStore
  cipher: Cipher
  http: Fetch
  /** segundos */
  nowSec: () => number
  log: (msg: string) => void
}

const key = (id: AccountId, k: string): string => `account_${id}_${k}`
const STATUSES: AccountStatus[] = ['desligado', 'ligado', 'expirada', 'erro']

export function accountView(db: Db, id: AccountId, hasCredentials: boolean): AccountView {
  const s = repo.getSyncState(db, key(id, 'status'))
  const status: AccountStatus = !hasCredentials
    ? s === 'expirada' ? 'expirada' : 'desligado'
    : STATUSES.includes(s as AccountStatus) ? (s as AccountStatus) : 'ligado'
  const count = repo.getSyncState(db, key(id, 'count'))
  return {
    id,
    status,
    userName: status === 'desligado' ? null : repo.getSyncState(db, key(id, 'name')),
    gameCount: count !== null && status !== 'desligado' ? Number(count) : null
  }
}

/** Junta os jogos da conta à biblioteca (por identificador da loja, depois pelo nome normalizado). */
export function mergeAccountGames(db: Db, provider: AccountProvider, games: AccountGame[]): void {
  const platform = provider.platform
  db.transaction(() => {
    const seen = new Set<string>()
    for (const g of games) {
      seen.add(g.platformGameId)
      let id = repo.findGameIdByLink(db, platform, g.platformGameId)
      if (id === null) {
        id =
          repo.findGameIdByName(db, g.name) ??
          repo.upsertGame(db, { name: g.name, coverUrl: g.coverUrl, preferredPlatform: platform, exePath: null, installed: false })
        repo.addPlatformLink(db, id, { platform, platformGameId: g.platformGameId, installDir: null })
      }
      repo.markInAccount(db, platform, g.platformGameId, g.subscription === true)
      if (g.playtimeMinutes !== null) repo.setPlaytimeMinutes(db, platform, g.platformGameId, g.playtimeMinutes)
      if (g.coverUrl) repo.setCoverIfMissing(db, id, g.coverUrl)
    }
    repo.clearMissingFromAccount(db, platform, seen)
  })()
}

/** Cache da loja guardada na tabela sync_state, com prefixo próprio. */
export function providerCache(db: Db, id: AccountId): ProviderCache {
  return {
    get: (k) => repo.getSyncState(db, key(id, `cache_${k}`)),
    set: (k, v) => repo.setSyncState(db, key(id, `cache_${k}`), v)
  }
}

/**
 * Cache que só grava no fim: as marcas "já vi este jogo" das conquistas só ficam guardadas depois
 * de as conquistas estarem na base de dados. Se algo falhar a meio, o próximo ciclo volta a pedir.
 */
export function stagedCache(base: ProviderCache): ProviderCache & { commit(): void } {
  const pending = new Map<string, string>()
  return {
    get: (k) => (pending.has(k) ? (pending.get(k) as string) : base.get(k)),
    set: (k, v) => void pending.set(k, v),
    commit: () => {
      for (const [k, v] of pending) base.set(k, v)
      pending.clear()
    }
  }
}

/** Grava as conquistas oficiais de uma conta. Devolve quantas foram desbloqueadas de novo. */
export function mergeAccountAchievements(
  db: Db,
  provider: AccountProvider,
  byGame: Map<string, AccountAchievement[]>,
  nowSec: number
): number {
  let added = 0
  db.transaction(() => {
    for (const [platformGameId, list] of byGame) {
      const gameId = repo.findGameIdByLink(db, provider.platform, platformGameId)
      if (gameId === null) continue
      // lojas sem ícones nem raridade (EA): aproveita os da lista da Steam do mesmo jogo, se existir
      const steamTwin = db
        .prepare("SELECT name, icon_url AS iconUrl, rarity_pct AS rarityPct FROM achievements WHERE game_id = ? AND fallback = 1")
        .all(gameId) as { name: string; iconUrl: string | null; rarityPct: number | null }[]
      const twin = new Map(steamTwin.map((t) => [t.name.trim().toLowerCase(), t]))
      const before = db.prepare(
        "SELECT icon_url AS iconUrl, rarity_pct AS rarityPct FROM achievements WHERE game_id = ? AND origin = 'platform' AND api_name = ?"
      )
      for (const raw of list) {
        const bare = raw.iconUrl === null && raw.rarityPct === null
        // sem a lista da Steam ao lado (já saiu), fica o ícone e a raridade que já tinha
        const t = bare
          ? twin.get(raw.name.trim().toLowerCase()) ?? (before.get(gameId, raw.apiName) as { iconUrl: string | null; rarityPct: number | null } | undefined)
          : undefined
        const a = t ? { ...raw, iconUrl: t.iconUrl, rarityPct: t.rarityPct } : raw
        const id = repo.upsertAchievement(db, {
          gameId,
          origin: 'platform',
          platform: provider.platform,
          apiName: a.apiName,
          name: a.name,
          description: a.description,
          iconUrl: a.iconUrl,
          rarityPct: a.rarityPct,
          xp: xpFor(a.rarityPct)
        })
        if (a.unlockedAt === null) continue
        if (db.prepare('SELECT 1 FROM unlocks WHERE achievement_id = ?').get(id) === undefined) added++
        repo.unlock(db, id, a.unlockedAt > 0 ? a.unlockedAt : nowSec)
      }
    }
  })()
  return added
}

async function fresh(provider: AccountProvider, c: Credentials, deps: AccountDeps): Promise<Credentials> {
  // renova um minuto antes de expirar
  if (c.expiresAt - 60 > deps.nowSec()) return c
  const next = await provider.refresh(c, deps.http, deps.nowSec())
  saveCredentials(provider.id, next, deps.store, deps.cipher)
  return next
}

const busy = new Map<AccountId, Promise<unknown>>()
/** Uma recolha de cada vez por loja: duas a renovar a mesma autorização ao mesmo tempo deitavam a ligação abaixo. */
function inTurn<T>(id: AccountId, job: () => Promise<T>): Promise<T> {
  const run = (busy.get(id) ?? Promise.resolve()).then(job)
  const settled = run.then(() => undefined, () => undefined)
  busy.set(id, settled)
  void settled.then(() => { if (busy.get(id) === settled) busy.delete(id) })
  return run
}

/**
 * Lê já as conquistas de um só jogo (durante o jogo e ao fechá-lo), sem esperar pelo ciclo de 6 h nem pela vez dele.
 * Devolve quantas são novas. Nunca lança; uma autorização recusada fica para o ciclo completo tratar.
 */
export async function syncAccountGame(provider: AccountProvider, deps: AccountDeps, platformGameId: string, live = false): Promise<number> {
  // durante o jogo não se espera por um ciclo completo desta loja: a leitura seguinte é daí a 2 minutos
  if (live && (busy.has(provider.id) || !provider.readsOneGame)) return 0
  if (!provider.readsOneGame) {
    await syncAccount(provider, deps)
    return 0
  }
  return inTurn(provider.id, async () => {
    const stored = loadCredentials(provider.id, deps.store, deps.cipher)
    if (!stored || !provider.achievements) return 0
    const http = provider.http ?? deps.http
    try {
      const c = await fresh(provider, stored, { ...deps, http })
      const staged = stagedCache(providerCache(deps.db, provider.id))
      const game: AccountGame = { platformGameId, name: platformGameId, coverUrl: null, playtimeMinutes: null }
      const byGame = await provider.achievements(c, http, readNow(staged, platformGameId), [game])
      const added = mergeAccountAchievements(deps.db, provider, byGame, deps.nowSec())
      staged.commit()
      return added
    } catch (e) {
      deps.log(`${provider.id}: conquistas do jogo por ler (${e instanceof Error ? e.message : String(e)})`)
      return 0
    }
  })
}

/** Recolhe a biblioteca de uma conta ligada. Nunca lança e nunca apaga jogos já conhecidos. */
export function syncAccount(provider: AccountProvider, deps: AccountDeps): Promise<AccountStatus> {
  return inTurn(provider.id, () => syncAccountNow(provider, deps))
}

async function syncAccountNow(provider: AccountProvider, deps: AccountDeps): Promise<AccountStatus> {
  const { db } = deps
  const set = (k: string, v: string): void => repo.setSyncState(db, key(provider.id, k), v)
  const stored = loadCredentials(provider.id, deps.store, deps.cipher)
  if (!stored) return accountView(db, provider.id, false).status
  const http = provider.http ?? deps.http
  try {
    const c = await fresh(provider, stored, { ...deps, http })
    const cache = providerCache(db, provider.id)
    const games = await provider.listGames(c, http, cache)
    mergeAccountGames(db, provider, games)
    if (provider.achievements) {
      try {
        const staged = stagedCache(cache)
        const byGame = await provider.achievements(c, http, staged, games)
        mergeAccountAchievements(db, provider, byGame, deps.nowSec())
        staged.commit()
      } catch (e) {
        // as conquistas falharem não estraga a biblioteca já recolhida
        if (e instanceof AccountExpiredError) throw e
        deps.log(`${provider.id}: conquistas indisponíveis (${e instanceof Error ? e.message : String(e)})`)
      }
    }
    set('count', String(games.length))
    set('status', 'ligado')
    set('last_sync', String(deps.nowSec()))
    return 'ligado'
  } catch (e) {
    if (e instanceof AccountExpiredError) {
      clearCredentials(provider.id, deps.store)
      set('status', 'expirada')
      return 'expirada'
    }
    if (e instanceof AccountOfflineError) {
      deps.log(`${provider.id}: sem ligação (${e.message})`)
      return accountView(db, provider.id, true).status
    }
    deps.log(`${provider.id}: falha na recolha: ${e instanceof Error ? e.message : String(e)}`)
    set('status', 'erro')
    return 'erro'
  }
}

/** Depois do login: troca o código pela autorização, guarda-a cifrada e vai buscar a biblioteca. */
export async function completeLogin(provider: AccountProvider, code: string, deps: AccountDeps): Promise<string> {
  const http = provider.http ?? deps.http
  const c = await provider.exchange(code, http, deps.nowSec())
  let name = provider.id.toUpperCase()
  try {
    name = await provider.userName(c, http)
  } catch (e) {
    deps.log(`${provider.id}: nome da conta indisponível (${String(e)})`)
  }
  saveCredentials(provider.id, c, deps.store, deps.cipher)
  repo.setSyncState(deps.db, key(provider.id, 'name'), name)
  repo.setSyncState(deps.db, key(provider.id, 'status'), 'ligado')
  await syncAccount(provider, deps)
  return name
}

/** Desligar: apaga a autorização; os jogos não instalados ficam marcados como "conta desligada". */
export function disconnect(provider: AccountProvider, deps: Pick<AccountDeps, 'db' | 'store'>): void {
  clearCredentials(provider.id, deps.store)
  repo.markAccountLost(deps.db, provider.platform)
  repo.setSyncState(deps.db, key(provider.id, 'status'), 'desligado')
}
