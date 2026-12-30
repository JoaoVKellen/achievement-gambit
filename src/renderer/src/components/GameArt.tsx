import { useEffect, useState, type CSSProperties } from 'react'
import type { GameCard } from '../../../shared/api'
import type { LibraryViewKind } from '../../../shared/libraryView'
import { GameCase, Scene } from '../caixas/GameCase'
import { GameDisc } from '../caixas/GameDisc'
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
export function wideArt(g: GameCard): string | null {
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

/** Miniatura larga para listas; sem imagem, a inicial do jogo sobre a cor dele. */
export function WideThumb({ g, style }: { g: GameCard; style?: CSSProperties }): JSX.Element {
  const [src, fail] = useFirstWorking([wideArt(g), tallArt(g)])
  return (
    <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center', overflow: 'hidden', background: solidFor(g.id), color: '#fff', fontWeight: 800, ...style }}>
      {src ? <img src={src} alt="" onError={fail} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span data-testid="thumb-initial">{g.name.trim().charAt(0).toUpperCase()}</span>}
    </span>
  )
}

function CoverView({ g }: { g: GameCard }): JSX.Element {
  return <Cover g={g} sharp />
}

/** Uma placa de metal com a arte do jogo e o logótipo em relevo; sem logótipo, o nome em letras grandes. */
function LogoView({ g }: { g: GameCard }): JSX.Element {
  const [logo, failLogo] = useFirstWorking([logoArt(g)])
  const bg = wideArt(g)
  return (
    <Scene className="cx-larga" style={{ '--cx-cor': solidFor(g.id), '--cx-larga': bg ? `url("${bg}")` : 'none' } as CSSProperties}>
      <div className="cx-placa">
        {[0, 1].map((i) => <i key={i} className="cx-fatia" style={{ '--i': i } as CSSProperties} aria-hidden="true" />)}
        <span className="cx-chapa" aria-hidden="true"><i /></span>
        <span className="cx-relevo">
          {logo ? <img src={logo} alt="" data-testid="card-logo" onError={failLogo} /> : <b data-testid="card-logo-name">{g.name}</b>}
        </span>
      </div>
    </Scene>
  )
}

/** Imagem do cartão nas vistas que não são o Banner. */
export function GameArt({ g, view }: { g: GameCard; view: Exclude<LibraryViewKind, 'banner'> }): JSX.Element {
  if (view === 'capa') return <CoverView g={g} />
  if (view === 'caixa') return <GameCase g={g} />
  if (view === 'disco') return <GameDisc g={g} />
  return <LogoView g={g} />
}
