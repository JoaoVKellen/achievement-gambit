import type { AccountId } from '../../shared/api'
import type { Platform } from '../db/repo'

export type Fetch = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string; redirect?: 'follow' | 'manual' }
) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
  /** cabeçalhos da resposta (Retry-After e limites de pedidos) */
  headers?: { get(name: string): string | null }
}>

/** Pequena cache persistente (guardada na base de dados) para evitar pedidos repetidos à loja. */
export interface ProviderCache {
  get(key: string): string | null
  set(key: string, value: string): void
}

/** Conquista oficial vinda da conta da loja. */
export interface AccountAchievement {
  apiName: string
  name: string
  description: string | null
  iconUrl: string | null
  rarityPct: number | null
  /** segundos desde epoch, ou null se ainda bloqueada */
  unlockedAt: number | null
}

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
  /**
   * Sessão do navegador guardada entre arranques (Rockstar): o login fica nela em vez de ser apagado no fim.
   * Por omissão a janela de login usa uma sessão temporária e apaga-a.
   */
  partition?: string
  /** Pedidos próprios desta loja (Rockstar: correm dentro da página do Social Club); por omissão, o fetch da app. */
  readonly http?: Fetch
  /**
   * PlayStation: depois do login a loja leva a uma página sua (matches); a janela abre então
   * a página `next`, de onde se lê o código (codePage).
   */
  afterLogin?: { matches(url: string): boolean; next: string }
  /** Lê o código de autorização do endereço final do login. */
  captureCode(url: string): string | null
  /**
   * Lojas que devolvem o código numa página JSON própria (Epic): diz se este endereço é essa página,
   * e lê o código do texto dela. Só é usado nesse endereço exato da loja.
   */
  codePage?: {
    matches(url: string): boolean
    /** o que ler na página (por omissão, o texto dela); a Ubisoft guarda a sessão no armazenamento local */
    script?: string
    parse(text: string): string | null
  }
  exchange(code: string, http: Fetch, nowSec: number): Promise<Credentials>
  refresh(c: Credentials, http: Fetch, nowSec: number): Promise<Credentials>
  userName(c: Credentials, http: Fetch): Promise<string>
  listGames(c: Credentials, http: Fetch, cache: ProviderCache): Promise<AccountGame[]>
  /** Conquistas oficiais por jogo (identificador da loja), quando a loja as dá. */
  /** achievements() serve para ler só um jogo, sem passar por listGames: lê-se durante o jogo (as outras lojas, só ao fechá-lo) */
  readsOneGame?: true
  achievements?(c: Credentials, http: Fetch, cache: ProviderCache, games: AccountGame[]): Promise<Map<string, AccountAchievement[]>>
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
