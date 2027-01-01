import { useEffect, useSyncExternalStore } from 'react'
import type { ThemeFiles } from '../../../shared/api'
import { api } from '../data'

/**
 * A arte do tema do urso. Vem do servidor, só para a conta dona do tema, e nunca está no instalador nem no repositório.
 * undefined: ainda a ler; null: esta conta não a tem (a app fica com o tema Ourox).
 */
export interface Arte { rio: string; pesca: string; puxa: string; peixe: string; ri: string }
let arte: Arte | null | undefined
let asking = false
const listeners = new Set<() => void>()
const tell = (): void => listeners.forEach((f) => f())

const url = (files: ThemeFiles, part: keyof Arte, type: string): string => URL.createObjectURL(new Blob([files[part]], { type }))
/** Vai buscar a arte, se ainda não a tiver. */
export function pedirArte(): void {
  if (arte || asking) return
  asking = true
  api().getOwnTheme('urso').then(
    (f) => { arte = f && { rio: url(f, 'rio', 'image/webp'), pesca: url(f, 'pesca', 'video/webm'), puxa: url(f, 'puxa', 'video/webm'), peixe: url(f, 'peixe', 'image/webp'), ri: url(f, 'ri', 'image/webp') } },
    () => { arte = null }
  ).finally(() => { asking = false; tell() })
}
/** para os testes: como se a app tivesse acabado de abrir */
export const esquecerArte = (): void => { arte = undefined; tell() }

const listen = (f: () => void): (() => void) => { listeners.add(f); return () => listeners.delete(f) }
export function useArte(wanted = true): Arte | null | undefined {
  const now = useSyncExternalStore(listen, () => arte)
  useEffect(() => { if (wanted) pedirArte() }, [wanted])
  return now
}

// ---- o que o urso diz ----

let fala: string | null = null
const ouvintes = new Set<() => void>()
/** O ecrã aberto diz ao urso o que há para contar; ao sair, ele cala-se. */
export function useDizer(text: string | null): void {
  useEffect(() => {
    if (!text) return
    fala = text
    ouvintes.forEach((f) => f())
    return () => { if (fala === text) { fala = null; ouvintes.forEach((f) => f()) } }
  }, [text])
}
export const useFala = (): string | null => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f) }, () => fala)

// ---- o urso puxa o peixe ----

/** duração do vídeo em que ele puxa a cana */
const PUXA_MS = 4700
let desde = -Infinity
const rios = new Set<() => void>()
/** Todos os rios à vista mostram o urso a puxar; enquanto dura, pedir outra vez não faz nada. */
export function puxar(): void {
  if (jaVai() !== null) return
  desde = performance.now()
  rios.forEach((f) => f())
}
/** há quantos segundos ele está a puxar; null se não está. Um rio que aparece a meio (a seguir ao arranque) continua daí. */
export const jaVai = (): number | null => { const ms = performance.now() - desde; return ms < PUXA_MS ? ms / 1000 : null }
export const aoPuxar = (f: () => void): (() => void) => { rios.add(f); return () => rios.delete(f) }
