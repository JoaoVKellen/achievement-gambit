import { describe, it, expect } from 'vitest'
import { fixVoidGetters, protoOnce, type KoffiLoader, type KoffiProtos } from '../../src/main/discord/koffiTypes'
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
