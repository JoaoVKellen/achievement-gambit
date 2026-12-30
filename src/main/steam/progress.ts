import { posix, win32 } from 'node:path'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { FileSystem } from '../platform/types'
import type { SteamApi } from './api'

/**
 * Progresso das conquistas por fazer (ex.: 37 de 50). A lista da API não o traz, por isso junta-se:
 * - o que cada barra mede, no ficheiro que a Steam guarda no PC (appcache/stats/UserGameStatsSchema_<app>.bin);
 * - os valores do jogador, da API oficial, ou do ficheiro ao lado se ela não responder.
 * Os ficheiros são do cliente da Steam e só se leem.
 */

export type Kv = { [key: string]: Kv | string | number }
export const isMap = (v: unknown): v is Kv => typeof v === 'object' && v !== null

/** KeyValues binário da Valve. Um ficheiro cortado ou estranho lança. */
export function parseKeyValues(buf: Buffer): Kv {
  let i = 0
  const text = (): string => {
    const end = buf.indexOf(0, i)
    if (end < 0) throw new Error('texto por acabar')
    const s = buf.toString('utf8', i, end)
    i = end + 1
    return s
  }
  const map = (depth: number): Kv => {
    if (depth > 32) throw new Error('demasiados níveis')
    const out: Kv = Object.create(null)
    for (;;) {
      const type = buf.readUInt8(i++)
      if (type === 8 || type === 11) return out
      const key = text()
      if (type === 0) out[key] = map(depth + 1)
      else if (type === 1) out[key] = text()
      else if (type === 2 || type === 4 || type === 6) { out[key] = buf.readInt32LE(i); i += 4 }
      else if (type === 3) { out[key] = buf.readFloatLE(i); i += 4 }
      else if (type === 7) { out[key] = Number(buf.readBigUInt64LE(i)); i += 8 }
      else if (type === 10) { out[key] = Number(buf.readBigInt64LE(i)); i += 8 }
      else throw new Error(`tipo ${type}`)
    }
  }
  return map(0)
}

export interface Bar { apiName: string; stat: string; total: number }
export interface BarSchema {
  bars: Bar[]
  /** número da estatística no ficheiro do jogador → nome e se tem casas decimais */
  stats: Map<string, { name: string; float: boolean }>
}

/** As conquistas deste jogo que têm barra, e a estatística que cada uma segue. */
export function readBars(buf: Buffer, appId: number): BarSchema {
  const app = parseKeyValues(buf)[String(appId)]
  const list = isMap(app) && isMap(app.stats) ? app.stats : {}
  const bars: Bar[] = []
  const stats: BarSchema['stats'] = new Map()
  for (const [id, s] of Object.entries(list)) {
    if (!isMap(s)) continue
    if (!isMap(s.bits)) {
      if (typeof s.name === 'string') stats.set(id, { name: s.name, float: /^(2|3|FLOAT|AVGRATE)$/i.test(String(s.type_int ?? s.type)) })
      continue
    }
    for (const a of Object.values(s.bits)) {
      if (!isMap(a) || typeof a.name !== 'string' || !isMap(a.progress) || !isMap(a.progress.value)) continue
      const { operation, operand1 } = a.progress.value
      const total = Number(a.progress.max_val)
      // uma barra até 1 é só "feita ou por fazer"
      if (operation === 'statvalue' && typeof operand1 === 'string' && total > 1) bars.push({ apiName: a.name, stat: operand1, total })
    }
  }
  return { bars, stats }
}

/** Os valores que a Steam guardou no PC da última vez, por nome da estatística. */
export function readLocalStats(buf: Buffer, stats: BarSchema['stats']): Map<string, number> {
  const root = parseKeyValues(buf)
  const cache = isMap(root.cache) ? root.cache : root
  const out = new Map<string, number>()
  for (const [id, s] of stats) {
    const entry = cache[id]
    const data = isMap(entry) ? entry.data : undefined
    if (typeof data !== 'number') continue
    if (s.float && Number.isInteger(data)) {
      // decimal guardado nos 32 bits de um inteiro
      const b = Buffer.alloc(4)
      b.writeInt32LE(data | 0)
      out.set(s.name, b.readFloatLE())
    } else out.set(s.name, data)
  }
  return out
}

const STEAM_ID_BASE = 76561197960265728n

/** Um ficheiro de estatísticas que a Steam guarda no PC; null se não existir. */
async function statsFile(fs: FileSystem, path: string, name: string): Promise<Buffer | null> {
  const file = (path.startsWith('/') ? posix : win32).join(path, 'appcache', 'stats', name)
  if (!fs.readBinary || !(await fs.exists(file))) return null
  return Buffer.from(await fs.readBinary(file), 'latin1')
}
/** O que cada estatística e conquista do jogo é. */
export const schemaFile = (fs: FileSystem, path: string, appId: number): Promise<Buffer | null> => statsFile(fs, path, `UserGameStatsSchema_${appId}.bin`)
/** O que este jogador já fez no jogo. */
export const playerFile = (fs: FileSystem, path: string, steamId: string, appId: number): Promise<Buffer | null> =>
  statsFile(fs, path, `UserGameStats_${BigInt(steamId) - STEAM_ID_BASE}_${appId}.bin`)

export interface ProgressDeps {
  db: Db
  fs: FileSystem
  /** pasta da Steam */
  path: string
  steamId: string
  api?: Pick<SteamApi, 'userStats'>
  now: number
  log(m: string): void
}

/** Uma conquista seguida que avançou, para a ilha mostrar. */
export interface ProgressStep { name: string; iconUrl: string | null; current: number; total: number }

/** De onde veio a última leitura do jogo: 'api:<segundos>' ou 'pc:<segundos>'. */
export const progressKey = (appId: number): string => `steam_progress_${appId}`

const round = (n: number): number => Math.round(n * 10) / 10

/** Lê e guarda o progresso de um jogo da Steam; devolve as seguidas que avançaram. Nunca lança. */
export async function syncSteamProgress(d: ProgressDeps, gameId: number, appId: number): Promise<ProgressStep[]> {
  try {
    const raw = await schemaFile(d.fs, d.path, appId)
    if (!raw) return []
    const schema = readBars(raw, appId)
    if (schema.bars.length === 0) {
      repo.setSyncState(d.db, progressKey(appId), `api:${d.now}`)
      return []
    }
    const fresh = (await d.api?.userStats?.(d.steamId, appId).catch(() => null)) ?? null
    let local = new Map<string, number>()
    try {
      const mine = await playerFile(d.fs, d.path, d.steamId, appId)
      if (mine) local = readLocalStats(mine, schema.stats)
    } catch (e) {
      d.log(`Steam: valores do jogo ${appId} no PC ilegíveis: ${String(e)}`)
    }
    // sem resposta da API, um valor antigo do PC não apaga o que já se sabia
    if (!fresh && (local.size === 0 || repo.getSyncState(d.db, progressKey(appId))?.startsWith('api:'))) return []
    return save(d, gameId, appId, schema.bars, (stat) => fresh?.[stat] ?? local.get(stat) ?? 0, fresh ? 'api' : 'pc')
  } catch (e) {
    d.log(`Steam: progresso do jogo ${appId} falhou: ${String(e)}`)
    return []
  }
}

function save(d: ProgressDeps, gameId: number, appId: number, bars: Bar[], value: (stat: string) => number, source: 'api' | 'pc'): ProgressStep[] {
  const { db } = d
  const find = db.prepare(
    `SELECT a.id, a.name, a.icon_url AS iconUrl, p.current, u.achievement_id AS done, f.achievement_id AS followed
     FROM achievements a LEFT JOIN achievement_progress p ON p.achievement_id = a.id
     LEFT JOIN unlocks u ON u.achievement_id = a.id LEFT JOIN followed_achievements f ON f.achievement_id = a.id
     WHERE a.game_id = ? AND a.origin = 'platform' AND a.platform = 'steam' AND a.api_name = ?`
  )
  const put = db.prepare(
    `INSERT INTO achievement_progress (achievement_id, current, total) VALUES (?, ?, ?)
     ON CONFLICT(achievement_id) DO UPDATE SET current = excluded.current, total = excluded.total`
  )
  const steps: ProgressStep[] = []
  db.transaction(() => {
    for (const b of bars) {
      const a = find.get(gameId, b.apiName) as { id: number; name: string; iconUrl: string | null; current: number | null; done: number | null; followed: number | null } | undefined
      if (!a) continue
      const current = round(Math.min(b.total, Math.max(0, value(b.stat))))
      put.run(a.id, current, round(b.total))
      // a primeira leitura não é um avanço
      if (a.followed !== null && a.done === null && a.current !== null && current > a.current && current < b.total) {
        steps.push({ name: a.name, iconUrl: a.iconUrl, current, total: round(b.total) })
      }
    }
    repo.setSyncState(db, progressKey(appId), `${source}:${d.now}`)
  })()
  return steps
}
