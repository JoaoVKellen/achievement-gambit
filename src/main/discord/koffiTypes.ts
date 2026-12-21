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
