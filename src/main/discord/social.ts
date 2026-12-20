import type { FriendStatus } from '../../shared/api'

export interface SocialUser {
  id: string
  name: string
  avatarUrl: string | null
}

export interface SocialFriend extends SocialUser {
  status: FriendStatus
}

export interface SocialMessage {
  id: string
  authorId: string
  text: string
  /** milissegundos */
  at: number
}

export interface SocialActivity {
  /** nome do jogo */
  details: string
  /** por exemplo "34/42 conquistas" */
  state?: string
  /** milissegundos */
  startedAt: number
}

/**
 * O que o Gambit usa do Discord Social SDK. A ligação real carrega a biblioteca do SDK
 * (discord_partner_sdk.dll, só no instalador); nos testes entra uma imitação.
 */
export interface DiscordSocial {
  /** porque não está disponível (sem SDK, sem ID da app), ou null se está */
  unavailableReason(): string | null
  /** volta a ligar com o acesso guardado; false se não há acesso */
  resume(): Promise<boolean>
  /** abre a página de autorização do Discord */
  connect(): Promise<void>
  disconnect(): Promise<void>
  me(): SocialUser | null
  /** acesso atual (para o servidor de perfis saber quem é), ou null */
  accessToken(): string | null
  /** amigos do Discord (só amigos; bloqueados e pedidos ficam de fora) */
  friends(): SocialFriend[]
  setActivity(activity: SocialActivity | null): Promise<void>
  messages(userId: string, limit: number): Promise<SocialMessage[]>
  send(userId: string, text: string): Promise<void>
  /** amigos, estados ou mensagens mudaram */
  onChange(cb: (kind: 'friends' | 'message', userId?: string) => void): () => void
}

/** Enquanto não há ligação ao SDK: tudo vazio, com a razão. */
export function unavailableSocial(reason: string): DiscordSocial {
  return {
    unavailableReason: () => reason,
    resume: async () => false,
    connect: async () => {
      throw new Error(reason)
    },
    disconnect: async () => undefined,
    me: () => null,
    accessToken: () => null,
    friends: () => [],
    setActivity: async () => undefined,
    messages: async () => [],
    send: async () => {
      throw new Error(reason)
    },
    onChange: () => () => undefined
  }
}
