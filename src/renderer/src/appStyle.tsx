import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/chakra-petch/400.css'
import '@fontsource/chakra-petch/600.css'
import '@fontsource/chakra-petch/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import '@fontsource/ibm-plex-mono/700.css'
import '@fontsource/pixelify-sans/400.css'
import '@fontsource/pixelify-sans/700.css'
import '@fontsource/bangers/400.css'
import '@fontsource/special-elite/400.css'
import '@fontsource/anton/400.css'
import '@fontsource/arimo/400.css'
import '@fontsource/arimo/700.css'
import '@fontsource/eb-garamond/400.css'
import '@fontsource/eb-garamond/600.css'
import '@fontsource/eb-garamond/700.css'
import '@fontsource/pirata-one/400.css'
import '@fontsource/vt323/400.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/unifrakturcook/700.css'
import '@fontsource/cinzel-decorative/700.css'
import '@fontsource/varela-round/400.css'
import '@fontsource/space-mono/400.css'
import '@fontsource/space-mono/700.css'
import '@fontsource/cormorant/500.css'
import '@fontsource/cormorant/700.css'
import '@fontsource/jura/400.css'
import '@fontsource/jura/500.css'
import '@fontsource/jura/700.css'
import '@fontsource/titillium-web/300.css'
import '@fontsource/titillium-web/400.css'
import '@fontsource/titillium-web/600.css'
import '@fontsource/titillium-web/700.css'
import '@fontsource/figtree/400.css'
import '@fontsource/figtree/600.css'
import '@fontsource/figtree/700.css'
import '@fontsource/outfit/400.css'
import '@fontsource/outfit/600.css'
import '@fontsource/outfit/700.css'
import '@fontsource/jersey-20/400.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/600.css'
import '@fontsource/instrument-sans/700.css'
import { createContext, useContext, type CSSProperties } from 'react'
import { DEFAULT_APP_STYLE, iconFile, type AppStyle, type CornersKey, type FontKey, type SkinKey } from '../../shared/appStyle'
import gold from './assets/app-icon.webp'

/** Personalização em uso (Definições › Aparência), para os ecrãs que não mudam só de cor. */
export const AppStyleContext = createContext<AppStyle>(DEFAULT_APP_STYLE)
/** Tema que manda na disposição (skins.ts); null nos outros. */
export const SkinContext = createContext<SkinKey | null>(null)
export const useSkin = (): SkinKey | null => useContext(SkinContext)
export const useAppStyle = (): AppStyle => useContext(AppStyleContext)

const INTER = 'Inter, system-ui, sans-serif'
/** body: a letra de toda a app; title: só os títulos (píxel e cartaz cansam em texto corrido) */
export const FONT_STACKS: Record<FontKey, { body: string; title: string }> = {
  atual: { body: INTER, title: INTER },
  redonda: { body: `Nunito, ${INTER}`, title: `Nunito, ${INTER}` },
  tecnica: { body: `"Chakra Petch", ${INTER}`, title: `"Chakra Petch", ${INTER}` },
  maquina: { body: `"IBM Plex Mono", ui-monospace, monospace`, title: `"IBM Plex Mono", ui-monospace, monospace` },
  pixel: { body: INTER, title: `"Pixelify Sans", ${INTER}` },
  cartaz: { body: INTER, title: `Bangers, Impact, ${INTER}` },
  recorte: { body: `"Special Elite", "Courier New", monospace`, title: `Anton, Impact, ${INTER}` },
  sistema: { body: 'Arimo, Arial, sans-serif', title: 'Arimo, Arial, sans-serif' },
  gotica: { body: '"EB Garamond", Georgia, serif', title: '"Pirata One", Georgia, serif' },
  video: { body: 'VT323, "IBM Plex Mono", monospace', title: 'VT323, "IBM Plex Mono", monospace' },
  eclipse: { body: `Inter, ${INTER}`, title: `Cinzel, ${INTER}` },
  espectro: { body: `"Space Mono", ${INTER}`, title: `UnifrakturCook, ${INTER}` },
  tarot: { body: `Cormorant, ${INTER}`, title: `"Cinzel Decorative", ${INTER}` },
  novela: { body: `"IBM Plex Mono", ${INTER}`, title: `"Pixelify Sans", ${INTER}` },
  aero: { body: `"Varela Round", ${INTER}`, title: `"Varela Round", ${INTER}` },
  torres: { body: `Jura, ${INTER}`, title: `Jura, ${INTER}` },
  onda: { body: `"Titillium Web", ${INTER}`, title: `"Titillium Web", ${INTER}` },
  encaixe: { body: `Figtree, ${INTER}`, title: `Figtree, ${INTER}` },
  prisma: { body: `Outfit, ${INTER}`, title: `Outfit, ${INTER}` },
  urso: { body: `Nunito, ${INTER}`, title: `"Jersey 20", ${INTER}` },
  conves: { body: `"Instrument Sans", ${INTER}`, title: `"Instrument Sans", ${INTER}` }
}
/** Letras de olho pequeno: crescem até a altura das minúsculas ficar perto da de sempre, para o texto pequeno se ler. */
const X_HEIGHT: Partial<Record<FontKey, number>> = { gotica: 0.47, video: 0.58, tarot: 0.47 }
const RADIUS: Record<CornersKey, { r: string; pill: string }> = {
  retos: { r: '0.15', pill: '3px' },
  suaves: { r: '1', pill: '999px' },
  redondos: { r: '1.5', pill: '999px' }
}

/** Variáveis e letra da raiz da app; os cantos leem-nas em rad() e os títulos em .ag-root h1, h2. */
export function rootStyle(s: AppStyle): CSSProperties {
  const f = FONT_STACKS[s.font]
  const c = RADIUS[s.corners]
  return { fontFamily: f.body, ...(X_HEIGHT[s.font] && { fontSizeAdjust: X_HEIGHT[s.font] }), '--ag-title': f.title, '--ag-body': f.body, '--ag-r': c.r, '--ag-pill': c.pill } as CSSProperties
}

const FILES = import.meta.glob<string>('./assets/icones/*.webp', { eager: true, import: 'default' })
/** O ícone da app no material escolhido. */
export function appIconUrl(s: AppStyle): string {
  const file = iconFile(s)
  return (file && FILES[`./assets/icones/${file}.webp`]) || gold
}
