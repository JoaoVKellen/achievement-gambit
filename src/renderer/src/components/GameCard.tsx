import type { GameCard as GameCardData, Platform } from '../../../shared/api'
import { fmtHours } from '../format'
import { PLATFORM_NAMES, solidFor, useTheme } from '../theme'
import { IconPlay } from './Icons'
import { ProgressBar } from './ProgressBar'

export function GameCard({
  game, onOpen, onPlay
}: { game: GameCardData; onOpen: (id: number) => void; onPlay?: (id: number, platform?: Platform) => void }): JSX.Element {
  const t = useTheme()
  const full = game.achievementsTotal > 0 && game.achievementsUnlocked >= game.achievementsTotal
  const platform = game.preferredPlatform ?? game.platforms[0] ?? null
  return (
    <article style={{ display: 'flex', flexDirection: 'column', borderRadius: 16, overflow: 'hidden', background: t.surface, border: `1px solid ${t.sep}` }}>
      <button
        type="button" onClick={() => onOpen(game.id)} aria-label={`Abrir ${game.name}`}
        style={{
          height: 140, position: 'relative', border: 0, padding: 14, boxSizing: 'border-box', cursor: 'pointer',
          display: 'flex', alignItems: 'flex-end', textAlign: 'left', font: 'inherit',
          background: game.coverUrl ? `center / cover url("${game.coverUrl}") ${solidFor(game.id)}` : solidFor(game.id)
        }}
      >
        {platform && (
          <span style={{ position: 'absolute', top: 12, left: 12, padding: '3px 8px', borderRadius: 6, background: 'rgba(0,0,0,0.5)', color: '#FFFFFF', fontSize: 11, fontWeight: 600 }}>
            {PLATFORM_NAMES[platform]}
          </span>
        )}
        <span style={{ color: '#FFFFFF', fontSize: 18, fontWeight: 700, lineHeight: 1.15, textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>{game.name}</span>
      </button>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: t.sub }}>
          <span>{fmtHours(game.hoursPlayed)} jogadas</span>
          <span>{game.achievementsTotal > 0 ? `${game.achievementsUnlocked} / ${game.achievementsTotal} conquistas` : 'Sem conquistas'}</span>
        </div>
        <ProgressBar value={game.achievementsUnlocked} max={game.achievementsTotal} color={full ? t.green : undefined} />
        {onPlay && (
          <button
            type="button" onClick={() => onPlay(game.id, platform ?? undefined)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, border: 0, borderRadius: 10,
              background: full ? t.fill : t.accentBtn, color: full ? t.text : '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer'
            }}
          >
            <IconPlay />{game.installed ? 'Jogar' : 'Instalar'}
          </button>
        )}
      </div>
    </article>
  )
}
