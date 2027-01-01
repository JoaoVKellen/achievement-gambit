import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { FileSystem } from '../platform/types'
import { xpFor } from '../xp/rules'
import { isMap, parseKeyValues, playerFile, schemaFile, type Kv } from './progress'

/**
 * As conquistas que o cliente da Steam já tem registadas neste aparelho (appcache/stats). Serve quando não há chave
 * da Steam aqui, porque a conta está ligada no outro aparelho, e quando a API ainda não mostra uma acabada de fazer.
 * Os ficheiros são do cliente da Steam e só se leem.
 */
export interface LocalUnlock { apiName: string; at: number }
interface LocalAchievement { apiName: string; name: string; description: string | null; iconUrl: string | null; hidden: boolean }

const entry = (kv: Kv, name: string): Kv | string | number | undefined => kv[name] ?? Object.entries(kv).find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1]
const text = (v: unknown): string => {
  const s = isMap(v) ? v.portuguese || v.english : v
  return typeof s === 'string' ? s.trim() : ''
}

/** Cada conquista é um bit de uma estatística: estatística → bit → conquista. */
function bitsOf(schema: Buffer, appId: number): [stat: string, bit: number, a: Kv & { name: string }][] {
  const app = parseKeyValues(schema)[String(appId)]
  const out: [string, number, Kv & { name: string }][] = []
  for (const [stat, s] of Object.entries(isMap(app) && isMap(app.stats) ? app.stats : {})) {
    if (!isMap(s) || !isMap(s.bits)) continue
    for (const [bit, a] of Object.entries(s.bits)) if (isMap(a) && typeof a.name === 'string') out.push([stat, Number(bit), a as Kv & { name: string }])
  }
  return out
}

export function readLocalList(schema: Buffer, appId: number): LocalAchievement[] {
  return bitsOf(schema, appId).map(([, , a]) => {
    const d = isMap(a.display) ? a.display : {}
    const icon = typeof d.icon === 'string' && /^[0-9a-f]{40}(\.jpg)?$/.test(d.icon) ? d.icon.replace(/\.jpg$/, '') : null
    return {
      apiName: a.name,
      name: text(d.name) || a.name,
      description: text(d.desc) || null,
      iconUrl: icon && `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${appId}/${icon}.jpg`,
      hidden: Number(d.hidden) === 1
    }
  })
}

/** As já feitas, com a hora. Sem hora não contam: não se sabe se são de agora ou de há anos. */
export function readLocalUnlocks(schema: Buffer, player: Buffer, appId: number): LocalUnlock[] {
  const root = parseKeyValues(player)
  const cache = isMap(root.cache) ? root.cache : root
  const out: LocalUnlock[] = []
  for (const [stat, bit, a] of bitsOf(schema, appId)) {
    const s = cache[stat]
    if (!isMap(s) || typeof s.data !== 'number' || ((s.data >>> bit) & 1) === 0) continue
    const times = entry(s, 'AchievementTimes')
    const at = isMap(times) ? Number(times[String(bit)]) : 0
    if (at > 0) out.push({ apiName: a.name, at })
  }
  return out
}

export interface LocalDeps {
  db: Db
  fs: FileSystem
  /** pasta da Steam */
  path: string
  steamId: string
  /** percentagens da Steam (pedido sem chave) */
  rarity(appId: number): Promise<Record<string, number>>
  now: number
  log(m: string): void
}

/** Junta as conquistas deste jogo que a Steam já registou aqui. Devolve quantas são novas. Nunca lança. */
export async function syncLocalUnlocks(d: LocalDeps, gameId: number, appId: number): Promise<number> {
  try {
    const player = await playerFile(d.fs, d.path, d.steamId, appId)
    const schema = player && (await schemaFile(d.fs, d.path, appId))
    if (!player || !schema) return 0
    const unlocks = readLocalUnlocks(schema, player, appId)
    if (unlocks.length === 0) return 0
    const known = d.db.prepare(
      "SELECT a.api_name AS apiName, a.id, u.achievement_id AS done FROM achievements a LEFT JOIN unlocks u ON u.achievement_id = a.id WHERE a.game_id = ? AND a.origin = 'platform' AND a.platform = 'steam' AND a.fallback = 0"
    )
    type Row = { apiName: string; id: number; done: number | null }
    let rows = known.all(gameId) as Row[]
    const add = (list: LocalAchievement[], pct: Record<string, number>): void => d.db.transaction(() => {
      for (const a of list) {
        const rarityPct = pct[a.apiName] ?? null
        repo.upsertAchievement(d.db, { gameId, origin: 'platform', platform: 'steam', ...a, rarityPct, xp: xpFor(rarityPct) })
      }
    })()
    if (rows.length === 0) {
      // jogo que ainda não tem a lista: sem as percentagens o XP saía errado, por isso sem rede fica para a próxima
      const pct = await d.rarity(appId)
      add(readLocalList(schema, appId), pct)
      rows = known.all(gameId) as Row[]
    }
    let byName = new Map(rows.map((r) => [r.apiName, r]))
    if (unlocks.some((u) => !byName.has(u.apiName))) {
      // conquistas que o jogo ganhou depois (um DLC); sem rede ficam para a próxima, e as que já cá estão contam na mesma
      const pct = await d.rarity(appId).catch(() => null)
      if (pct) {
        add(readLocalList(schema, appId).filter((a) => !byName.has(a.apiName)), pct)
        rows = known.all(gameId) as Row[]
        byName = new Map(rows.map((r) => [r.apiName, r]))
      }
    }
    let added = 0
    d.db.transaction(() => {
      for (const u of unlocks) {
        const a = byName.get(u.apiName)
        if (!a || a.done !== null) continue
        repo.unlock(d.db, a.id, Math.min(u.at, d.now))
        added++
      }
    })()
    return added
  } catch (e) {
    d.log(`Steam: conquistas do jogo ${appId} neste aparelho por ler: ${String(e)}`)
    return 0
  }
}
