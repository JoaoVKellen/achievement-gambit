import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { evaluateAppAchievements, type GameStats } from '../xp/appAchievements'
import { evaluateBadges, longestStreakDays } from '../xp/badges'
import { refreshItems } from '../pet/unlocks'
import { refreshTags } from '../xp/tags'
import { levelFromXp, playtimeXp, xpFor } from '../xp/rules'
import { levelTitlesFor } from '../../shared/profileLook'
import { challengesXp, refreshChallenges } from '../challenges'
import {
  SteamKeyError,
  SteamOfflineError,
  SteamPrivateProfileError,
  type SteamApi
} from './api'

export type SyncReport = { newUnlocks: number; errors: string[] }

const SCHEMA_MAX_AGE_S = 7 * 86400
const REGRESSO_S = 182 * 86400

function errorCode(e: unknown): string {
  if (e instanceof SteamPrivateProfileError) return 'perfil-privado'
  if (e instanceof SteamKeyError) return 'chave'
  if (e instanceof SteamOfflineError) return 'offline'
  return 'erro'
}

function hasUnlock(db: Db, achievementId: number): boolean {
  return db.prepare('SELECT 1 FROM unlocks WHERE achievement_id = ?').get(achievementId) !== undefined
}

/** Chaves inválidas vindas de playerAchievements: valem para todos os jogos. */
const globalKeyErrors = new WeakSet<Error>()

/** Recolhe um jogo. Todos os pedidos antes de qualquer escrita (falha = nada gravado). */
async function syncApp(
  db: Db,
  api: SteamApi,
  steamId: string,
  appId: number,
  gameId: number,
  now: number
): Promise<number> {
  let player
  try {
    player = await api.playerAchievements(steamId, appId)
  } catch (e) {
    if (e instanceof SteamKeyError) globalKeyErrors.add(e)
    throw e
  }
  const stored = db
    .prepare("SELECT api_name AS apiName FROM achievements WHERE game_id = ? AND origin='platform' AND platform='steam' AND fallback=0")
    .all(gameId) as { apiName: string }[]
  const known = new Set(stored.map((s) => s.apiName))
  const last = Number(repo.getSyncState(db, `steam_schema_${appId}`) ?? 0)
  const needSchema =
    known.size === 0 || now - last > SCHEMA_MAX_AGE_S || player.some((p) => !known.has(p.apiName))

  const schema = needSchema ? await api.schema(appId) : null
  const pct = needSchema ? await api.globalPercentages(appId) : null

  let newUnlocks = 0
  db.transaction(() => {
    const ids = new Map<string, number>()
    if (schema && pct) {
      for (const s of schema) {
        const rarity = pct[s.apiName] ?? null
        ids.set(
          s.apiName,
          repo.upsertAchievement(db, {
            gameId,
            origin: 'platform',
            platform: 'steam',
            apiName: s.apiName,
            name: s.name,
            description: s.description || null,
            iconUrl: s.icon || null,
            rarityPct: rarity,
            xp: xpFor(rarity),
            hidden: s.hidden
          })
        )
      }
      repo.setSyncState(db, `steam_schema_${appId}`, String(now))
    } else {
      const rows = db
        .prepare("SELECT id, api_name AS apiName FROM achievements WHERE game_id = ? AND origin='platform' AND platform='steam' AND fallback=0")
        .all(gameId) as { id: number; apiName: string }[]
      for (const r of rows) ids.set(r.apiName, r.id)
    }
    for (const p of player) {
      const id = ids.get(p.apiName)
      if (id === undefined || !p.achieved) continue
      if (!hasUnlock(db, id)) newUnlocks++
      repo.unlock(db, id, p.unlockTime > 0 ? p.unlockTime : now)
    }
  })()
  return newUnlocks
}

export async function syncSteam(
  db: Db,
  api: SteamApi,
  steamId: string,
  opts: { appIds?: number[]; now: number; log?: (msg: string) => void }
): Promise<SyncReport> {
  const report: SyncReport = { newUnlocks: 0, errors: [] }
  const log = opts.log ?? ((m: string) => console.warn(m))
  const addError = (c: string): void => {
    if (!report.errors.includes(c)) report.errors.push(c)
  }
  const finish = (status: string): SyncReport => {
    repo.setSyncState(db, 'steam_status', status)
    return report
  }
  try {
    const owned = await api.ownedGames(steamId)
    const playtime = new Map<number, number>()
    db.transaction(() => {
      for (const o of owned) {
        playtime.set(o.appId, o.playtimeMinutes)
        if (repo.findGameIdByLink(db, 'steam', String(o.appId)) !== null) {
          repo.markInAccount(db, 'steam', String(o.appId))
          repo.setPlaytimeMinutes(db, 'steam', String(o.appId), o.playtimeMinutes)
          continue
        }
        const named = o.name.trim() !== ''
        const name = named ? o.name : `App ${o.appId}`
        const id =
          (named ? repo.findGameIdByName(db, name) : null) ??
          repo.upsertGame(db, {
            name,
            coverUrl: null,
            preferredPlatform: 'steam',
            exePath: null,
            installed: false
          })
        repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: String(o.appId), installDir: null })
        repo.markInAccount(db, 'steam', String(o.appId))
        repo.setPlaytimeMinutes(db, 'steam', String(o.appId), o.playtimeMinutes)
      }
      // jogos que saíram da conta (reembolso, licença retirada) deixam de contar como teus;
      // uma lista vazia pode ser só a privacidade da Steam, por isso aí não mexe em nada
      if (owned.length > 0) repo.clearMissingFromAccount(db, 'steam', new Set(owned.map((o) => String(o.appId))))
    })()

    const todo = new Set<number>()
    for (const o of owned) {
      if (o.playtimeMinutes > 0 && repo.getSyncState(db, `steam_playtime_${o.appId}`) !== String(o.playtimeMinutes)) {
        todo.add(o.appId)
      }
    }
    for (const a of opts.appIds ?? []) todo.add(a)

    let globalError: string | null = null
    for (const appId of todo) {
      const gameId = repo.findGameIdByLink(db, 'steam', String(appId))
      if (gameId === null) continue
      try {
        report.newUnlocks += await syncApp(db, api, steamId, appId, gameId, opts.now)
        const minutes = playtime.get(appId)
        if (minutes !== undefined) repo.setSyncState(db, `steam_playtime_${appId}`, String(minutes))
      } catch (e) {
        const code = errorCode(e)
        addError(code)
        if (code === 'erro') {
          log(`Steam: falha no jogo ${appId}: ${e instanceof Error ? e.message : String(e)}`)
        }
        // erros globais: parar o ciclo; os restantes seguem para o jogo seguinte
        if (
          (e instanceof SteamKeyError && globalKeyErrors.has(e)) ||
          (e instanceof SteamOfflineError && (e.kind === 'network' || e.kind === 'rate'))
        ) {
          globalError = code
          break
        }
      }
    }

    try {
      const s = await api.playerSummary(steamId)
      repo.saveProfile(db, { name: s.name || null, avatarUrl: s.avatarUrl || null, steamId })
    } catch {
      // perfil é opcional
    }
    if (globalError) return finish(globalError)
    repo.setSyncState(db, 'steam_last_sync', String(opts.now))
    return finish('ok')
  } catch (e) {
    const code = errorCode(e)
    addError(code)
    if (code === 'erro') log(`Steam: falha: ${e instanceof Error ? e.message : String(e)}`)
    return finish(code)
  }
}

function localDayKey(sec: number): string {
  const d = new Date(sec * 1000)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export interface GameStatsBundle {
  stats: GameStats
  /** datas locais das sessões fechadas */
  dayKeys: string[]
  /** quantas pausas longas (regresso) houve */
  regressoGaps: number
  totalSeconds: number
}

type AppAchievementRow = {
  id: number
  gameId: number
  apiName: string
  name: string
  xp: number
  platform: string | null
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  fallback: number
  unlockId: number | null
  progressCurrent: number | null
  progressTotal: number | null
}

type SessionSpan = { s: number; e: number }
type OfficialCount = { total: number; unlocked: number }

/** Junta as sessões fechadas (por ordem de início), as horas e as conquistas oficiais de um jogo. */
function statsFrom(sessions: SessionSpan[], total: number, off: OfficialCount): GameStatsBundle {
  const dayKeys = sessions.map((s) => localDayKey(s.s))

  let regressoGaps = 0
  let gapStart: number | null = null
  let gapBefore: number | null = null
  let maxEnd: number | null = null
  for (const s of sessions) {
    if (maxEnd !== null && s.s - maxEnd > REGRESSO_S) {
      regressoGaps++
      gapStart = s.s
      gapBefore = maxEnd
    }
    maxEnd = maxEnd === null ? s.e : Math.max(maxEnd, s.e)
  }

  return {
    stats: {
      firstSessionAt: sessions.length ? sessions[0].s : null,
      totalSeconds: total,
      official: { unlocked: off.unlocked, total: off.total },
      lastSessionBefore: gapBefore,
      sessionStart: gapStart
    },
    dayKeys,
    regressoGaps,
    totalSeconds: total
  }
}

/** Estatísticas de um jogo para as conquistas da app (partilhado com as vistas da interface). */
export function buildGameStats(db: Db, gameId: number): GameStatsBundle {
  const sessions = db
    .prepare('SELECT started_at AS s, ended_at AS e FROM sessions WHERE game_id = ? AND ended_at IS NOT NULL ORDER BY started_at')
    .all(gameId) as SessionSpan[]
  // horas oficiais da loja ou medidas pela app (o maior valor)
  const total = repo.playTime(db, gameId).seconds
  const off = db
    .prepare(
      `SELECT COUNT(*) AS total, COUNT(u.achievement_id) AS unlocked
       FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
       WHERE a.game_id = ? AND a.origin = 'platform' AND a.fallback = 0`
    )
    .get(gameId) as OfficialCount
  return statsFrom(sessions, total, off)
}

/**
 * O mesmo que buildGameStats, para todos os jogos com três leituras no total
 * (antes eram três por jogo: com 600 jogos, 1800 leituras em cada recálculo).
 */
export function buildAllGameStats(db: Db): (gameId: number) => GameStatsBundle {
  const sessions = new Map<number, SessionSpan[]>()
  for (const r of db
    .prepare('SELECT game_id AS id, started_at AS s, ended_at AS e FROM sessions WHERE ended_at IS NOT NULL ORDER BY game_id, started_at')
    .all() as (SessionSpan & { id: number })[]) {
    const list = sessions.get(r.id)
    if (list) list.push({ s: r.s, e: r.e })
    else sessions.set(r.id, [{ s: r.s, e: r.e }])
  }
  const times = repo.playTimes(db)
  const official = new Map(
    (
      db
        .prepare(
          `SELECT a.game_id AS id, COUNT(*) AS total, COUNT(u.achievement_id) AS unlocked
           FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.origin = 'platform' AND a.fallback = 0 GROUP BY a.game_id`
        )
        .all() as (OfficialCount & { id: number })[]
    ).map((r) => [r.id, r])
  )
  return (gameId) =>
    statsFrom(sessions.get(gameId) ?? [], times.get(gameId)?.seconds ?? 0, official.get(gameId) ?? { total: 0, unlocked: 0 })
}

/** Recalcula conquistas da app, distintivos, título e XP total. Idempotente. */
export function recomputeProgress(db: Db, nowSec: number): void {
  db.transaction(() => {
    let regressoGaps = 0
    const dayKeys: string[] = []
    let totalSecondsAll = 0

    const statsOf = buildAllGameStats(db)
    // conquistas da app já guardadas: só se escreve o que mudou (antes, cada recálculo reescrevia todas)
    const saved = new Map<string, AppAchievementRow>()
    for (const r of db
      .prepare(
        `SELECT a.id, a.game_id AS gameId, a.api_name AS apiName, a.name, a.xp, a.platform, a.description,
                a.icon_url AS iconUrl, a.rarity_pct AS rarityPct, a.fallback, u.achievement_id AS unlockId,
                u.progress_current AS progressCurrent, u.progress_total AS progressTotal
         FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id WHERE a.origin = 'app'`
      )
      .all() as AppAchievementRow[])
      saved.set(`${r.gameId}\u0000${r.apiName}`, r)

    for (const { id: gameId } of db.prepare('SELECT id FROM games').all() as { id: number }[]) {
      const bundle = statsOf(gameId)
      const stats = bundle.stats
      regressoGaps += bundle.regressoGaps
      dayKeys.push(...bundle.dayKeys)
      totalSecondsAll += bundle.totalSeconds

      for (const r of evaluateAppAchievements(stats)) {
        const old = saved.get(`${gameId}\u0000${r.id}`)
        const same =
          old !== undefined &&
          old.name === r.name &&
          old.xp === r.xp &&
          old.platform === null &&
          old.description === null &&
          old.iconUrl === null &&
          old.rarityPct === null &&
          old.fallback === 0
        const id = same
          ? old.id
          : repo.upsertAchievement(db, {
              gameId,
              origin: 'app',
              platform: null,
              apiName: r.id,
              name: r.name,
              description: null,
              iconUrl: null,
              rarityPct: null,
              xp: r.xp
            })
        if (!r.unlocked) continue
        const progressChanged =
          r.progress !== null && (old?.progressCurrent !== r.progress.current || old?.progressTotal !== r.progress.total)
        if (!old || old.unlockId === null || progressChanged) repo.unlock(db, id, nowSec, r.progress ?? undefined)
      }
    }

    const completed = (
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM (
             SELECT a.game_id FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id
             WHERE a.origin = 'platform' AND a.fallback = 0
             GROUP BY a.game_id HAVING COUNT(*) > 0 AND COUNT(u.achievement_id) = COUNT(*))`
        )
        .get() as { n: number }
    ).n
    const platforms = (
      db
        .prepare(
          `SELECT COUNT(DISTINCT a.platform) AS n FROM achievements a JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.origin = 'platform' AND a.platform IS NOT NULL`
        )
        .get() as { n: number }
    ).n
    const legendary = (
      db
        .prepare(
          `SELECT COUNT(*) AS n FROM achievements a JOIN unlocks u ON u.achievement_id = a.id
           WHERE a.rarity_pct IS NOT NULL AND a.rarity_pct < 1`
        )
        .get() as { n: number }
    ).n

    const badges = evaluateBadges({
      completedGames: completed,
      platformsWithAchievements: platforms,
      legendaryCount: legendary,
      longestStreakDays: longestStreakDays(dayKeys),
      returns: regressoGaps
    })
    for (const b of badges) repo.setBadge(db, b.id, b.tier, b.progress.current)

    const unlockedXp = (
      db
        .prepare('SELECT COALESCE(SUM(a.xp), 0) AS n FROM achievements a JOIN unlocks u ON u.achievement_id = a.id')
        .get() as { n: number }
    ).n
    // desafios do Início: cria os da semana e do mês que faltam e soma o XP dos cumpridos
    refreshChallenges(db, nowSec)
    const patch: Partial<repo.Profile> = { xpTotal: unlockedXp + playtimeXp(totalSecondsAll) + challengesXp(db) }
    // os distintivos saíram da app: o título automático é o do marco de nível mais alto
    const titles = levelTitlesFor(levelFromXp(patch.xpTotal as number).level).slice(-1).reverse()
    // atribui o título automático uma só vez, e nunca depois de o utilizador ter escolhido (nem null)
    if (
      repo.getProfile(db).title === null &&
      titles.length > 0 &&
      repo.getSyncState(db, 'title_auto') !== '1' &&
      repo.getSyncState(db, 'title_chosen') !== '1'
    ) {
      patch.title = titles[0]
      repo.setSyncState(db, 'title_auto', '1')
    }
    repo.saveProfile(db, patch)
    refreshTags(db)
    refreshItems(db)
  })()
}
