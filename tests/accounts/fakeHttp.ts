import type { Fetch } from '../../src/main/accounts/types'

export type Route = (url: string, init?: Parameters<Fetch>[1]) => { status: number; body?: unknown; headers?: Record<string, string> } | Error

/** Servidor falso: a primeira rota cujo prefixo coincide responde. Regista os pedidos. */
export interface Call {
  url: string
  auth?: string
  method?: string
  body?: string
  headers?: Record<string, string>
}

export function fakeHttp(routes: Record<string, Route>): { http: Fetch; calls: Call[] } {
  const calls: Call[] = []
  const http: Fetch = async (url, init) => {
    calls.push({ url, auth: init?.headers?.Authorization, method: init?.method, body: init?.body, headers: init?.headers })
    const hit = Object.keys(routes).find((p) => url.startsWith(p))
    if (!hit) return { ok: false, status: 404, json: async () => ({}) }
    const r = routes[hit](url, init)
    if (r instanceof Error) throw r
    const h = r.headers ?? {}
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body, headers: { get: (n: string) => h[n.toLowerCase()] ?? null } }
  }
  return { http, calls }
}

/** Cache em memória para os testes. */
export function memCache(): { get(k: string): string | null; set(k: string, v: string): void; data: Map<string, string> } {
  const data = new Map<string, string>()
  return { get: (k) => data.get(k) ?? null, set: (k, v) => void data.set(k, v), data }
}

export const noCache = { get: (): string | null => null, set: (): void => undefined }
