import { useCallback, useEffect, useRef, useState } from 'react'
import type { DataTopic, OuroxApi, LaunchResult, NativeExeError } from '../../shared/api'

export const api = (): OuroxApi => (window as unknown as { ourox: OuroxApi }).ourox

/**
 * Últimos dados de cada ecrã, para ele abrir já preenchido enquanto lê os novos (por ligação ao núcleo).
 * Só os mais recentes: a pesquisa da Biblioteca cria uma chave por cada texto.
 */
const caches = new WeakMap<OuroxApi, Map<string, unknown>>()
const CACHE_MAX = 40
function cache(): Map<string, unknown> {
  const a = api()
  let m = caches.get(a)
  if (!m) caches.set(a, (m = new Map()))
  return m
}
function remember(key: string, value: unknown): void {
  const m = cache()
  m.delete(key)
  m.set(key, value)
  if (m.size > CACHE_MAX) m.delete(m.keys().next().value as string)
}
const cached = <T,>(key: string | undefined): T | null => (key === undefined ? null : ((cache().get(key) as T | undefined) ?? null))

/** Leituras que se fazem antes de mudar de ecrã; a chave é a mesma que o ecrã passa a useData. */
export const libraryKey = (f: Parameters<OuroxApi['getLibrary']>[0]): string => `library:${JSON.stringify(f)}`
export const gameKey = (id: number): string => `game:${id}`

const PREFETCH_MS = 150
/**
 * Lê os dados de um ecrã antes de o mostrar, para não abrir vazio. Espera no máximo 150 ms:
 * se o núcleo demorar mais, o ecrã abre e preenche-se quando chegarem.
 * fresh: lê sempre, mesmo que já haja dados guardados.
 */
export function prefetch<T>(key: string, load: (a: OuroxApi) => Promise<T>, fresh = false): Promise<void> {
  if (!fresh && cached(key) !== null) return Promise.resolve()
  const read = load(api()).then((d) => remember(key, d), () => undefined)
  return Promise.race([read, new Promise<void>((done) => window.setTimeout(done, PREFETCH_MS))])
}

/**
 * Leituras começadas neste instante, por chave: um aviso acorda todos os sítios ao mesmo tempo, e os
 * que mostram os mesmos dados (o perfil no menu e no ecrã Conquistas) fazem uma só leitura.
 */
const starting = new WeakMap<OuroxApi, Map<string, Promise<unknown>>>()
function sharedRead<T>(key: string | undefined, load: (a: OuroxApi) => Promise<T>): Promise<T> {
  const a = api()
  if (key === undefined) return load(a)
  let m = starting.get(a)
  if (!m) starting.set(a, (m = new Map()))
  const known = m.get(key) as Promise<T> | undefined
  if (known) return known
  const read = load(a)
  m.set(key, read)
  const reads = m
  setTimeout(() => reads.delete(key), 0)
  return read
}

/** Só os avisos gerais: para os jogos, as conquistas, o perfil e as definições, em que nenhum dos assuntos soltos mexe. */
export const GENERAL_ONLY: DataTopic[] = []

/**
 * Vai buscar dados ao núcleo e repete quando o núcleo avisa que mudaram.
 * key: guarda o resultado, para o ecrã abrir com ele da próxima vez (e atualizar logo a seguir).
 * topics: os assuntos que mexem nestes dados, além dos avisos gerais; sem isto, volta a ler com qualquer aviso.
 */
export function useData<T>(load: (a: OuroxApi) => Promise<T>, deps: unknown[], key?: string, topics?: DataTopic[]): { data: T | null; error: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(() => cached<T>(key))
  const [error, setError] = useState(false)
  const loadRef = useRef(load)
  loadRef.current = load
  const keyRef = useRef(key)
  keyRef.current = key
  const topicsRef = useRef(topics)
  topicsRef.current = topics
  const seq = useRef(0)

  const run = useCallback((shared: boolean) => {
    const n = ++seq.current
    const k = keyRef.current
    ;(shared ? sharedRead(k, loadRef.current) : loadRef.current(api())).then(
      (d) => { if (n === seq.current) { if (k !== undefined) remember(k, d); setData(d); setError(false) } },
      () => { if (n === seq.current) { if (k !== undefined) cache().delete(k); setError(true) } }
    )
  }, [])

  useEffect(() => {
    const known = cached<T>(keyRef.current)
    if (known !== null) setData(known)
    run(true)
    const off = api().onDataChanged((about) => {
      const mine = topicsRef.current
      if (!about || !mine || about.some((x) => mine.includes(x))) run(true)
    })
    return () => { seq.current++; off() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const reload = useCallback(() => run(false), [run])
  return { data, error, reload }
}

const LAUNCH_ERRORS: Record<NonNullable<LaunchResult['error']>, string> = {
  'sem-executavel': 'Este jogo não tem executável. Na página do jogo, usa Escolher executável.',
  launcher: 'Não foi possível abrir o launcher.',
  'nao-encontrado': 'Este jogo já não está disponível nesta plataforma.',
  'sem-emulador': 'Não há nenhum emulador para este sistema. Junta um em Definições › Emulação.',
  'sem-heroic': 'Na Steam Deck, os jogos da Epic e da GOG abrem pelo Heroic. Instala-o na loja Discover, no Ambiente de Trabalho, e entra lá na tua conta.',
  'so-windows': 'Esta loja não tem app para a Steam Deck. O jogo só abre no teu PC.',
  'save-em-troca': 'O save deste jogo ainda está a ser reposto. Tenta outra vez daqui a uns segundos.',
  'escolher-emulador': 'Escolhe o emulador para este jogo.',
  'sem-ficheiro': 'Este jogo não tem o ficheiro neste PC. Escolhe-o em Opções do jogo › Escolher ficheiro, ou vê as pastas em Definições › Emulação.'
}

const NATIVE_EXE_ERRORS: Record<NativeExeError, string | null> = {
  cancelado: null,
  'nao-exe': 'Escolhe o ficheiro .exe do jogo.',
  'nao-encontrado': 'Não foi possível encontrar esse ficheiro.',
  proibido: 'Esta pasta tem ficheiros de cracks ou de emuladores da Steam: o Ourox não junta jogos assim.',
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
