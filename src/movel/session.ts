/** O que a app do telemóvel sabe: se está ligada, os últimos dados e se conseguiu falar com o servidor. */
import { CODE_LENGTH, codeFromLink, normalizeCode } from '../shared/mobile/crypto'
import { SNAPSHOT_VERSION, type MobileSnapshot } from '../shared/mobile/snapshot'
import type { FetchResult, Link } from './link'

export interface SessionState {
  phase: 'a-abrir' | 'por-ligar' | 'ligado'
  snapshot: MobileSnapshot | null
  /** a última tentativa falhou: mostra-se o que estava guardado */
  offline: boolean
  /** o PC tem uma versão mais nova do que esta app */
  outdated: boolean
  /** foi o PC que desligou este telemóvel */
  removed: boolean
}
export type PairResult = 'ok' | 'incompleto' | 'recusado' | 'rede'

export interface Vault {
  get<T>(key: string): Promise<T | undefined>
  set(values: Record<string, unknown>): Promise<void>
  clear(): Promise<void>
}
export interface SessionDeps {
  vault: Vault
  claim(code: string): Promise<Link | null>
  fetch(link: Link, etag: string | null): Promise<FetchResult>
}
export interface Session {
  state(): SessionState
  subscribe(f: () => void): () => void
  start(): Promise<void>
  /** raw: o código escrito à mão ou o endereço lido no QR */
  pair(raw: string): Promise<PairResult>
  refresh(): Promise<void>
  /** desliga este telemóvel do lado de cá */
  forget(): Promise<void>
}

const EMPTY: SessionState = { phase: 'por-ligar', snapshot: null, offline: false, outdated: false, removed: false }

export function createSession({ vault, claim, fetch }: SessionDeps): Session {
  let state: SessionState = { ...EMPTY, phase: 'a-abrir' }
  let link: Link | null = null
  let etag: string | null = null
  let pairing: Promise<PairResult> | null = null
  let refreshing: Promise<void> | null = null
  const listeners = new Set<() => void>()
  const update = (next: Partial<SessionState>): void => {
    state = { ...state, ...next }
    listeners.forEach((f) => f())
  }
  // sem armazenamento (navegação privada) a app funciona na mesma, só não se lembra
  const save = (values: Record<string, unknown>): Promise<void> => vault.set(values).catch(() => undefined)
  const wipe = async (removed: boolean): Promise<void> => {
    link = etag = null
    await vault.clear().catch(() => undefined)
    update({ ...EMPTY, removed })
  }

  const load = async (): Promise<void> => {
    const from = link
    if (!from) return
    const r = await fetch(from, etag)
    // entretanto desligou-se ou ligou-se a outro PC
    if (from !== link) return
    if (r.kind === 'unlinked') return wipe(true)
    if (r.kind === 'offline') return update({ offline: true })
    if (r.kind === 'same') return update({ offline: false })
    if (r.snapshot.v > SNAPSHOT_VERSION) return update({ offline: false, outdated: true })
    etag = r.etag
    await save({ snapshot: r.snapshot, etag })
    update({ snapshot: r.snapshot, offline: false, outdated: false })
  }
  const refresh = (): Promise<void> => (refreshing ??= load().finally(() => { refreshing = null }))

  const connect = async (raw: string): Promise<PairResult> => {
    const code = codeFromLink(raw) ?? normalizeCode(raw)
    if (!code) return 'incompleto'
    try {
      const found = await claim(code)
      if (!found) return 'recusado'
      link = found
      etag = null
      await save({ link: found })
      update({ ...EMPTY, phase: 'ligado' })
      await refresh()
      return 'ok'
    } catch {
      return 'rede'
    }
  }

  return {
    state: () => state,
    subscribe(f) {
      listeners.add(f)
      return () => void listeners.delete(f)
    },
    async start() {
      try {
        link = (await vault.get<Link>('link')) ?? null
        etag = (await vault.get<string>('etag')) ?? null
        const snapshot = (await vault.get<MobileSnapshot>('snapshot')) ?? null
        if (!snapshot) etag = null
        update({ ...EMPTY, phase: link ? 'ligado' : 'por-ligar', snapshot })
      } catch {
        update({ ...EMPTY })
      }
      await refresh()
    },
    pair: (raw) => (pairing ??= connect(raw).finally(() => { pairing = null })),
    refresh,
    forget: () => wipe(false)
  }
}

export const isCompleteCode = (raw: string): boolean => (normalizeCode(raw)?.length ?? 0) === CODE_LENGTH

/** Guarda no IndexedDB (e não no localStorage): cabe mais e aceita a chave que não se pode ler. */
export function indexedVault(name = 'ourox'): Vault {
  let opened: Promise<IDBDatabase> | null = null
  const db = (): Promise<IDBDatabase> => (opened ??= new Promise((ok, fail) => {
    const r = indexedDB.open(name, 1)
    r.onupgradeneeded = () => void r.result.createObjectStore('dados')
    r.onsuccess = () => ok(r.result)
    r.onerror = () => { opened = null; fail(r.error) }
  }))
  const write = async (job: (s: IDBObjectStore) => void): Promise<void> => {
    const tx = (await db()).transaction('dados', 'readwrite')
    job(tx.objectStore('dados'))
    await new Promise<void>((ok, fail) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => fail(tx.error) })
  }
  return {
    async get<T>(key: string) {
      const r = (await db()).transaction('dados').objectStore('dados').get(key)
      return new Promise<T | undefined>((ok, fail) => { r.onsuccess = () => ok(r.result as T | undefined); r.onerror = () => fail(r.error) })
    },
    set: (values) => write((s) => { for (const [k, v] of Object.entries(values)) s.put(v, k) }),
    clear: () => write((s) => void s.clear())
  }
}
