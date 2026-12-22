import { fmtNum } from './format'

/** Título do aviso de etiquetas ganhas (pop-up e ilha). */
export const tagToastTitle = (names: string[]): string => (names.length === 1 ? names[0] : `Ganhaste ${fmtNum(names.length)} etiquetas`)
