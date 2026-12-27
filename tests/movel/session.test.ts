import { describe, it, expect, beforeEach } from 'vitest'
import { createSession, type Session, type Vault } from '../../src/movel/session'
import type { FetchResult, Link } from '../../src/movel/link'
import type { MobileSnapshot } from '../../src/shared/mobile/snapshot'

const CODE = 'K7QM-2XRA-94TD-HW3P-E1V8-6NCB'
const LINK = { account: 'a', device: 'b', token: 'c', key: {} } as unknown as Link
const snap = (sentAt: number, v = 1): MobileSnapshot => ({ v, sentAt, games: [] }) as unknown as MobileSnapshot
let data: Map<string, unknown>
let vault: Vault
let result: FetchResult
let claim: () => Promise<Link | null>
let etags: (string | null)[]
const make = (): Session => createSession({ vault, claim: () => claim(), fetch: async (_l, etag) => { etags.push(etag); return result } })

beforeEach(() => {
  data = new Map()
  vault = { get: async <T>(k: string) => data.get(k) as T | undefined, set: async (o) => { for (const [k, v] of Object.entries(o)) data.set(k, v) }, clear: async () => data.clear() }
  result = { kind: 'data', snapshot: snap(1), etag: '"1"' }
  claim = async () => LINK
  etags = []
})

describe('sessão do telemóvel', () => {
  it('sem ligação guardada fica por ligar; com o código passa a ligado e guarda tudo', async () => {
    const s = make()
    await s.start()
    expect(s.state()).toMatchObject({ phase: 'por-ligar', snapshot: null })
    expect(await s.pair(CODE.toLowerCase())).toBe('ok')
    expect(s.state()).toMatchObject({ phase: 'ligado', snapshot: { sentAt: 1 }, offline: false })
    result = { kind: 'offline' }
    const again = make()
    await again.start()
    expect(again.state()).toMatchObject({ phase: 'ligado', snapshot: { sentAt: 1 }, offline: true })
  })
  it('diz porque é que o código não serviu', async () => {
    const s = make()
    await s.start()
    expect(await s.pair('K7QM')).toBe('incompleto')
    claim = async () => null
    expect(await s.pair(CODE)).toBe('recusado')
    claim = async () => { throw new TypeError('rede') }
    expect(await s.pair(CODE)).toBe('rede')
    expect(s.state().phase).toBe('por-ligar')
  })
  it('dois toques seguidos não gastam o código duas vezes', async () => {
    let n = 0
    claim = async () => (++n === 1 ? LINK : null)
    const s = make()
    await s.start()
    const [a, b] = await Promise.all([s.pair(CODE), s.pair(CODE)])
    expect([a, b, n]).toEqual(['ok', 'ok', 1])
  })
  it('sem novidades usa o que tem, e pergunta com a versão guardada', async () => {
    const s = make()
    await s.start()
    await s.pair(CODE)
    result = { kind: 'same' }
    await s.refresh()
    expect(etags).toEqual([null, '"1"'])
    expect(s.state()).toMatchObject({ snapshot: { sentAt: 1 }, offline: false })
  })
  it('desligado no PC: apaga tudo e volta a pedir o código', async () => {
    const s = make()
    await s.start()
    await s.pair(CODE)
    result = { kind: 'unlinked' }
    await s.refresh()
    expect(s.state()).toMatchObject({ phase: 'por-ligar', snapshot: null, removed: true })
    expect(data.size).toBe(0)
  })
  it('um resumo de uma versão mais nova não estraga o que está guardado', async () => {
    const s = make()
    await s.start()
    await s.pair(CODE)
    result = { kind: 'data', snapshot: snap(2, 99), etag: '"2"' }
    await s.refresh()
    expect(s.state()).toMatchObject({ snapshot: { sentAt: 1 }, outdated: true })
  })
  it('sem armazenamento (navegação privada) funciona até fechar', async () => {
    vault = { get: async () => { throw new Error() }, set: async () => { throw new Error() }, clear: async () => { throw new Error() } }
    const s = make()
    await s.start()
    expect(await s.pair(CODE)).toBe('ok')
    expect(s.state().phase).toBe('ligado')
  })
})
