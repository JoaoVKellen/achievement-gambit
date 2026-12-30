import type { CSSProperties } from 'react'
import type { Theme } from '../renderer/src/theme'
import { contrast } from '../shared/ambient'
import { PALETTES, isWallpaper, type AppStyle, type DimKey } from '../shared/appStyle'
import fita from '../renderer/src/assets/consolas/fd-fita.webp'
import torres from '../renderer/src/assets/consolas/fd-torres.webp'

const WALLS = import.meta.glob<string>('../renderer/src/assets/fundos/*.webp', { eager: true, import: 'default' })
/** o véu do tema por cima da imagem, em %, conforme a opção Escurecer */
const VEIL: Record<DimKey, number> = { pouco: 40, medio: 56, muito: 74 }

/** A arte de um tema com o véu por cima; com outra cor escolhida, uma camada no meio pinta-a sem lhe mexer na luz. */
const painted = (veil: string, art: string, place: string, duo: string, own: string | undefined): CSSProperties => (duo === own
  ? { background: `${veil},url("${art}") ${place}/cover no-repeat` }
  : { background: `${veil},linear-gradient(${duo},${duo}),url("${art}") ${place}/cover no-repeat`, backgroundBlendMode: 'normal,color,normal' })

/**
 * A cor por trás do texto solto. No PC, a Secretária antiga e o Grimório têm a mesa à volta da janela e do livro; no telemóvel a página
 * enche o ecrã. A BD escreve mesmo em cima da parede de cor. O Fanzine escreve no preto dos recortes, porque a cor de destaque não se lê em cima do fundo vivo.
 */
export const pageColor = (s: Pick<AppStyle, 'palette'>, t: Pick<Theme, 'wall' | 'bg' | 'surface'>): string => (s.palette === 'fanzine' ? t.surface : s.palette === 'bd' ? t.wall : t.bg)

/** O fundo dos temas de consola e os fundos HD, parados (o telemóvel não tem os fundos vivos do PC). Os outros temas, e a fotografia própria, que nunca sai do PC, ficam com a parede de sempre. */
export function wallFor(s: AppStyle, t: Pick<Theme, 'wall' | 'dark' | 'bg' | 'surface' | 'duo'>): CSSProperties {
  if (isWallpaper(s.backdrop)) {
    const veil = `color-mix(in srgb,${pageColor(s, t)} ${VEIL[s.dim] + (t.dark ? 0 : 14)}%,transparent)`
    return { background: `linear-gradient(${veil},${veil}),url("${WALLS[`../renderer/src/assets/fundos/${s.backdrop}.webp`]}") center/cover no-repeat` }
  }
  switch (s.backdrop) {
    case 'torres': return painted('linear-gradient(rgba(2,4,12,.72),rgba(2,4,12,.45))', torres, 'center bottom', t.duo, PALETTES.torres.duo)
    case 'seda': return painted(`linear-gradient(color-mix(in srgb,${t.bg} 62%,transparent),color-mix(in srgb,${t.bg} 62%,transparent))`, fita, 'center', t.duo, PALETTES.onda.duo)
    case 'livro': return { background: t.bg }
    case 'colagem': return { background: `radial-gradient(color-mix(in srgb,${t.bg} 45%,transparent) 1px,transparent 1.4px) 0 0/9px 9px,linear-gradient(-12deg,${t.bg} 0 13%,transparent 13.2%),${pageColor(s, t)}` }
    default: return { background: s.palette === 'secretaria' ? t.bg : t.wall }
  }
}

/** A cor de uma ligação assente na página: o acento, ou a do texto se o acento lá não se lê (vermelho sobre o vermelho da BD). */
export const linkColor = (s: Pick<AppStyle, 'palette'>, t: Pick<Theme, 'wall' | 'bg' | 'surface' | 'text' | 'accentText'>): string => (contrast(t.accentText, pageColor(s, t)) < 3.9 ? t.text : t.accentText)
