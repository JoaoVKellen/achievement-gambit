import { rad } from '../glass'
import { useEffect, useState, type CSSProperties } from 'react'
import type { GameCard } from '../../../shared/api'
import { CARTRIDGE_SYSTEMS, type LibraryViewKind } from '../../../shared/libraryView'
import { solidFor } from '../theme'
import { Sharper } from './Sharper'

const STEAM = 'https://cdn.cloudflare.steamstatic.com/steam/apps'

/** Capa ao alto: Steam, SteamGridDB, caixa da consola (libretro) ou nada (desenha-se com o nome). */
export function tallArt(g: GameCard): string | null {
  if (g.steamAppId !== null) return `${STEAM}/${g.steamAppId}/library_600x900.jpg`
  if (g.art?.tall) return g.art.tall
  if (g.coverUrl && (g.coverUrl.includes('/Named_Boxarts/') || g.coverUrl.includes('media.retroachievements.org'))) return g.coverUrl
  return null
}

/** Logótipo: Steam ou SteamGridDB; sem ele, o nome em letras grandes. */
export function logoArt(g: GameCard): string | null {
  if (g.steamAppId !== null) return `${STEAM}/${g.steamAppId}/logo.png`
  return g.art?.logo ?? null
}

/** Arte larga para o fundo (banner da Steam ou a capa guardada). */
function wideArt(g: GameCard): string | null {
  if (g.steamAppId !== null) return `${STEAM}/${g.steamAppId}/header.jpg`
  return g.coverUrl
}

/** Imagem que, se falhar, passa à seguinte; sem nenhuma, desenha a capa com o nome. */
function useFirstWorking(urls: (string | null)[]): [string | null, () => void] {
  const list = urls.filter((u): u is string => !!u)
  const key = list.join('|')
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [key])
  return [list[i] ?? null, () => setI((n) => n + 1)]
}

/** Capa vertical (2:3). Sem imagem ao alto usa a larga recortada, e sem nenhuma o nome sobre a cor do jogo. sharp: onde pode aparecer grande. */
export function Cover({ g, style, sharp }: { g: GameCard; style?: CSSProperties; sharp?: boolean }): JSX.Element {
  const [src, fail] = useFirstWorking([tallArt(g), wideArt(g)])
  return (
    <div style={{ position: 'relative', aspectRatio: '2 / 3', overflow: 'hidden', background: solidFor(g.id), ...style }}>
      {src ? (
        <img src={src} alt="" data-testid="card-art" onError={fail} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : (
        <span data-testid="card-art-name" style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, textAlign: 'center', color: '#fff', fontSize: 20, fontWeight: 800, lineHeight: 1.15, textShadow: '0 2px 10px rgba(0,0,0,0.45)' }}>
          {g.name}
        </span>
      )}
      {sharp && src && <Sharper key={g.id} appId={g.steamAppId} kind="tall" />}
    </div>
  )
}

function CoverView({ g }: { g: GameCard }): JSX.Element {
  return <Cover g={g} sharp />
}

/** Caixa com lombada e perspetiva; endireita-se um pouco ao passar o cursor (.ag-lift:hover). */
function BoxView({ g }: { g: GameCard }): JSX.Element {
  return (
    <div style={{ padding: '18px 26px 14px 34px', perspective: 900, background: 'radial-gradient(120% 80% at 50% 100%, rgba(255,255,255,0.08), transparent)' }}>
      <div className="ag-box" data-testid="view-caixa" style={{ position: 'relative', transformStyle: 'preserve-3d', transform: 'rotateY(-22deg)', transition: 'transform 0.35s ease' }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 26, transformOrigin: 'left center', transform: 'rotateY(90deg)', background: `linear-gradient(to right, rgba(0,0,0,0.35), rgba(0,0,0,0.1)), ${solidFor(g.id)}`, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <span style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', color: '#fff', fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxHeight: '92%' }}>{g.name}</span>
        </div>
        <Cover g={g} sharp style={{ borderRadius: rad(4), boxShadow: '12px 16px 26px rgba(0,0,0,0.45)' }} />
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(105deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 35%)', pointerEvents: 'none' }} />
      </div>
    </div>
  )
}

/** Disco com a capa, furo ao meio e reflexo; nas consolas de cartucho, um cartucho com a capa na etiqueta. */
function DiscView({ g }: { g: GameCard }): JSX.Element {
  const [src, fail] = useFirstWorking([tallArt(g), wideArt(g)])
  const art = src ? `center / cover url("${src}")` : solidFor(g.id)
  if (g.emulation && CARTRIDGE_SYSTEMS.has(g.emulation.system)) {
    return (
      <div style={{ padding: '18px 22px 14px', display: 'flex', justifyContent: 'center' }}>
        {src && <img src={src} alt="" onError={fail} style={{ display: 'none' }} />}
        <div data-testid="view-cartucho" style={{ position: 'relative', width: '82%', aspectRatio: '1 / 1.08', borderRadius: '10px 10px 6px 6px', background: 'linear-gradient(#5a5d66, #3b3e45)', boxShadow: '0 14px 26px rgba(0,0,0,0.45), inset 0 2px 0 rgba(255,255,255,0.15)' }}>
          <div aria-hidden="true" style={{ position: 'absolute', top: 8, left: '12%', right: '12%', height: 10, background: 'repeating-linear-gradient(90deg, rgba(0,0,0,0.35) 0 3px, transparent 3px 7px)', borderRadius: rad(4) }} />
          <div style={{ position: 'absolute', top: 26, left: '9%', right: '9%', bottom: '14%', borderRadius: rad(4), background: art, boxShadow: 'inset 0 0 0 2px rgba(0,0,0,0.25)' }} />
        </div>
      </div>
    )
  }
  return (
    <div style={{ padding: '16px 20px 12px', display: 'flex', justifyContent: 'center' }}>
      {src && <img src={src} alt="" onError={fail} style={{ display: 'none' }} />}
      <div data-testid="view-disco" style={{ position: 'relative', width: '86%', aspectRatio: '1 / 1', borderRadius: '50%', background: art, boxShadow: '0 14px 28px rgba(0,0,0,0.45), inset 0 0 0 3px rgba(255,255,255,0.35)' }}>
        <span aria-hidden="true" style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'conic-gradient(from 30deg, rgba(255,255,255,0.28), rgba(255,255,255,0) 20%, rgba(160,220,255,0.22) 35%, rgba(255,255,255,0) 50%, rgba(255,200,240,0.2) 70%, rgba(255,255,255,0) 85%, rgba(255,255,255,0.28))', mixBlendMode: 'screen' }} />
        <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: '30%', height: '30%', transform: 'translate(-50%, -50%)', borderRadius: '50%', background: 'rgba(225,228,235,0.85)', boxShadow: 'inset 0 0 0 6px rgba(255,255,255,0.5)' }} />
        <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: '11%', height: '11%', transform: 'translate(-50%, -50%)', borderRadius: '50%', background: 'rgba(14,15,19,0.95)' }} />
      </div>
    </div>
  )
}

/** Só o logótipo sobre a arte desfocada; sem logótipo, o nome em letras grandes. */
function LogoView({ g }: { g: GameCard }): JSX.Element {
  const [logo, failLogo] = useFirstWorking([logoArt(g)])
  const bg = wideArt(g)
  return (
    <div style={{ position: 'relative', height: 150, overflow: 'hidden', background: solidFor(g.id) }}>
      {bg && <img src={bg} alt="" style={{ position: 'absolute', inset: -20, width: 'calc(100% + 40px)', height: 'calc(100% + 40px)', objectFit: 'cover', filter: 'blur(14px) brightness(0.6)' }} />}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px 22px' }}>
        {logo ? (
          <img src={logo} alt="" data-testid="card-logo" onError={failLogo} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.5))' }} />
        ) : (
          <span data-testid="card-logo-name" style={{ color: '#fff', fontSize: 24, fontWeight: 900, letterSpacing: '-0.01em', textAlign: 'center', lineHeight: 1.1, textShadow: '0 3px 14px rgba(0,0,0,0.6)' }}>{g.name}</span>
        )}
      </div>
    </div>
  )
}

/** Imagem do cartão nas vistas que não são o Banner. */
export function GameArt({ g, view }: { g: GameCard; view: Exclude<LibraryViewKind, 'banner'> }): JSX.Element {
  if (view === 'capa') return <CoverView g={g} />
  if (view === 'caixa') return <BoxView g={g} />
  if (view === 'disco') return <DiscView g={g} />
  return <LogoView g={g} />
}
