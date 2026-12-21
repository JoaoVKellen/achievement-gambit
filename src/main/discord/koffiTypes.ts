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
