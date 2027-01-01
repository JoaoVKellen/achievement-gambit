import { backupDb } from '../db/backup'
import type { Db } from '../db/database'
import type { Platform } from '../db/repo'
import * as repo from '../db/repo'
import { moveNote } from '../notes'
import { isCustomCover } from './customCovers'
import { PLATFORM_ORDER } from './merge'
import { normalizeName } from './normalize'

/**
 * Jogos repetidos na Biblioteca. Desde a 0.13.0 os nomes comparam-se sem ™, acentos nem apóstrofos, por
 * isso "Assassin’s Creed" (Ubisoft) e "Assassin's Creed" (Steam) já entram como um só jogo; os que tinham
 * ficado guardados como dois antes disso juntam-se aqui, ao abrir a app.
 */
export interface DuplicatePair {
  keep: number
  drop: number
  name: string
}

/** a mesma sessão vista pelas duas entradas pode começar e acabar com uns segundos de diferença */
const SAME_SESSION_S = 60

/** dados de cada jogo em sync_state que passam para o jogo que fica, se ele não os tiver */
const MOVED_KEYS = ['fallback_appid_', 'art_tall_', 'art_logo_', 'save_dir_']
/** marcas "já procurei" de cada jogo: saem com o repetido */
const DROPPED_KEYS = ['cover_checked_', 'art_checked_', 'fallback_checked_']

interface Entry {
  id: number
  name: string
  links: { platform: Platform; pid: string }[]
  /** conquistas da loja (sem as "por confirmar"): código → loja */
  official: Map<string, string>
}

/** Posição da loja principal do jogo; sem loja (nativo) a seguir, e no fim o que ficou sem ligação nenhuma. */
const rank = (e: Entry): number =>
  Math.min(
    PLATFORM_ORDER.length + 1,
    ...e.links.map((l) => {
      const i = (PLATFORM_ORDER as string[]).indexOf(l.platform)
      return i === -1 ? PLATFORM_ORDER.length : i
    })
  )

/** Jogo de consola (emulação): nunca se junta pelo nome ao de PC. */
const onlyEmulated = (e: Entry): boolean =>
  e.links.length > 0 ? e.links.every((l) => l.platform === 'emulacao') : [...e.official.values()].includes('emulacao')

/** Dois ids na mesma loja são dois jogos (Prey de 2006 e de 2017); códigos de conquista iguais em lojas diferentes perdiam-se. */
function compatible(a: Entry, b: Entry): boolean {
  const stores = new Set<string>(a.links.map((l) => l.platform).filter((p) => p !== 'native' && p !== 'emulacao'))
  if (b.links.some((l) => stores.has(l.platform))) return false
  for (const [code, platform] of b.official) if (a.official.has(code) && a.official.get(code) !== platform) return false
  return true
}

/** Que jogos se juntam a quais. Na dúvida (algum par do grupo não é o mesmo jogo) o grupo todo fica como está. */
export function planDuplicates(db: Db): DuplicatePair[] {
  const groups = new Map<string, Entry[]>()
  const byId = new Map<number, Entry>()
  for (const g of db.prepare('SELECT id, name FROM games ORDER BY id').all() as { id: number; name: string }[]) {
    const e: Entry = { ...g, links: [], official: new Map() }
    byId.set(g.id, e)
    const key = normalizeName(g.name)
    const list = groups.get(key)
    if (list) list.push(e)
    else groups.set(key, [e])
  }
  const repeated = [...groups.values()].filter((g) => g.length > 1)
  if (repeated.length === 0) return []
  for (const l of db.prepare('SELECT game_id AS id, platform, platform_game_id AS pid FROM game_platforms').all() as { id: number; platform: Platform; pid: string }[])
    byId.get(l.id)?.links.push(l)
  const official = db.prepare("SELECT api_name AS code, COALESCE(platform, '') AS platform FROM achievements WHERE game_id = ? AND origin = 'platform' AND fallback = 0")
  const out: DuplicatePair[] = []
  for (const group of repeated) {
    for (const e of group) for (const a of official.all(e.id) as { code: string; platform: string }[]) e.official.set(a.code, a.platform)
    const pc = group.filter((e) => !onlyEmulated(e))
    if (!pc.every((a, i) => pc.slice(i + 1).every((b) => compatible(a, b)))) continue
    // fica o da loja principal (o nome também é o dela), como na deteção
    const [keep, ...rest] = [...pc].sort((a, b) => rank(a) - rank(b) || a.id - b.id)
    for (const e of rest) out.push({ keep: keep.id, drop: e.id, name: keep.name })
  }
  return out
}

function moveSessions(db: Db, keep: number, drop: number): void {
  type S = { id: number; s: number; e: number }
  const read = db.prepare('SELECT id, started_at AS s, COALESCE(ended_at, started_at) AS e FROM sessions WHERE game_id = ?')
  const kept = read.all(keep) as S[]
  const del = db.prepare('DELETE FROM sessions WHERE id = ?')
  const inside = (a: S, b: S): boolean => a.s >= b.s - SAME_SESSION_S && a.e <= b.e + SAME_SESSION_S
  for (const x of read.all(drop) as S[]) {
    if (kept.some((k) => inside(x, k))) del.run(x.id)
    else for (const k of kept) if (inside(k, x)) del.run(k.id)
  }
  db.prepare('UPDATE sessions SET game_id = ? WHERE game_id = ?').run(keep, drop)
}

/** Passa as conquistas; devolve, das que estavam nos dois, o id antigo → o id que fica (para a vitrine). */
function moveAchievements(db: Db, keep: number, drop: number): Map<number, number> {
  type A = { id: number; origin: string; code: string; fallback: number }
  const read = db.prepare('SELECT id, origin, api_name AS code, fallback FROM achievements WHERE game_id = ?')
  const kept = new Map((read.all(keep) as A[]).map((a) => [`${a.origin}\u0000${a.code}`, a]))
  const del = db.prepare('DELETE FROM achievements WHERE id = ?')
  const move = db.prepare('UPDATE achievements SET game_id = ? WHERE id = ?')
  // basta um dos dois ser deste aparelho para o que fica não sair ao desfazer a ligação
  const claim = db.prepare('UPDATE achievements SET device = NULL WHERE (SELECT device FROM achievements WHERE id = ?) IS NULL AND id = ?')
  const replaced = new Map<number, number>()
  // o que se segue no overlay e o progresso passam para a que fica
  const carry = (from: number, to: number): void => {
    for (const table of ['followed_achievements', 'achievement_progress']) {
      db.prepare(`UPDATE OR IGNORE ${table} SET achievement_id = ? WHERE achievement_id = ?`).run(to, from)
    }
  }
  for (const a of read.all(drop) as A[]) {
    const twin = kept.get(`${a.origin}\u0000${a.code}`)
    if (!twin) {
      move.run(keep, a.id)
      continue
    }
    // a da loja ganha à da lista "por confirmar", com o estado que a loja diz
    if (twin.fallback === 1 && a.fallback === 0) {
      carry(twin.id, a.id)
      del.run(twin.id)
      move.run(keep, a.id)
      replaced.set(twin.id, a.id)
      continue
    }
    if (twin.fallback === a.fallback) {
      mergeUnlock(db, twin.id, a.id)
      claim.run(a.id, twin.id)
    }
    carry(a.id, twin.id)
    del.run(a.id)
    replaced.set(a.id, twin.id)
  }
  return replaced
}

/** O desbloqueio mais antigo dos dois. Sempre com UPDATE: um INSERT voltava a mostrar o aviso da conquista. */
function mergeUnlock(db: Db, keep: number, drop: number): void {
  const has = db.prepare('SELECT 1 FROM unlocks WHERE achievement_id = ?')
  if (has.get(drop) === undefined) return
  if (has.get(keep) === undefined) {
    db.prepare('UPDATE unlocks SET achievement_id = ? WHERE achievement_id = ?').run(keep, drop)
    return
  }
  type U = { at: number; own: number | null; device: string | null }
  const read = db.prepare('SELECT unlocked_at AS at, CASE WHEN device IS NULL THEN COALESCE(own_at, unlocked_at) END AS own, device FROM unlocks WHERE achievement_id = ?')
  const [k, d] = [read.get(keep), read.get(drop)] as [U, U]
  const at = Math.min(k.at, d.at)
  // se um dos dois é deste aparelho, o que fica também é; a data daqui guarda-se para quando se desfizer a ligação
  const own = [k.own, d.own].filter((x): x is number => x !== null)
  const ownAt = own.length > 0 && Math.min(...own) > at ? Math.min(...own) : null
  db.prepare(
    `UPDATE unlocks SET unlocked_at = ?, own_at = ?, device = ?, hardcore = MAX(hardcore, o.hc),
       progress_current = COALESCE(progress_current, o.cur), progress_total = COALESCE(progress_total, o.tot)
     FROM (SELECT hardcore AS hc, progress_current AS cur, progress_total AS tot FROM unlocks WHERE achievement_id = ?) AS o
     WHERE achievement_id = ?`
  ).run(at, ownAt, own.length > 0 ? null : k.device, drop, keep)
}

interface GameFields {
  cover: string | null
  preferred: string | null
  chosen: string | null
  exe: string | null
  manual: number
  args: string | null
  installed: number
}

function mergeFields(db: Db, keep: number, drop: number): void {
  const read = db.prepare(
    `SELECT cover_url AS cover, preferred_platform AS preferred, chosen_platform AS chosen, exe_path AS exe,
            exe_manual AS manual, launch_args AS args, installed FROM games WHERE id = ?`
  )
  const k = read.get(keep) as GameFields
  const d = read.get(drop) as GameFields
  // o executável escolhido à mão ganha, com os argumentos dele
  const exe = d.manual === 1 && k.manual !== 1 ? d : k
  const other = exe === d ? k : d
  // a capa escolhida pelo jogador ganha (o ficheiro continua a chamar-se pelo id antigo, que não volta a ser usado)
  const custom = [k.cover, d.cover].find((c) => isCustomCover(c))
  db.prepare(
    `UPDATE games SET cover_url = ?, preferred_platform = ?, chosen_platform = ?, exe_path = ?, exe_manual = ?, launch_args = ?, installed = ?,
       device = CASE WHEN (SELECT device FROM games WHERE id = ?) IS NOT NULL THEN device END WHERE id = ?`
  ).run(
    custom ?? (k.cover || d.cover),
    (k.installed === 0 && d.installed === 1 ? d.preferred : null) ?? k.preferred ?? d.preferred,
    k.chosen ?? d.chosen,
    exe.exe ?? other.exe,
    exe.manual,
    exe.args ?? other.args,
    Math.max(k.installed, d.installed),
    drop,
    keep
  )
}

function rewriteJson(db: Db, key: string, change: (v: unknown) => unknown): void {
  const raw = repo.getSyncState(db, key)
  if (!raw) return
  let v: unknown
  try {
    v = JSON.parse(raw)
  } catch {
    return // ilegível: quem o lê já o trata como vazio
  }
  const next = JSON.stringify(change(v))
  if (next !== raw) repo.setSyncState(db, key, next)
}

/** O que guarda o id do jogo fora das tabelas dele: favorito, vitrine, estante, backlog, RetroAchievements, desafios, arte. */
function rewriteReferences(db: Db, keep: number, drop: number, achievements: Map<number, number>): void {
  const swap = (id: unknown): unknown => (id === drop ? keep : id)
  const swapList = (v: unknown): unknown => (Array.isArray(v) ? [...new Set(v.map(swap))] : v)
  if (repo.getSyncState(db, 'profile_favorite') === String(drop)) repo.setSyncState(db, 'profile_favorite', String(keep))
  rewriteJson(db, 'backlog_hidden', swapList)
  rewriteJson(db, 'profile_custom', (v) => {
    if (!v || typeof v !== 'object') return v
    const c = v as { shelf?: unknown; cardFree?: { platinum?: unknown; game?: unknown } | null }
    return {
      ...c,
      ...('shelf' in c ? { shelf: swapList(c.shelf) } : {}),
      ...(c.cardFree ? { cardFree: { ...c.cardFree, platinum: swap(c.cardFree.platinum), game: swap(c.cardFree.game) } } : {})
    }
  })
  rewriteJson(db, 'ra_map', (v) => (v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, id]) => [k, swap(id)])) : v))
  rewriteJson(db, 'profile_showcase', (v) => {
    if (!Array.isArray(v)) return v
    const seen = new Set<string>()
    return (v as { kind?: string; id?: number }[])
      .map((x) => (x?.kind === 'game' ? { ...x, id: swap(x.id) } : x?.kind === 'achievement' ? { ...x, id: achievements.get(x.id as number) ?? x.id } : x))
      .filter((x) => {
        const k = `${x?.kind}:${String(x?.id)}`
        return seen.has(k) ? false : (seen.add(k), true)
      })
  })
  for (const c of db.prepare('SELECT id, baseline FROM challenges').all() as { id: number; baseline: string }[]) {
    try {
      const b = JSON.parse(c.baseline) as { games?: unknown }
      if (!Array.isArray(b?.games) || !b.games.includes(drop)) continue
      db.prepare('UPDATE challenges SET baseline = ? WHERE id = ?').run(JSON.stringify({ ...b, games: swapList(b.games) }), c.id)
    } catch {
      // desafio ilegível: já conta como sem jogos
    }
  }
  for (const k of MOVED_KEYS) {
    const v = repo.getSyncState(db, k + drop)
    if (v && !repo.getSyncState(db, k + keep)) repo.setSyncState(db, k + keep, v)
  }
  const del = db.prepare('DELETE FROM sync_state WHERE key = ?')
  for (const k of [...MOVED_KEYS, ...DROPPED_KEYS]) del.run(k + drop)
}

function mergePair(db: Db, { keep, drop }: DuplicatePair): void {
  moveSessions(db, keep, drop)
  const achievements = moveAchievements(db, keep, drop)
  mergeFields(db, keep, drop)
  db.prepare('UPDATE game_platforms SET game_id = ? WHERE game_id = ?').run(keep, drop)
  db.prepare('UPDATE OR IGNORE game_prices SET game_id = ? WHERE game_id = ?').run(keep, drop)
  rewriteReferences(db, keep, drop, achievements)
  moveNote(db, keep, drop)
  repo.deleteGame(db, drop)
}

/**
 * Junta os jogos repetidos, com uma cópia de segurança antes. Ou junta tudo ou não mexe em nada; sem
 * cópia não junta. Devolve quantos repetidos saíram. Nunca lança.
 */
export function mergeDuplicateGames(db: Db, o: { backupDir: string; nowMs: number; log(m: string): void }): number {
  try {
    const plan = planDuplicates(db)
    if (plan.length === 0) return 0
    const path = backupDb(db, o.backupDir, 'antes-de-juntar', o.nowMs)
    db.transaction(() => plan.forEach((p) => mergePair(db, p)))()
    o.log(`Jogos repetidos: ${plan.length} juntados (${plan.map((p) => p.name).join(', ')}). Cópia de segurança em ${path}`)
    return plan.length
  } catch (e) {
    o.log(`Jogos repetidos: ficou tudo como estava (${e instanceof Error ? e.message : String(e)})`)
    return 0
  }
}
