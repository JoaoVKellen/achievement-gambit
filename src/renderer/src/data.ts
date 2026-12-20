import { useCallback, useEffect, useRef, useState } from 'react'
import type { GambitApi, LaunchResult, Platform } from '../../shared/api'

export const api = (): GambitApi => (window as unknown as { gambit: GambitApi }).gambit

/** Vai buscar dados ao núcleo e repete quando o núcleo avisa que mudaram. */
export function useData<T>(load: (a: GambitApi) => Promise<T>, deps: unknown[]): { data: T | null; error: boolean } {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState(false)
  const loadRef = useRef(load)
  loadRef.current = load
  const seq = useRef(0)

  const run = useCallback(() => {
    const n = ++seq.current
    loadRef.current(api()).then(
      (d) => { if (n === seq.current) { setData(d); setError(false) } },
      () => { if (n === seq.current) setError(true) }
    )
  }, [])

  useEffect(() => {
    run()
    const off = api().onDataChanged(run)
    return () => { seq.current++; off() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, error }
}

const LAUNCH_ERRORS: Record<NonNullable<LaunchResult['error']>, string> = {
  'sem-executavel': 'Não encontrei o executável deste jogo.',
  launcher: 'Não foi possível abrir o launcher.',
  'nao-encontrado': 'Este jogo já não está disponível nesta plataforma.'
}

export function launchMessage(r: LaunchResult): string | null {
  if (r.ok) return null
  return r.error ? LAUNCH_ERRORS[r.error] : 'Não foi possível abrir o jogo.'
}

/** Jogar / instalar com mensagem de erro em português. */
export function useLaunch(): {
  message: string | null
  play: (gameId: number, platform?: Platform) => Promise<void>
  install: (gameId: number, platform: Platform) => Promise<void>
} {
  const [message, setMessage] = useState<string | null>(null)
  const handle = async (p: Promise<LaunchResult>): Promise<void> => {
    try { setMessage(launchMessage(await p)) } catch { setMessage('Não foi possível abrir o jogo.') }
  }
  return {
    message,
    play: (id, platform) => handle(api().play(id, platform)),
    install: (id, platform) => handle(api().install(id, platform))
  }
}
