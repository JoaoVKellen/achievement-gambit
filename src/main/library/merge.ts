import type { DetectedGame, Platform } from '../platform/types'

export interface MergedGame {
  name: string
  steamAppId?: number
  links: DetectedGame[]
}

export const PLATFORM_ORDER: Platform[] = ['steam', 'epic', 'gog', 'ubisoft', 'ea']

const rank = (p: Platform): number => {
  const i = PLATFORM_ORDER.indexOf(p)
  return i === -1 ? PLATFORM_ORDER.length : i
}

export function normalizeName(name: string): string {
  return name
    .replace(/[™®©:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function mergeDetected(games: DetectedGame[]): MergedGame[] {
  const groups: { links: DetectedGame[]; names: Set<string>; appIds: Set<number> }[] = []
  for (const game of games) {
    const key = normalizeName(game.name)
    const hits = groups.filter(
      (grp) => grp.names.has(key) || (game.steamAppId !== undefined && grp.appIds.has(game.steamAppId))
    )
    const target = hits[0] ?? { links: [], names: new Set<string>(), appIds: new Set<number>() }
    if (hits.length === 0) groups.push(target)
    for (const other of hits.slice(1)) {
      target.links.push(...other.links)
      other.names.forEach((n) => target.names.add(n))
      other.appIds.forEach((a) => target.appIds.add(a))
      groups.splice(groups.indexOf(other), 1)
    }
    target.links.push(game)
    target.names.add(key)
    if (game.steamAppId !== undefined) target.appIds.add(game.steamAppId)
  }
  return groups.map((grp) => {
    const links = [...grp.links].sort((a, b) => rank(a.platform) - rank(b.platform))
    const appId = links.find((l) => l.steamAppId !== undefined)?.steamAppId
    return { name: links[0].name, ...(appId !== undefined ? { steamAppId: appId } : {}), links }
  })
}
