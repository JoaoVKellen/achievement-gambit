/** O que usamos do koffi: só a função que declara tipos de callback. */
export interface KoffiProtos {
  proto: (...args: never[]) => unknown
}

const PATCHED = Symbol.for('gambit.koffi.protoOnce')

/**
 * A @discordkit/native 0.4.0 declara o mesmo tipo de callback mais do que uma vez: MessageCallback
 * (mensagens criadas e editadas), LobbyCallback e LobbyMemberCallback, e todos outra vez se o cliente
 * for criado de novo. O koffi recusa nomes repetidos ("Duplicate type name 'MessageCallback'") e o
 * Discord não arrancava. Aqui cada declaração fica guardada: a mesma declaração devolve o mesmo tipo.
 * Uma declaração diferente com um nome já usado continua a dar erro, como deve.
 */
export function protoOnce(koffi: KoffiProtos): void {
  const k = koffi as KoffiProtos & { [PATCHED]?: true }
  if (k[PATCHED]) return
  const original = k.proto.bind(k) as (...args: unknown[]) => unknown
  const seen = new Map<string, unknown>()
  const proto = (...args: unknown[]): unknown => {
    if (args.length !== 1 || typeof args[0] !== 'string') return original(...args)
    const key = args[0].replace(/\s+/g, ' ').trim()
    if (seen.has(key)) return seen.get(key)
    const type = original(args[0])
    seen.set(key, type)
    return type
  }
  k.proto = proto as KoffiProtos['proto']
  k[PATCHED] = true
}

/** O que usamos do koffi para carregar a biblioteca do SDK. */
export interface KoffiLoader {
  load: (...args: never[]) => unknown
}

/**
 * Funções do SDK que a @discordkit/native 0.4.0 declara com `bool` mas que no SDK devolvem `void`
 * (cdiscord.h: `void Discord_UserHandle_Username(Discord_UserHandle*, Discord_String*)`). O `bool` lido
 * é lixo; quando calha ser falso, a biblioteca deita fora o nome e os amigos aparecem sem nome.
 */
export const VOID_STRING_GETTERS = ['Discord_UserHandle_Username', 'Discord_UserHandle_DisplayName']

const LOAD_PATCHED = Symbol.for('gambit.koffi.voidGetters')

/** Declara essas funções como `void` e devolve sempre `true`: o texto vem sempre preenchido. */
export function fixVoidGetters(koffi: KoffiLoader): void {
  const k = koffi as KoffiLoader & { [LOAD_PATCHED]?: true }
  if (k[LOAD_PATCHED]) return
  const load = k.load.bind(k) as (...args: unknown[]) => unknown
  k.load = ((...args: unknown[]) => {
    const lib = load(...args) as { func: (...a: unknown[]) => unknown }
    const func = lib.func.bind(lib)
    lib.func = (...a: unknown[]) => {
      const decl = a[0]
      if (a.length === 1 && typeof decl === 'string') {
        const name = VOID_STRING_GETTERS.find((n) => new RegExp(`^\\s*bool\\s+${n}\\s*\\(`).test(decl))
        if (name) {
          const fn = func(decl.replace(/^\s*bool\s+/, 'void ')) as (...x: unknown[]) => unknown
          return (...x: unknown[]) => {
            fn(...x)
            return true
          }
        }
      }
      return func(...a)
    }
    return lib
  }) as KoffiLoader['load']
  k[LOAD_PATCHED] = true
}

/** O que usamos da biblioteca carregada pela @discordkit/native (client.lib). */
export interface SdkLib {
  readSpan?: (span: unknown) => unknown[]
  readUInt64Span?: (span: unknown) => unknown[]
  registerCallback?: (type: unknown, fn: (...args: unknown[]) => unknown) => unknown
}

/** O que usamos do koffi para voltar a pôr um span em memória. */
export interface KoffiSpans {
  alloc: (type: string, n: number) => unknown
  encode: (ref: unknown, type: string, value: unknown) => void
  free?: (ref: unknown) => void
}

const SPANS_PATCHED = Symbol.for('gambit.discord.spans')

/** Um span que o koffi já leu ({ ptr, size }), em vez de um ponteiro para ele. */
const isDecodedSpan = (v: unknown): v is { ptr: unknown; size: unknown } =>
  typeof v === 'object' && v !== null && !ArrayBuffer.isView(v) && 'ptr' in v && 'size' in v

/**
 * A @discordkit/native 0.4.0 recebe as listas de mensagens por valor nos callbacks (o koffi entrega-as já
 * como { ptr, size }) e depois tenta lê-las como se fossem um ponteiro: "Unexpected Object value for
 * reference, expected pointer", e a app rebentava ao abrir uma conversa. Aqui o span volta a ir para
 * memória antes de ser lido, e um erro dentro de um callback do Discord fica registado em vez de
 * rebentar a app.
 */
export function fixSdkLib(lib: SdkLib, koffi: KoffiSpans, log: (m: string) => void): void {
  const l = lib as SdkLib & { [SPANS_PATCHED]?: true }
  if (l[SPANS_PATCHED]) return
  for (const k of ['readSpan', 'readUInt64Span'] as const) {
    const read = l[k]
    if (typeof read !== 'function') continue
    l[k] = (span: unknown) => {
      if (!isDecodedSpan(span)) return read.call(l, span)
      const out = koffi.alloc('Discord_Span', 1)
      try {
        koffi.encode(out, 'Discord_Span', span)
        return read.call(l, out)
      } finally {
        koffi.free?.(out)
      }
    }
  }
  const register = l.registerCallback
  if (typeof register === 'function') {
    l.registerCallback = (type, fn) =>
      register.call(l, type, (...args: unknown[]) => {
        try {
          return fn(...args)
        } catch (e) {
          log(`Discord: erro num callback (${e instanceof Error ? e.message : String(e)})`)
          return undefined
        }
      })
  }
  l[SPANS_PATCHED] = true
}

/** Um pedido ao Discord que não responde não pode deixar o chat pendurado. */
export function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`O Discord não respondeu (${what})`)), ms)
    p.then(
      (v) => { clearTimeout(t); resolve(v) },
      (e: unknown) => { clearTimeout(t); reject(e) }
    )
  })
}

/** O que usamos da biblioteca do SDK para ligar avisos que a @discordkit/native não liga. */
export interface SdkCallbacks {
  func: (declaration: string) => (...args: unknown[]) => unknown
  defineCallback: (declaration: string) => unknown
  registerCallback: (type: unknown, fn: (...args: unknown[]) => unknown) => unknown
}

/** Avisos do Discord quando um amigo muda (estado, jogo, entrou ou saiu da lista). Assinaturas do cdiscord.h. */
const FRIEND_WATCHERS: Array<[setter: string, callback: string]> = [
  ['void Discord_Client_SetUserUpdatedCallback(void *self, void *cb, void *cbFree, void *cbUserData)', 'void GambitUserUpdatedCallback(uint64_t userId, void *userData)'],
  ['void Discord_Client_SetRelationshipGroupsUpdatedCallback(void *self, void *cb, void *cbFree, void *cbUserData)', 'void GambitRelationshipGroupsUpdatedCallback(uint64_t userId, void *userData)'],
  ['void Discord_Client_SetRelationshipCreatedCallback(void *self, void *cb, void *cbFree, void *cbUserData)', 'void GambitRelationshipCreatedCallback(uint64_t userId, bool isDiscordRelationshipUpdate, void *userData)'],
  ['void Discord_Client_SetRelationshipDeletedCallback(void *self, void *cb, void *cbFree, void *cbUserData)', 'void GambitRelationshipDeletedCallback(uint64_t userId, bool isDiscordRelationshipUpdate, void *userData)']
]

/**
 * A @discordkit/native 0.4.0 só lê a lista de amigos quando pedimos, e o Discord manda os estados (online,
 * ausente…) depois de a ligação ficar pronta. Sem estes avisos a lista ficava com toda a gente "Offline".
 * Devolve quantos avisos ficaram ligados; um que a versão do SDK não tenha fica de fora e é registado.
 */
export function watchFriends(
  lib: SdkCallbacks,
  handle: unknown,
  track: (cb: unknown) => void,
  onChange: () => void,
  log: (m: string) => void
): number {
  let n = 0
  for (const [setter, callback] of FRIEND_WATCHERS) {
    try {
      const set = lib.func(setter)
      const cb = lib.registerCallback(lib.defineCallback(callback), () => onChange())
      track(cb)
      set(handle, cb, null, null)
      n++
    } catch (e) {
      log(`Discord: aviso de amigos indisponível (${e instanceof Error ? e.message : String(e)})`)
    }
  }
  return n
}

/** Junta avisos seguidos num só, para não recarregar a app a cada mudança de estado de um amigo. */
export function coalesce(fn: () => void, ms: number): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  return () => {
    if (timer) return
    timer = setTimeout(() => {
      timer = null
      fn()
    }, ms)
    ;(timer as { unref?: () => void }).unref?.()
  }
}

/**
 * Um erro que vem da ligação ao Discord (a @discordkit/native ou o koffi) e escapou aos outros cuidados.
 * A app regista-o e continua, em vez de mostrar a caixa de erro do processo principal.
 */
export function isDiscordFault(e: unknown): boolean {
  const stack = e instanceof Error ? `${e.message}\n${e.stack ?? ''}` : String(e)
  return /[\\/]@discordkit[\\/]|[\\/]koffi[\\/]|expected pointer|Discord_[A-Za-z]+_/.test(stack)
}
