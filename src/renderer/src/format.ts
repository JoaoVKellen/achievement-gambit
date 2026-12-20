const nf = new Intl.NumberFormat('pt-PT', { useGrouping: 'always' } as unknown as Intl.NumberFormatOptions)
const pf = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 })
const hf = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 })

/** Número em pt-PT; o separador de milhares segue os mockups ("1.200"). */
export function fmtNum(n: number): string {
  return nf.format(n).replace(/[\s\u00a0\u202f]/g, '.')
}

/** Percentagem com vírgula decimal: 0,8% · 12% */
export function fmtPct(p: number): string {
  return `${pf.format(p)}%`
}

export function fmtHours(h: number): string {
  return `${hf.format(h)} h`
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()

/** Segundos desde epoch → "hoje", "ontem", "20 dez" (com ano se não for o corrente). */
export function fmtDay(seconds: number, now: Date = new Date()): string {
  const d = new Date(seconds * 1000)
  const diff = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000)
  if (diff === 0) return 'hoje'
  if (diff === 1) return 'ontem'
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

export const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

const WEEKDAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
const FULL_MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function fmtLongDate(now: Date = new Date()): string {
  return `${WEEKDAYS[now.getDay()]}, ${now.getDate()} de ${FULL_MONTHS[now.getMonth()]}`
}

export function greeting(now: Date = new Date()): string {
  const h = now.getHours()
  return h < 6 ? 'Boa noite' : h < 13 ? 'Bom dia' : h < 20 ? 'Boa tarde' : 'Boa noite'
}
