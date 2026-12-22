import { describe, expect, it, vi } from 'vitest'
import { createSceneReader, type SceneSource } from '../src/main/overlay/scene'

const src = (id: string, v = 90): SceneSource => ({
  display_id: id,
  thumbnail: { isEmpty: () => false, getSize: () => ({ width: 1, height: 1 }), toBitmap: () => [v, v, v, 255] }
})

describe('ler a luz do ecrã', () => {
  it('lê o ecrã onde está o overlay e pede só a miniatura', async () => {
    const sources = vi.fn(async () => [src('1', 10), src('2', 200)])
    const r = createSceneReader({ sources, displayId: () => 2, enabled: () => true })
    expect((await r.read())?.rgb).toEqual([200, 200, 200])
    expect(sources).toHaveBeenCalledWith({ width: 32, height: 18 })
  })

  it('desligado ou sem overlay à vista não captura nada', async () => {
    const sources = vi.fn(async () => [src('1')])
    expect(await createSceneReader({ sources, displayId: () => 1, enabled: () => false }).read()).toBeNull()
    expect(await createSceneReader({ sources, displayId: () => null, enabled: () => true }).read()).toBeNull()
    expect(sources).not.toHaveBeenCalled()
  })

  it('pedidos ao mesmo tempo partilham a mesma leitura', async () => {
    const sources = vi.fn(async () => [src('1')])
    const r = createSceneReader({ sources, displayId: () => 1, enabled: () => true })
    await Promise.all([r.read(), r.read()])
    expect(sources).toHaveBeenCalledTimes(1)
  })

  it('com vários ecrãs e nenhum igual, não adivinha', async () => {
    const r = createSceneReader({ sources: async () => [src('', 10), src('', 20)], displayId: () => 1, enabled: () => true })
    expect(await r.read()).toBeNull()
  })

  it('ao fim de 3 falhas espera um minuto', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let t = 0
    const sources = vi.fn(async (): Promise<SceneSource[]> => { throw new Error('sem captura') })
    const r = createSceneReader({ sources, displayId: () => 1, enabled: () => true, now: () => t })
    for (let i = 0; i < 5; i++) expect(await r.read()).toBeNull()
    expect(sources).toHaveBeenCalledTimes(3)
    t = 61_000
    await r.read()
    expect(sources).toHaveBeenCalledTimes(4)
    warn.mockRestore()
  })

  it('uma leitura lenta espaça as seguintes e devolve a última', async () => {
    let t = 0
    const sources = vi.fn(async () => { t += 400; return [src('1')] })
    const r = createSceneReader({ sources, displayId: () => 1, enabled: () => true, now: () => t })
    const a = await r.read()
    expect(await r.read()).toBe(a)
    expect(sources).toHaveBeenCalledTimes(1)
    t += 5000
    await r.read()
    expect(sources).toHaveBeenCalledTimes(2)
  })
})
