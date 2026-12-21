import { useCallback, useEffect, useRef, useState } from 'react'
import type { GambitApi, LaunchResult, NativeExeError } from '../../shared/api'

export const api = (): GambitApi => (window as unknown as { gambit: GambitApi }).gambit

/** Vai buscar dados ao núcleo e repete quando o núcleo avisa que mudaram. */
export function useData<T>(load: (a: GambitApi) => Promise<T>, deps: unknown[]): { data: T | null; error: boolean; reload: () => void } {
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

  return { data, error, reload: run }
}

const LAUNCH_ERRORS: Record<NonNullable<LaunchResult['error']>, string> = {
  'sem-executavel': 'Este jogo não tem executável. Na página do jogo, usa Escolher executável.',
  launcher: 'Não foi possível abrir o launcher.',
  'nao-encontrado': 'Este jogo já não está disponível nesta plataforma.',
  'sem-emulador': 'Não há nenhum emulador para este sistema. Junta um em Definições › Emulação.',
  'escolher-emulador': 'Escolhe o emulador para este jogo.',
  'sem-ficheiro': 'Este jogo não tem o ficheiro neste PC. Escolhe-o em Opções do jogo › Escolher ficheiro, ou vê as pastas em Definições › Emulação.'
}

const NATIVE_EXE_ERRORS: Record<NativeExeError, string | null> = {
  cancelado: null,
  'nao-exe': 'Escolhe o ficheiro .exe do jogo.',
  'nao-encontrado': 'Não foi possível encontrar esse ficheiro.',
  proibido: 'Esta pasta tem ficheiros de cracks ou de emuladores da Steam: o Gambit não junta jogos assim.',
  loja: 'Este jogo abre pela loja onde o tens.'
}

/** Mensagem de Escolher executável / Adicionar jogo (null quando correu bem ou foi cancelado). */
export function nativeExeMessage(r: { ok: true } | { ok: false; error: NativeExeError }): string | null {
  return r.ok ? null : NATIVE_EXE_ERRORS[r.error]
}

export function launchMessage(r: LaunchResult): string | null {
  if (r.ok) return null
  if (r.error === 'launcher' && r.system) return 'O emulador não abriu. Vê em Definições › Emulação se ainda está na mesma pasta.'
  return r.error ? LAUNCH_ERRORS[r.error] : 'Não foi possível abrir o jogo.'
}
