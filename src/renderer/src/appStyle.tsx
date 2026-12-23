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
import { createContext, useContext, type CSSProperties } from 'react'
import { DEFAULT_APP_STYLE, iconFile, type AppStyle, type CornersKey, type FontKey } from '../../shared/appStyle'
import gold from './assets/app-icon.webp'

/** Personalização em uso (Definições › Aparência), para os ecrãs que não mudam só de cor. */
export const AppStyleContext = createContext<AppStyle>(DEFAULT_APP_STYLE)
export const useAppStyle = (): AppStyle => useContext(AppStyleContext)

const INTER = 'Inter, system-ui, sans-serif'
/** body: a letra de toda a app; title: só os títulos (píxel e cartaz cansam em texto corrido) */
export const FONT_STACKS: Record<FontKey, { body: string; title: string }> = {
  atual: { body: INTER, title: INTER },
  redonda: { body: `Nunito, ${INTER}`, title: `Nunito, ${INTER}` },
  tecnica: { body: `"Chakra Petch", ${INTER}`, title: `"Chakra Petch", ${INTER}` },
  maquina: { body: `"IBM Plex Mono", ui-monospace, monospace`, title: `"IBM Plex Mono", ui-monospace, monospace` },
  pixel: { body: INTER, title: `"Pixelify Sans", ${INTER}` },
  cartaz: { body: INTER, title: `Bangers, Impact, ${INTER}` }
}
const RADIUS: Record<CornersKey, { r: string; pill: string }> = {
  retos: { r: '0.15', pill: '3px' },
  suaves: { r: '1', pill: '999px' },
  redondos: { r: '1.5', pill: '999px' }
}

/** Variáveis e letra da raiz da app; os cantos leem-nas em rad() e os títulos em .ag-root h1, h2. */
export function rootStyle(s: AppStyle): CSSProperties {
  const f = FONT_STACKS[s.font]
  const c = RADIUS[s.corners]
  return { fontFamily: f.body, '--ag-title': f.title, '--ag-body': f.body, '--ag-r': c.r, '--ag-pill': c.pill } as CSSProperties
}

const FILES = import.meta.glob<string>('./assets/icones/*.webp', { eager: true, import: 'default' })
/** O ícone da app no material escolhido. */
export function appIconUrl(s: AppStyle): string {
  const file = iconFile(s)
  return (file && FILES[`./assets/icones/${file}.webp`]) || gold
}
