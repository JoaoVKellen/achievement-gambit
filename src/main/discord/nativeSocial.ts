import { posix, win32 } from 'node:path'
import type { Cipher, SecretStore } from '../secrets'
import type { FileSystem } from '../platform/types'
import type { FriendStatus } from '../../shared/api'
import { coalesce, fixSdkLib, fixVoidGetters, protoOnce, watchFriends, withTimeout, type KoffiLoader, type KoffiProtos, type KoffiSpans, type SdkCallbacks, type SdkLib } from './koffiTypes'
import { unavailableSocial, type DiscordSocial, type SocialFriend, type SocialMessage, type SocialUser } from './social'

/** acesso do Discord guardado cifrado, como o das lojas */
const TOKEN_FILE = 'discord-token.bin'

export interface NativeSocialDeps {
  appId: string
  /** caminho da biblioteca do Social SDK (.dll no Windows, .so na Steam Deck) */
  libraryPath: string
  fs: FileSystem
  store: SecretStore
  cipher: Cipher
  log(m: string): void
}

const STATUS: Record<string, FriendStatus> = { online: 'online', streaming: 'online', idle: 'idle', dnd: 'dnd' }

/** nome a mostrar: o do perfil, o global, o de utilizador; nunca vazio */
export const nameOf = (u: { displayName?: string; globalName?: string; username?: string }): string =>
  u.displayName?.trim() || u.globalName?.trim() || u.username?.trim() || 'Amigo do Discord'

const avatarOf = (u: { id: string; avatar?: string }): string | null =>
  u.avatar && /^(a_)?[0-9a-f]{32}$/.test(u.avatar) ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : null

/**
 * Ligação ao Discord Social SDK pela @discordkit/native. Sem ID da app ou sem a biblioteca do SDK
 * (só vem no instalador), devolve a versão "indisponível".
 */
export async function createNativeSocial(deps: NativeSocialDeps): Promise<DiscordSocial> {
  if (!/^\d{15,25}$/.test(deps.appId)) return unavailableSocial('O Discord ainda não está configurado nesta versão.')
  if (!(await deps.fs.exists(deps.libraryPath).catch(() => false))) return unavailableSocial('Falta a biblioteca do Discord nesta instalação.')
  if (!deps.cipher.isAvailable()) return unavailableSocial('O sistema não deixa guardar o acesso do Discord cifrado.')

  // antes de a biblioteca declarar os callbacks: tipos repetidos deixam de impedir o arranque
  const koffi = await import('koffi')
  protoOnce((koffi.default ?? koffi) as unknown as KoffiProtos)
  fixVoidGetters((koffi.default ?? koffi) as unknown as KoffiLoader)
  const dk = await import('@discordkit/native')
  const auth = await import('@discordkit/native/auth')
  const users = await import('@discordkit/native/users')
  const rel = await import('@discordkit/native/relationships')
  const presence = await import('@discordkit/native/presence')
  const msg = await import('@discordkit/native/messaging')

  let token: string | null = null
  const tokenStore = {
    async load() {
      const b = deps.store.read(TOKEN_FILE)
      if (!b) return undefined
      try {
        const t = JSON.parse(deps.cipher.decrypt(b)) as { accessToken: string; refreshToken: string; expiresAt: number; scopes: string }
        token = t.accessToken
        return t
      } catch {
        return undefined
      }
    },
    async save(t: { accessToken: string; refreshToken: string; expiresAt: number; scopes: string }) {
      token = t.accessToken
      deps.store.write(TOKEN_FILE, deps.cipher.encrypt(JSON.stringify(t)))
    },
    async clear() {
      token = null
      deps.store.remove(TOKEN_FILE)
    }
  }

  const client = dk.createClient({ applicationId: deps.appId, libraryPath: deps.libraryPath, tokenStore, minLogSeverity: 'warning' })
  fixSdkLib((client as unknown as { lib: SdkLib }).lib, (koffi.default ?? koffi) as unknown as KoffiSpans, deps.log)
  const opts = { client }
  const listeners = new Set<(kind: 'friends' | 'message', userId?: string) => void>()
  const emit = (kind: 'friends' | 'message', userId?: string): void => listeners.forEach((l) => l(kind, userId))
  dk.subscribe(client.status, (s) => {
    if (s === 'ready') emit('friends')
  })
  // os estados dos amigos chegam depois da ligação: o Discord avisa e a lista volta a ler-se
  const sdk = client as unknown as { lib: SdkCallbacks; handle: unknown; trackCallback?: (cb: unknown) => void }
  watchFriends(sdk.lib, sdk.handle, (cb) => sdk.trackCallback?.(cb), coalesce(() => emit('friends'), 3_000), deps.log)
  msg.onMessageCreated((id) => {
    const m = msg.getMessage(id, opts)
    emit('message', m?.authorId ? String(m.authorId) : undefined)
  }, opts)

  const ready = (): boolean => client.status.get() === 'ready'

  return {
    unavailableReason: () => null,
    resume: () => auth.resumeSession(opts),
    connect: () => auth.startSession({ client, scopes: 'communication' }),
    async disconnect() {
      await auth.endSession(opts)
    },
    me(): SocialUser | null {
      if (!ready()) return null
      const u = users.getCurrentUser(opts)
      return u ? { id: String(u.id), name: nameOf(u), avatarUrl: avatarOf({ id: String(u.id), avatar: u.avatar }) } : null
    },
    accessToken: () => token,
    friends(): SocialFriend[] {
      if (!ready()) return []
      return rel
        .getRelationships(opts)
        .filter((r) => r.discordType === 'friend' && r.user)
        .map((r) => {
          const u = r.user as NonNullable<typeof r.user>
          return { id: String(u.id), name: nameOf(u), avatarUrl: avatarOf({ id: String(u.id), avatar: u.avatar }), status: STATUS[u.status] ?? 'offline' }
        })
    },
    async setActivity(a) {
      if (!ready()) return
      if (!a) return presence.clearActivity(opts)
      await presence.setActivity({ type: 'playing', details: a.details.slice(0, 120), state: a.state?.slice(0, 120), timestamps: { start: a.startedAt } }, opts)
    },
    async messages(userId, limit): Promise<SocialMessage[]> {
      const list = await withTimeout(msg.getUserMessages(userId as never, limit, opts), 15_000, 'mensagens')
      return list.map((m) => ({ id: String(m.id), authorId: String(m.authorId), text: m.content, at: m.sentTimestamp }))
    },
    async send(userId, text) {
      await withTimeout(msg.sendUserMessage(userId as never, text, opts), 15_000, 'enviar')
    },
    onChange(cb) {
      listeners.add(cb)
      return () => listeners.delete(cb)
    }
  }
}

/** onde está a biblioteca do Social SDK: no instalador em resources\discord, em desenvolvimento em build\discord */
export function sdkLibraryPath(resourcesPath: string | undefined, cwd: string, file: string): string {
  const { join } = file.endsWith('.dll') ? win32 : posix
  return resourcesPath && !/node_modules/i.test(resourcesPath) ? join(resourcesPath, 'discord', file) : join(cwd, 'build', 'discord', file)
}
