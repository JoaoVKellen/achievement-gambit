import type { AccountId } from '../../shared/api'
import type { Platform } from '../db/repo'

export type Fetch = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
}>

/** Autorização devolvida pela loja. Guardada cifrada; nunca enviada à interface nem aos registos. */
export interface Credentials {
  accessToken: string
  refreshToken: string | null
  /** segundos desde epoch */
  expiresAt: number
  userId: string
  /** campos extra que uma loja precise (por exemplo, um bilhete de sessão) */
  extra?: Record<string, string>
}

export interface AccountGame {
  platformGameId: string
  name: string
  coverUrl: string | null
  /** horas oficiais da loja, em minutos, quando a loja as dá */
  playtimeMinutes: number | null
  /** jogo de subscrição (Ubisoft+, EA Play, Game Pass) */
  subscription?: boolean
}

/** A loja recusou a autorização: a conta passa a "Ligação expirada". */
export class AccountExpiredError extends Error {}
/** Sem ligação à loja: tenta-se outra vez no próximo ciclo. */
export class AccountOfflineError extends Error {}

/** Cada loja é um módulo isolado com esta interface. */
export interface AccountProvider {
  id: AccountId
  platform: Platform
  /** Página oficial de login. */
  loginUrl: string
  /** Domínios onde a janela de login pode navegar. */
  allowedHosts: string[]
  /** Lê o código de autorização do endereço final do login (nunca o conteúdo da página). */
  captureCode(url: string): string | null
  exchange(code: string, http: Fetch, nowSec: number): Promise<Credentials>
  refresh(c: Credentials, http: Fetch, nowSec: number): Promise<Credentials>
  userName(c: Credentials, http: Fetch): Promise<string>
  listGames(c: Credentials, http: Fetch): Promise<AccountGame[]>
}

export function hostAllowed(url: string, hosts: string[]): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    return hosts.some((h) => u.hostname === h || u.hostname.endsWith('.' + h))
  } catch {
    return false
  }
}

/** Pedido JSON com erros normalizados (401/403 = expirada; rede = offline). */
export async function getJson(http: Fetch, url: string, init?: Parameters<Fetch>[1]): Promise<unknown> {
  let res
  try {
    res = await http(url, init)
  } catch (e) {
    throw new AccountOfflineError(e instanceof Error ? e.message : String(e))
  }
  if (res.status === 401 || res.status === 403) throw new AccountExpiredError(`HTTP ${res.status}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}
