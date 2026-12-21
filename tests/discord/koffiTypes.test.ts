import { describe, it, expect, vi } from 'vitest'
import { coalesce, isDiscordFault, fixSdkLib, fixVoidGetters, protoOnce, watchFriends, withTimeout, type KoffiLoader, type KoffiProtos, type KoffiSpans, type SdkCallbacks, type SdkLib } from '../../src/main/discord/koffiTypes'
import { nameOf } from '../../src/main/discord/nativeSocial'
import { readFileSync } from 'node:fs'

// o mesmo koffi que a @discordkit/native usa: import (ESM), o objeto por defeito
const load = async () => (await import('koffi')).default as unknown as KoffiProtos & { pointer(t: unknown): unknown; register(f: unknown, t: unknown): unknown; unregister(h: unknown): void }

describe('tipos de callback do Discord (koffi)', () => {
  it('com o koffi verdadeiro: a mesma declaração devolve o mesmo tipo e serve para registar callbacks', async () => {
    const koffi = await load()
    protoOnce(koffi)
    protoOnce(koffi) // duas vezes não embrulha duas vezes
    const decl = 'void GambitTesteCallback(uint64_t messageId, void *userData)'
    const a = (koffi.proto as unknown as (d: string) => unknown)(decl)
    const b = (koffi.proto as unknown as (d: string) => unknown)(`void  GambitTesteCallback(uint64_t messageId,  void *userData)`)
    expect(b).toBe(a)
    const h1 = koffi.register(() => undefined, koffi.pointer(a))
    const h2 = koffi.register(() => undefined, koffi.pointer(b))
    koffi.unregister(h1)
    koffi.unregister(h2)
    // um nome repetido com outra assinatura continua a ser um erro
    expect(() => (koffi.proto as unknown as (d: string) => unknown)('int GambitTesteCallback(int x)')).toThrow(/Duplicate type name/)
  })

  it('as declarações repetidas da @discordkit/native 0.4.0 carregam todas', async () => {
    const koffi = await load()
    protoOnce(koffi)
    const proto = koffi.proto as unknown as (d: string) => unknown
    for (let i = 0; i < 2; i++) {
      proto('void MessageCallback(uint64_t messageId, void *userData)')
      proto('void LobbyCallback(uint64_t lobbyId, void *userData)')
      proto('void LobbyMemberCallback(uint64_t lobbyId, uint64_t memberId, void *userData)')
    }
  })

  it('o caminho que falhava na app: subscrever mensagens novas da @discordkit/native', async () => {
    const koffi = await load()
    protoOnce(koffi)
    const msg = await import('@discordkit/native/messaging')
    // um cliente de mentira com o mesmo defineCallback do koffiBackend da biblioteca (koffi.proto)
    const setters: string[] = []
    const lib = {
      func: (decl: string) => () => setters.push(decl.split('(')[0]),
      defineCallback: (decl: string) => (koffi.proto as unknown as (d: string) => unknown)(decl),
      registerCallback: () => ({})
    }
    const client = { lib, handle: {}, trackCallback: () => undefined }
    const sub = msg.onMessageCreated(() => undefined, { client } as never)
    expect(setters).toEqual(['void Discord_Client_SetMessageCreatedCallback'])
    sub()
  })

  it('nomes dos amigos: Username e DisplayName passam a void e o texto lê-se sempre', () => {
    const declared: string[] = []
    // a biblioteca do SDK de mentira: as funções void "devolvem" lixo (false), como no PC do João
    const fake = {
      load: () => ({
        func: (decl: string) => {
          declared.push(decl)
          return () => (decl.startsWith('void') ? undefined : false)
        }
      })
    }
    fixVoidGetters(fake as unknown as KoffiLoader)
    fixVoidGetters(fake as unknown as KoffiLoader)
    const lib = (fake.load as unknown as () => { func(d: string): () => unknown })()
    const username = lib.func('bool Discord_UserHandle_Username(void *self, Discord_String *returnValue)')
    const display = lib.func('bool Discord_UserHandle_DisplayName(void *self, Discord_String *returnValue)')
    const avatar = lib.func('bool Discord_UserHandle_Avatar(void *self, Discord_String *returnValue)')
    expect(username()).toBe(true)
    expect(display()).toBe(true)
    expect(avatar()).toBe(false) // o avatar é mesmo opcional: continua bool
    expect(declared).toEqual([
      'void Discord_UserHandle_Username(void *self, Discord_String *returnValue)',
      'void Discord_UserHandle_DisplayName(void *self, Discord_String *returnValue)',
      'bool Discord_UserHandle_Avatar(void *self, Discord_String *returnValue)'
    ])
  })

  it('o nome a mostrar nunca fica vazio', () => {
    expect(nameOf({ displayName: 'Diogo', username: 'diogo_1' })).toBe('Diogo')
    expect(nameOf({ displayName: '', globalName: 'Dio', username: 'diogo_1' })).toBe('Dio')
    expect(nameOf({ displayName: ' ', username: 'diogo_1' })).toBe('diogo_1')
    expect(nameOf({ displayName: '', username: '' })).toBe('Amigo do Discord')
  })

  it('a página deixa carregar as fotos do Discord', () => {
    const html = readFileSync('src/renderer/index.html', 'utf8')
    const img = /img-src ([^;]+);/.exec(html)?.[1] ?? ''
    expect(img.split(' ')).toContain('https://cdn.discordapp.com')
  })
})

// o koffi com as funções que a @discordkit/native usa para ler listas
type RealKoffi = KoffiSpans & {
  decode(ref: unknown, type: string, len?: number): unknown
  address(ref: unknown): bigint
}
const loadSpans = async (): Promise<RealKoffi> => {
  const koffi = await load()
  protoOnce(koffi)
  await import('@discordkit/native/messaging') // declara o Discord_Span
  return koffi as unknown as RealKoffi
}

// as duas leituras como estão na @discordkit/native 0.4.0 (ffi/koffi-backend.mjs)
const sdkLib = (koffi: RealKoffi): SdkLib & Required<Pick<SdkLib, 'readSpan' | 'readUInt64Span'>> => ({
  readSpan: (span) => {
    const { ptr, size } = koffi.decode(span, 'Discord_Span') as { ptr: bigint; size: number }
    const count = Number(size)
    if (!ptr || count === 0) return []
    return Array.from({ length: count }, (_, i) => ptr + BigInt(i * 8))
  },
  readUInt64Span: (span) => {
    const { ptr, size } = koffi.decode(span, 'Discord_Span') as { ptr: bigint; size: number }
    const count = Number(size)
    if (!ptr || count === 0) return []
    return Array.from({ length: count }, (_, i) => BigInt(koffi.decode(ptr + BigInt(i * 8), 'uint64_t') as number))
  }
})

describe('chat do Discord: listas de mensagens (koffi)', () => {
  it('o erro da app: um span que chega por valor ao callback já vem lido', async () => {
    const koffi = await loadSpans()
    const lib = sdkLib(koffi)
    const mem = koffi.alloc('uint64_t', 2)
    // o que o koffi entrega a um callback "void GetMessagesCallback(void *result, Discord_MessageHandleSpan messages, …)"
    const span = { ptr: koffi.address(mem), size: 2 }
    expect(() => lib.readSpan(span)).toThrow(/expected pointer/)
    fixSdkLib(lib, koffi, () => undefined)
    expect(lib.readSpan(span)).toEqual([span.ptr, span.ptr + 8n])
    koffi.free?.(mem)
  })

  it('ids em lista (uint64) leem-se da memória certa', async () => {
    const koffi = await loadSpans()
    const lib = sdkLib(koffi)
    fixSdkLib(lib, koffi, () => undefined)
    const mem = koffi.alloc('uint64_t', 2)
    ;(koffi.encode as unknown as (...a: unknown[]) => void)(mem, 'uint64_t', [5n, 7n], 2)
    expect(lib.readUInt64Span({ ptr: koffi.address(mem), size: 2 })).toEqual([5n, 7n])
    expect(lib.readUInt64Span({ ptr: 0n, size: 0 })).toEqual([])
    koffi.free?.(mem)
  })

  it('um ponteiro para o span continua a ler-se como antes', async () => {
    const koffi = await loadSpans()
    const lib = sdkLib(koffi)
    fixSdkLib(lib, koffi, () => undefined)
    fixSdkLib(lib, koffi, () => undefined) // duas vezes não embrulha duas vezes
    const mem = koffi.alloc('uint64_t', 3)
    const out = koffi.alloc('Discord_Span', 1)
    koffi.encode(out, 'Discord_Span', { ptr: koffi.address(mem), size: 3 })
    expect(lib.readSpan(out)).toHaveLength(3)
    koffi.free?.(out)
    koffi.free?.(mem)
  })

  it('um erro dentro de um callback do Discord fica registado e não rebenta a app', () => {
    let registered: ((...a: unknown[]) => unknown) | null = null
    const lib: SdkLib = { registerCallback: (_t, fn) => { registered = fn; return 1 } }
    const log = vi.fn()
    fixSdkLib(lib, { alloc: () => null, encode: () => undefined }, log)
    lib.registerCallback?.('GetMessagesCallback', () => { throw new Error('Unexpected Object value') })
    expect(() => registered?.('x')).not.toThrow()
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Unexpected Object value'))
    lib.registerCallback?.('OutroCallback', (a) => `ok ${String(a)}`)
    expect(registered!('y')).toBe('ok y')
  })

  it('um pedido sem resposta acaba em erro em vez de deixar o chat pendurado', async () => {
    vi.useFakeTimers()
    try {
      const never = withTimeout(new Promise<string>(() => undefined), 15_000, 'mensagens')
      const check = expect(never).rejects.toThrow('O Discord não respondeu (mensagens)')
      await vi.advanceTimersByTimeAsync(15_000)
      await check
      await expect(withTimeout(Promise.resolve('ok'), 15_000, 'enviar')).resolves.toBe('ok')
      await expect(withTimeout(Promise.reject(new Error('limite')), 15_000, 'enviar')).rejects.toThrow('limite')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('estados dos amigos do Discord', () => {
  it('liga os avisos de mudança de amigos com as assinaturas do SDK', async () => {
    const koffi = await load()
    protoOnce(koffi)
    const calls: unknown[][] = []
    const callbacks: Array<(...a: unknown[]) => unknown> = []
    const tracked: unknown[] = []
    const lib: SdkCallbacks = {
      func: (decl) => { expect(decl).toMatch(/^void Discord_Client_Set\w+Callback\(void \*self, void \*cb, void \*cbFree, void \*cbUserData\)$/); return (...a) => { calls.push([decl.split('(')[0], ...a]) } },
      // as declarações têm de ser aceites pelo koffi verdadeiro
      defineCallback: (decl) => (koffi.proto as unknown as (d: string) => unknown)(decl),
      registerCallback: (_t, fn) => { callbacks.push(fn); return `cb${callbacks.length}` }
    }
    const onChange = vi.fn()
    expect(watchFriends(lib, 'client', (cb) => tracked.push(cb), onChange, () => undefined)).toBe(4)
    expect(calls.map((c) => c[0])).toEqual([
      'void Discord_Client_SetUserUpdatedCallback',
      'void Discord_Client_SetRelationshipGroupsUpdatedCallback',
      'void Discord_Client_SetRelationshipCreatedCallback',
      'void Discord_Client_SetRelationshipDeletedCallback'
    ])
    expect(calls[0].slice(1)).toEqual(['client', 'cb1', null, null])
    expect(tracked).toEqual(['cb1', 'cb2', 'cb3', 'cb4'])
    callbacks[0](123n, null)
    callbacks[2](5n, true, null)
    expect(onChange).toHaveBeenCalledTimes(2)
  })

  it('um aviso que o SDK não tenha fica de fora sem parar os outros', () => {
    const log = vi.fn()
    const lib: SdkCallbacks = {
      func: (decl) => { if (decl.includes('RelationshipGroups')) throw new Error('Cannot find function'); return () => undefined },
      defineCallback: (d) => d,
      registerCallback: () => 'cb'
    }
    expect(watchFriends(lib, 'client', () => undefined, () => undefined, log)).toBe(3)
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Cannot find function'))
  })

  it('várias mudanças seguidas dão um só aviso', async () => {
    vi.useFakeTimers()
    try {
      const fn = vi.fn()
      const go = coalesce(fn, 3_000)
      go(); go(); go()
      expect(fn).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(3_000)
      expect(fn).toHaveBeenCalledTimes(1)
      go()
      await vi.advanceTimersByTimeAsync(3_000)
      expect(fn).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('rede de segurança do processo principal', () => {
  it('reconhece o erro do Discord da captura do João e deixa passar os outros', () => {
    const e = new TypeError('Unexpected Object value for reference, expected pointer')
    e.stack = `TypeError: Unexpected Object value for reference, expected pointer
    at Object.readSpan (file:///C:/Program%20Files/Achievement%20Gambit/resources/app.asar/node_modules/@discordkit/native/dist/ffi/koffi-backend.mjs:89:32)
    at readMessages (file:///C:/Program%20Files/Achievement%20Gambit/resources/app.asar/node_modules/@discordkit/native/dist/messaging/messages.mjs:102:51)`
    expect(isDiscordFault(e)).toBe(true)
    const other = new Error('Não foi possível ler a base de dados')
    other.stack = 'Error: Não foi possível ler a base de dados\n    at openDatabase (C:\\app\\out\\main\\index.js:10:3)'
    expect(isDiscordFault(other)).toBe(false)
  })
})
