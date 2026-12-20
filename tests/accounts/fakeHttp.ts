import type { Fetch } from '../../src/main/accounts/types'

export type Route = (url: string, init?: Parameters<Fetch>[1]) => { status: number; body?: unknown } | Error

/** Servidor falso: a primeira rota cujo prefixo coincide responde. Regista os pedidos. */
export function fakeHttp(routes: Record<string, Route>): { http: Fetch; calls: { url: string; auth?: string }[] } {
  const calls: { url: string; auth?: string }[] = []
  const http: Fetch = async (url, init) => {
    calls.push({ url, auth: init?.headers?.Authorization })
    const hit = Object.keys(routes).find((p) => url.startsWith(p))
    if (!hit) return { ok: false, status: 404, json: async () => ({}) }
    const r = routes[hit](url, init)
    if (r instanceof Error) throw r
    return { ok: r.status >= 200 && r.status < 300, status: r.status, json: async () => r.body }
  }
  return { http, calls }
}
