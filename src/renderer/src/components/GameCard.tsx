import { useEffect, useState, type ReactNode } from 'react'
import type { GameCard as GameCardData } from '../../../shared/api'
import { fmtHours } from '../format'
import { glass } from '../glass'
import { actionLabel, mainPlatform } from '../launch'
import { PLATFORM_SHORT, solidFor, useTheme } from '../theme'
import { IconPlay } from './Icons'
import { ProgressBar } from './ProgressBar'
import { PlatformLabel, emulationText } from './PlatformLabel'
import { GameArt } from './GameArt'
import type { LibraryViewKind } from '../../../shared/libraryView'

/** "46 h (Steam)" ou "12 h (medido pela app)". */
export function hoursLabel(g: Pick<GameCardData, 'hoursPlayed' | 'hoursSource'>): string {
  const src = g.hoursSource === 'app' ? 'medido pela app' : PLATFORM_SHORT[g.hoursSource]
  return `${fmtHours(g.hoursPlayed)} (${src})`
}

/** Cartão de jogo em vidro: sobe e brilha ao passar o cursor e mostra o botão Jogar em vidro. */
export function GameCard({
  game, onOpen, onPlay, focusPlatform, view = 'banner'
}: {
  /** vista da Biblioteca (Banner, Capa, Caixa 3D, Disco, Logótipo) */
  view?: LibraryViewKind
  game: GameCardData
  onOpen: (id: number) => void
  onPlay?: (game: GameCardData) => void
  /** filtro de loja da Biblioteca: o cartão mostra essa loja primeiro (o jogo pode estar em várias) */
  focusPlatform?: GameCardData['platforms'][number]
}): JSX.Element {
  const t = useTheme()
  const [artFailed, setArtFailed] = useState(false)
  useEffect(() => setArtFailed(false), [game.steamAppId])
  const art = game.steamAppId !== null && !artFailed
    ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.steamAppId}/header.jpg`
    : null
  const full = game.achievementsTotal > 0 && game.achievementsUnlocked >= game.achievementsTotal
  const platform = mainPlatform(game)
  const focused = focusPlatform && focusPlatform !== platform && game.platforms.includes(focusPlatform) ? focusPlatform : null
  const action = actionLabel(game)
  return (
    <article className="ag-card ag-lift ag-shine" style={{ display: 'flex', flexDirection: 'column', borderRadius: 22, overflow: 'hidden', ...glass(t, false, false), contentVisibility: 'auto', containIntrinsicSize: 'auto var(--ag-card-h, 320px)' }}>
      <div style={{ position: 'relative' }}>
        {view !== 'banner' ? (
          <button
            type="button" onClick={() => onOpen(game.id)} aria-label={`Abrir ${game.name}`} data-game-art={game.id}
            style={{ display: 'block', width: '100%', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', font: 'inherit', filter: game.installed ? undefined : 'saturate(0.55) brightness(0.85)' }}
          >
            <GameArt g={game} view={view} />
          </button>
        ) : (
          <button
            type="button" onClick={() => onOpen(game.id)} aria-label={`Abrir ${game.name}`} data-game-art={game.id}
            style={{
              width: '100%', height: 150, position: 'relative', border: 0, padding: 14, boxSizing: 'border-box', cursor: 'pointer',
              display: 'flex', alignItems: 'flex-end', textAlign: 'left', font: 'inherit',
              filter: game.installed ? undefined : 'saturate(0.55) brightness(0.85)',
              background: !art && game.coverUrl
                // capa da caixa de um jogo de consola: inteira, à direita, sobre a cor do cartão
                ? game.emulation && game.coverUrl.includes('/Named_Boxarts/')
                  ? `right 14px center / auto 84% no-repeat url("${game.coverUrl}"), ${solidFor(game.id)}`
                  : `center / cover url("${game.coverUrl}") ${solidFor(game.id)}`
                : solidFor(game.id)
            }}
          >
            {art && (
              <img
                src={art} alt="" data-testid="card-art" onError={() => setArtFailed(true)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 100%)' }} />
            <span style={{ position: 'relative', color: '#FFFFFF', fontSize: 18, fontWeight: 700, lineHeight: 1.15, textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>{game.name}</span>
          </button>
        )}
        <div style={{ position: 'absolute', top: 12, left: 12, display: 'flex', gap: 6, flexWrap: 'wrap', pointerEvents: 'none' }}>
          {focused && <Pill><PlatformLabel p={focused} size={12} /></Pill>}
          {platform && (
            <Pill>
              {focused
                ? <PlatformLabel p={platform} short prefix="+ " size={12} label={platform === 'emulacao' ? emulationText(game.emulation) : undefined} />
                : <PlatformLabel p={platform} size={12} label={platform === 'emulacao' ? emulationText(game.emulation) : undefined} />}
            </Pill>
          )}
          {!game.installed && <Pill>{game.accountLost ? 'Conta desligada' : 'Não instalado'}</Pill>}
          {game.subscription && <Pill>Subscrição</Pill>}
          {game.family && <Pill>Família</Pill>}
        </div>
        {onPlay && (
          <button
            type="button" className="ag-play" tabIndex={-1} aria-hidden="true"
            onClick={() => onPlay(game)}
            style={{
              position: 'absolute', right: 12, bottom: 12, display: 'flex', alignItems: 'center', gap: 6, height: 36, padding: '0 16px',
              borderRadius: 999, border: '1px solid rgba(255,255,255,0.5)', background: 'rgba(18,20,26,0.55)', color: '#FFFFFF', font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer'
            }}
          >
            <IconPlay />{action}
          </button>
        )}
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {view !== 'banner' && <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={game.name}>{game.name}</span>}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: t.sub }}>
          <span>{hoursLabel(game)}</span>
          <span>{game.achievementsTotal > 0 ? `${game.achievementsUnlocked} / ${game.achievementsTotal} conquistas` : 'Sem conquistas'}</span>
        </div>
        <ProgressBar value={game.achievementsUnlocked} max={game.achievementsTotal} color={full ? t.green : undefined} />
        {onPlay && (
          <button
            type="button" className="ag-btn" onClick={() => onPlay(game)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, border: 0, borderRadius: 999,
              background: game.installed && !full ? t.accentBtn : t.fill, color: game.installed && !full ? '#FFFFFF' : t.text,
              font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer'
            }}
          >
            <IconPlay />{action}
          </button>
        )}
      </div>
    </article>
  )
}

function Pill({ children }: { children: ReactNode }): JSX.Element {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, background: 'rgba(18,20,26,0.55)', border: '1px solid rgba(255,255,255,0.28)', color: '#FFFFFF', fontSize: 11, fontWeight: 600 }}>
      {children}
    </span>
  )
}
