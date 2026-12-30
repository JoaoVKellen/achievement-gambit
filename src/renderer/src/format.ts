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

/** 24.49, 'EUR' → "24,49 €" */
export function fmtPrice(n: number, currency: string): string {
  try {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency }).format(n).replace(/[\u00a0\u202f]/g, ' ')
  } catch {
    return `${n.toFixed(2).replace('.', ',')} ${currency}`
  }
}

/** Segundos desde epoch → "agora mesmo", "há 5 min", "há 3 horas", "há 2 dias". */
export function fmtAgo(seconds: number, nowMs: number = Date.now()): string {
  const s = Math.max(0, Math.floor(nowMs / 1000) - seconds)
  if (s < 60) return 'agora mesmo'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86_400) {
    const h = Math.floor(s / 3600)
    return `há ${h} ${h === 1 ? 'hora' : 'horas'}`
  }
  const d = Math.floor(s / 86_400)
  return `há ${d} ${d === 1 ? 'dia' : 'dias'}`
}

/** Segundos → "45 min", "2h 14m", "3 h". */
export function fmtDuration(seconds: number): string {
  const m = Math.max(0, Math.round(seconds / 60))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r === 0 ? `${h} h` : `${h}h ${String(r).padStart(2, '0')}m`
}

/** 21:05 */
export function fmtTime(seconds: number): string {
  const d = new Date(seconds * 1000)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 812 KB · 2,4 MB · 1,5 GB */
export function fmtBytes(n: number): string {
  if (n < 1000) return `${n} B`
  if (n < 1e6) return `${Math.round(n / 1000)} KB`
  return n < 1e9 ? `${hf.format(n / 1e6)} MB` : `${hf.format(n / 1e9)} GB`
}
