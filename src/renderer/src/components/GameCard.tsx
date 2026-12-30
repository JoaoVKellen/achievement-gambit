import { useAppStyle } from '../appStyle'
import { useEffect, useState, type ReactNode } from 'react'
import type { GameCard as GameCardData } from '../../../shared/api'
import { fmtHours } from '../format'
import { glass, rad } from '../glass'
import { actionLabel, mainPlatform } from '../launch'
import { PLATFORM_SHORT, solidFor, useTheme } from '../theme'
import { PlayButton } from './PlayButton'
import { ProgressBar } from './ProgressBar'
import { PlatformLabel, emulationText } from './PlatformLabel'
import { GameArt } from './GameArt'
import type { LibraryViewKind } from '../../../shared/libraryView'

/** "46 h (Steam)" ou "12 h (medido pela app)". */
export function hoursLabel(g: Pick<GameCardData, 'hoursPlayed' | 'hoursSource'>): string {
  const src = g.hoursSource === 'app' ? 'medido pela app' : PLATFORM_SHORT[g.hoursSource]
  return `${fmtHours(g.hoursPlayed)} (${src})`
}

/** Cartão de jogo em vidro: sobe e brilha ao passar o cursor, com um só botão Jogar por baixo da arte. */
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
  const { complete } = useAppStyle()
  const [artFailed, setArtFailed] = useState(false)
  useEffect(() => setArtFailed(false), [game.steamAppId])
  const art = game.steamAppId !== null && !artFailed
    ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.steamAppId}/header.jpg`
    : null
  const full = game.achievementsTotal > 0 && game.achievementsUnlocked >= game.achievementsTotal
  const mark = full && complete !== 'nenhum' ? complete : null
  const platform = mainPlatform(game)
  const focused = focusPlatform && focusPlatform !== platform && game.platforms.includes(focusPlatform) ? focusPlatform : null
  const action = actionLabel(game)
  // a caixa e o disco têm o título em cima: as etiquetas ficam por baixo, e a loja já vem na faixa da caixa
  const object = view === 'caixa' || view === 'disco'
  return (
    <article className="ag-card ag-lift ag-shine" data-complete={mark ?? undefined} style={{ display: 'flex', flexDirection: 'column', borderRadius: rad(20), overflow: 'hidden', ...glass(t, false, false), contentVisibility: 'auto', containIntrinsicSize: 'auto var(--ag-card-h, 320px)' }}>
      <div className={mark ? `ag-full-${mark}` : undefined} style={{ position: 'relative' }}>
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
                src={art} alt="" data-testid="card-art" className="ag-art" onError={() => setArtFailed(true)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              />
            )}
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 100%)' }} />
            <span style={{ position: 'relative', color: '#FFFFFF', fontSize: 16, fontWeight: 700, lineHeight: 1.2, textShadow: '0 1px 6px rgba(0,0,0,0.5)' }}>{game.name}</span>
          </button>
        )}
        <div style={{ position: 'absolute', ...(object ? { bottom: 8 } : { top: 12 }), left: 12, display: 'flex', gap: 6, flexWrap: 'wrap', pointerEvents: 'none' }}>
          {focused && <Pill><PlatformLabel p={focused} size={12} /></Pill>}
          {platform && !(view === 'caixa' && !focused) && (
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
        {mark === 'folha' && <span aria-hidden="true" className="ag-full-brilho" />}
        {mark === 'selo' && <Medal low={view === 'caixa'} />}
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {view !== 'banner' && <span style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={game.name}>{game.name}</span>}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, color: t.sub }}>
          <span>{hoursLabel(game)}</span>
          <span>{game.achievementsTotal > 0 ? `${game.achievementsUnlocked} / ${game.achievementsTotal} conquistas` : 'Sem conquistas'}</span>
        </div>
        <ProgressBar value={game.achievementsUnlocked} max={game.achievementsTotal} color={full ? t.green : undefined} />
        {onPlay && (
          <PlayButton label={action} wide quiet={!game.installed || full} onClick={() => onPlay(game)} />
        )}
      </div>
    </article>
  )
}

/** Selo dos jogos a 100% no canto da capa (low: em baixo, para não tapar a faixa da caixa). */
function Medal({ low }: { low: boolean }): JSX.Element {
  return (
    <svg data-testid="medal" role="img" aria-label="100% completo" width="56" height="56" viewBox="0 0 56 56" style={{ position: 'absolute', right: 10, ...(low ? { bottom: 8 } : { top: 10 }), filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.45))' }}>
      <defs><linearGradient id="ag-medal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFEBB0" /><stop offset=".55" stopColor="#E2B24E" /><stop offset="1" stopColor="#9A6E1E" /></linearGradient></defs>
      <path d="M17 32 13 53l9-4 4 6 4-19zM39 32l4 21-9-4-4 6-4-19z" fill="#B0342A" />
      <circle cx="28" cy="22" r="19" fill="url(#ag-medal)" stroke="#7A5510" strokeWidth="1.5" />
      <circle cx="28" cy="22" r="14.5" fill="none" stroke="#7A5510" strokeOpacity=".55" strokeWidth="1.2" />
      <text x="28" y="26" textAnchor="middle" fontSize="11.5" fontWeight="800" fill="#3A2705" fontFamily="Inter, system-ui, sans-serif">100%</text>
    </svg>
  )
}

function Pill({ children }: { children: ReactNode }): JSX.Element {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: rad(999), background: 'rgba(18,20,26,0.55)', border: '1px solid rgba(255,255,255,0.28)', color: '#FFFFFF', fontSize: 11, fontWeight: 600 }}>
      {children}
    </span>
  )
}
