import type { MobileAchievement, MobileGame, MobileSnapshot } from '../../src/shared/mobile/snapshot'
import type { ProfilePageView } from '../../src/shared/api'
import { DEFAULT_PROFILE_CUSTOM } from '../../src/shared/profileCustom'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'

const DAY = 86_400
/** Um resumo de exemplo, com jogos inventados. */
export function sampleSnapshot(nowMs = Date.now()): MobileSnapshot {
  const now = Math.floor(nowMs / 1000)
  const g = (id: number, name: string, stores: MobileGame['stores'], hours: number, done: number, total: number, days: number | null, p: Partial<MobileGame> = {}): MobileGame =>
    ({ id, name, stores, appId: null, cover: null, installed: false, hours, done, total, last: days === null ? null : now - days * DAY, ...p })
  const games = [
    g(1, 'Ashen Keep', ['steam'], 41.2, 21, 50, 1, { installed: true }), g(2, 'Neon Syndicate', ['epic'], 96, 64, 68, 2), g(3, 'Apex Horizon', ['steam'], 248, 34, 50, 3),
    g(4, 'Stellar Echoes: Edição do Décimo Aniversário', ['gog'], 30, 41, 50, 21), g(5, 'Vale das Marés', ['xbox'], 52, 40, 40, 29), g(6, 'Solaris: Horizon', ['psn'], 12, 12, 45, 48),
    g(7, 'Sem lista', ['emulacao'], 3, 0, 0, null, { emulation: 'PS2 · PCSX2' })
  ]
  const a = (id: number, game: number, name: string, rarity: number | null, days: number | null, text: string | null = null): MobileAchievement =>
    ({ id, game, name, text, icon: null, rarity, at: days === null ? null : now - days * DAY })
  const achievements = [
    a(1, 1, 'Caminho das Sombras', 4.2, 1, 'Atravessa a cripta sem tocha'), a(2, 2, 'Sem um arranhão', 0.4, 2), a(3, 3, 'Primeira volta', 61, 3), a(4, 3, 'Rei da pista', 1.9, 7),
    a(5, 1, 'Guardião da cripta', 18, null, 'Derrota o guardião'), a(6, 2, 'Cidade sem luz', 3.1, null, 'Apaga os 12 letreiros'), a(7, 1, 'Última chama', 1.1, null, 'Acaba sem apagar uma tocha')
  ]
  const days = [0, 1, 2, 3, 4, 6].map((d) => {
    const x = new Date(nowMs - d * DAY * 1000)
    return { day: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`, seconds: (d + 1) * 2400 }
  })
  const numbers: ProfilePageView['numbers'] = { games: 214, stores: 6, hours: 3412, hoursThisMonth: 38, achievements: 2918, achievementsThisMonth: 21, completionPct: 38, complete: 6 }
  const page = {
    bio: 'A tentar acabar o que comecei.', status: 'auto', playing: null, favorite: null, favoriteChosen: false, numbers, rarest: null,
    showcase: [3, 2, 5].map((id) => ({ kind: 'game', game: { ...games[id - 1], platforms: games[id - 1].stores, coverUrl: null, steamAppId: null, hoursPlayed: games[id - 1].hours, achievementsUnlocked: games[id - 1].done, achievementsTotal: games[id - 1].total } })),
    showcaseChosen: true, activity: { today: days[0].day, days: [] }, recent: [], completed: [], nearComplete: [], genres: [], timeline: [],
    stores: [{ platform: 'steam', hours: 1840, achievements: 900 }, { platform: 'epic', hours: 612, achievements: 300 }, { platform: 'xbox', hours: 455, achievements: 200 }]
  } as unknown as ProfilePageView
  return {
    v: 1, sentAt: nowMs - 12 * 60_000,
    look: { appearance: DEFAULT_APPEARANCE, palette: { accentDark: '#FFC896', accentLight: '#7A4A1E', button: '#9A6636', hue: 28 } },
    profile: {
      name: 'João', avatarUrl: null, emblem: 'coroa', tags: ['ouro-coroa', 'bronze-folha'], titleEffect: 'metal', xpIntoLevel: 840, xpForNext: 1200, level: 12, title: 'Completista',
      banner: { kind: 'preset', key: 'montanhas' }, backgroundUrl: null, custom: { ...DEFAULT_PROFILE_CUSTOM, frame: 'cor' }, linked: ['steam'], page
    },
    numbers, days, games, achievements, withoutList: [6]
  }
}
