import { gzipSync } from 'node:zlib'
import type { AmbientPalette, Appearance } from '../../shared/api'
import { SNAPSHOT_VERSION, type MobileAchievement, type MobileGame, type MobileSnapshot } from '../../shared/mobile/snapshot'
import type { Db } from '../db/database'
import { buildFriendPage, type ProfileThumbs } from '../discord/profilePayload'
import { profilePageView } from '../profilePage'
import { achievements, cards, profileView } from '../views'

export interface SnapshotInput {
  /** milissegundos */
  now: number
  appearance: Appearance
  /** cores tiradas da arte do último jogo */
  palette: AmbientPalette | null
  thumbs: ProfileThumbs
  linked: string[]
}

const DAYS = 14
const httpsOnly = (u: string | null | undefined): string | null => (u && /^https:\/\//.test(u) ? u : null)

/** Junta o que o telemóvel mostra. Os campos escolhem-se um a um: caminhos e acessos nunca entram. */
export function buildSnapshot(db: Db, { now, appearance, palette, thumbs, linked }: SnapshotInput): MobileSnapshot {
  const p = profileView(db)
  const page = profilePageView(db, { now: Math.floor(now / 1000), running: null })
  const games = cards(db)
    .map((g): MobileGame => {
      const tall = httpsOnly(g.art?.tall)
      return {
        id: g.id,
        name: g.name,
        stores: g.platforms,
        ...(g.emulation ? { emulation: [g.emulation.systemShort, g.emulation.emulator].filter(Boolean).join(' · ') } : {}),
        appId: g.steamAppId,
        cover: httpsOnly(g.coverUrl),
        ...(tall ? { tall } : {}),
        installed: g.installed,
        hours: Math.round(g.hoursPlayed * 10) / 10,
        last: g.lastPlayedAt,
        done: g.achievementsUnlocked,
        total: g.achievementsTotal
      }
    })
    .sort((a, b) => (b.last ?? 0) - (a.last ?? 0) || b.hours - a.hours || a.id - b.id)
  return {
    v: SNAPSHOT_VERSION,
    sentAt: now,
    look: { appearance, palette },
    // a app do telemóvel não mostra os blocos do perfil
    profile: { ...buildFriendPage(db, now, thumbs, linked), blocks: undefined, level: p.level, title: p.title },
    numbers: page.numbers,
    days: page.activity.days.slice(-DAYS).map(({ day, seconds }) => ({ day, seconds })),
    games,
    achievements: achievements(db, "WHERE a.origin <> 'app'").map((a): MobileAchievement => ({
      id: a.id, game: a.gameId, name: a.name, text: a.description, icon: httpsOnly(a.iconUrl), rarity: a.rarityPct, at: a.unlockedAt
    })),
    withoutList: []
  }
}

const pack = (s: MobileSnapshot): Uint8Array<ArrayBuffer> => new Uint8Array(gzipSync(JSON.stringify(s)))

/**
 * Comprime o resumo até max bytes. Se não couber, saem primeiro as listas de conquistas dos jogos parados
 * há mais tempo (os jogos vêm do mais recente para o mais antigo); no telemóvel esses jogos dizem-no.
 */
export function packSnapshot(s: MobileSnapshot, max: number): Uint8Array<ArrayBuffer> {
  let out = pack(s)
  const withList = new Set(s.achievements.map((a) => a.game))
  let keep = s.games.filter((g) => withList.has(g.id)).map((g) => g.id)
  while (out.length > max && keep.length > 0) {
    keep = keep.slice(0, Math.min(keep.length - 1, Math.floor((keep.length * max) / out.length)))
    const kept = new Set(keep)
    out = pack({ ...s, achievements: s.achievements.filter((a) => kept.has(a.game)), withoutList: [...withList].filter((id) => !kept.has(id)) })
  }
  if (out.length > max) throw new Error('O resumo para o telemóvel é grande demais')
  return out
}
