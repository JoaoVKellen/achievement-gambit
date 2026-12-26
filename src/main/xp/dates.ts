import type { Db } from '../db/database'

/** de fora ficam as da app e as "por confirmar" */
export const CONFIRMED = "a.origin != 'app' AND (a.fallback = 0 OR a.save_state = 'confirmed')"
/** tantas conquistas no mesmo segundo só acontecem quando a loja não dá a data */
const SAME_SECOND = 5

/**
 * Diz se a data de uma conquista é a verdadeira. Sem data da loja, a recolha grava a hora a que leu: muitas
 * (ou de jogos diferentes) no mesmo segundo. As confirmadas pelo save também ficam com a hora da leitura.
 */
export function unlockDates(db: Db): (at: number | null) => boolean {
  const seconds = db.prepare(
    `SELECT u.unlocked_at AS at FROM unlocks u JOIN achievements a ON a.id = u.achievement_id WHERE ${CONFIRMED}
     GROUP BY u.unlocked_at HAVING COUNT(*) >= ${SAME_SECOND} OR COUNT(DISTINCT a.game_id) > 1 OR MAX(a.fallback) = 1`
  ).all() as { at: number }[]
  const undated = new Set(seconds.map((r) => r.at))
  return (at) => at !== null && at > 0 && !undated.has(at)
}
