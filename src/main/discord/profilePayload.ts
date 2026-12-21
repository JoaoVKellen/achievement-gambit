import type { Db } from '../db/database'
import { profileView } from '../views'
import { profilePageView } from '../profilePage'
import type { ProfilePayload } from './profileServer'
import { sharedPetOf } from '../pets'

/** O perfil Gambit que se partilha com os amigos: só números e escolhas do perfil, nada de chaves nem contas. */
export function buildProfilePayload(db: Db, nowMs: number): ProfilePayload {
  const p = profileView(db)
  const page = profilePageView(db, { now: Math.floor(nowMs / 1000), running: null })
  const fav = page.favorite
  return {
    level: p.level,
    title: p.title,
    titleEffect: p.titleEffect ?? null,
    stats: { games: p.stats.games, hours: Math.round(p.stats.hoursPlayed * 10) / 10, achievements: p.stats.achievements, legendary: p.stats.legendary },
    favorite: fav
      ? {
          name: fav.name,
          steamAppId: fav.steamAppId,
          hours: Math.round(fav.hoursPlayed * 10) / 10,
          pct: fav.achievementsTotal > 0 ? Math.round((fav.achievementsUnlocked / fav.achievementsTotal) * 100) : 0
        }
      : null,
    showcase: page.showcase
      .flatMap((e) => (e.kind === 'achievement' ? [e.achievement] : []))
      .slice(0, 6)
      .map((a) => ({ name: a.name, gameName: a.gameName, iconUrl: a.iconUrl && /^https:\/\//.test(a.iconUrl) ? a.iconUrl : null, rarityPct: a.rarityPct })),
    playing: null,
    pet: sharedPetOf(db)
  }
}
