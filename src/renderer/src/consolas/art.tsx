import type { CSSProperties } from 'react'
import { fmtHours } from '../format'
import { mainPlatform } from '../launch'
import { PLATFORM_SHORT } from '../theme'
import { Cover } from '../components/GameArt'
import type { AchievementView, ElsewhereView, GameCard } from '../../../shared/api'

/** A arte dos temas de consola, pelo nome do ficheiro (docs/especificacao-temas-consola.md). */
const FILES = import.meta.glob<string>('../assets/consolas/*.webp', { eager: true, import: 'default' })
export const art = (name: string): string | null => FILES[`../assets/consolas/${name}.webp`] ?? null

const STEAM = 'https://cdn.cloudflare.steamstatic.com/steam/apps'
/** imagem larga e pequena de um jogo (listas) */
export const wideArt = (g: Pick<GameCard, 'steamAppId' | 'coverUrl'>): string | null => (g.steamAppId !== null ? `${STEAM}/${g.steamAppId}/header.jpg` : g.coverUrl)
/** imagem larga e grande (fundos) */
export const heroArt = (g: Pick<GameCard, 'steamAppId' | 'coverUrl'>): string | null => (g.steamAppId !== null ? `${STEAM}/${g.steamAppId}/library_hero.jpg` : g.coverUrl)

/** O objeto 3D do género do jogo; sem género conhecido, a capa numa caixa. */
export function GameObject({ g, style }: { g: GameCard; style?: CSSProperties }): JSX.Element {
  const src = g.genre ? art(`ob-${g.genre}`) : null
  return src
    ? <img className="cs-obj" src={src} alt="" data-genre={g.genre} style={style} />
    : <span className="cs-obj cs-caixa" style={style}><Cover g={g} sharp /></span>
}

/** O jogo num cubo a rodar, com a capa nas quatro faces (tema Torres). */
export function GameCube({ g, spin = true }: { g: GameCard; spin?: boolean }): JSX.Element {
  return (
    <span className="cs-cubo" data-spin={spin ? '' : undefined} aria-hidden="true">
      <span>{[0, 1, 2, 3].map((i) => <Cover key={i} g={g} sharp style={{ aspectRatio: 'auto' }} />)}<i /><i /></span>
    </span>
  )
}

/** "Steam, 112 h, 34 de 40 conquistas"; no jogo que se abriu noutro aparelho, também onde foi. */
export function gameLine(g: GameCard, elsewhere: ElsewhereView | null = null): string {
  const p = mainPlatform(g)
  const parts = [p ? PLATFORM_SHORT[p] : null, fmtHours(g.hoursPlayed), g.achievementsTotal > 0 ? `${g.achievementsUnlocked} de ${g.achievementsTotal} conquistas` : null]
  if (elsewhere?.game.id === g.id) parts.push(`último jogo em ${elsewhere.device}`)
  return parts.filter(Boolean).join(', ')
}
export const gamePct = (g: Pick<GameCard, 'achievementsTotal' | 'achievementsUnlocked'>): number | null => (g.achievementsTotal > 0 ? Math.round((g.achievementsUnlocked / g.achievementsTotal) * 100) : null)

/** As taças do tema Onda são só outra forma de mostrar a raridade: os pontos e o nível não mudam. */
export type Cup = 'platina' | 'ouro' | 'prata' | 'bronze'
export const CUPS: { key: Cup; name: string }[] = [{ key: 'platina', name: 'Platina' }, { key: 'ouro', name: 'Ouro' }, { key: 'prata', name: 'Prata' }, { key: 'bronze', name: 'Bronze' }]
export const cupOf = (tier: AchievementView['rarityTier']): Exclude<Cup, 'platina'> => (tier === 'lendaria' || tier === 'epica' ? 'ouro' : tier === 'rara' ? 'prata' : 'bronze')
/** Taças ganhas: uma por conquista, mais uma de platina por cada jogo a 100%. */
export function countCups(unlocked: Pick<AchievementView, 'rarityTier'>[], complete: number): Record<Cup, number> {
  const n: Record<Cup, number> = { platina: complete, ouro: 0, prata: 0, bronze: 0 }
  for (const a of unlocked) n[cupOf(a.rarityTier)]++
  return n
}

/** O logótipo do Ourox (a mesma forma do ícone da app). */
export function Logo({ size, color, glow }: { size: number; color: string; glow?: string }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="170 0 684 850" role="img" aria-label="Ourox" style={glow ? { filter: `drop-shadow(0 0 34px ${glow})` } : undefined}>
      <defs><mask id="cs-logo"><rect width="1024" height="1024" fill="#fff" /><circle cx="512" cy="152" r="278" fill="#000" /></mask></defs>
      <circle cx="512" cy="262" r="288" fill={color} mask="url(#cs-logo)" /><circle cx="512" cy="676" r="170" fill={color} />
    </svg>
  )
}

/** A caixa aberta com o disco a rodar (página do jogo no tema Torres). */
export function OpenCase({ game: g }: { game: GameCard }): JSX.Element {
  const src = heroArt(g)
  return <div className="cs-disco" aria-hidden="true"><i style={{ '--cs-capa': src ? `url("${src}")` : 'linear-gradient(var(--ag-field),var(--ag-surface))' } as CSSProperties} /><span><Cover g={g} sharp /></span></div>
}
