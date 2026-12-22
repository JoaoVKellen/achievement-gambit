import { describe, expect, it, vi } from 'vitest'
import { createSceneReader } from '../src/main/overlay/scene'
import type { SceneLight } from '../src/shared/sceneLight'

const scene = (v = 90): SceneLight => ({ width: 1, height: 1, rgb: [v, v, v] })

describe('ler a luz do ecrã', () => {
  it('lê o ecrã onde está o overlay', async () => {
    const grab = vi.fn(async (id: number) => scene(id * 100))
    expect((await createSceneReader({ grab, displayId: () => 2 }).read())?.rgb).toEqual([200, 200, 200])
    expect(grab).toHaveBeenCalledWith(2)
  })

  it('desligado ou sem overlay à vista não captura nada', async () => {
    const grab = vi.fn(async () => scene())
    expect(await createSceneReader({ grab, displayId: () => null }).read()).toBeNull()
    expect(grab).not.toHaveBeenCalled()
  })

  it('pedidos ao mesmo tempo partilham a mesma leitura', async () => {
    const grab = vi.fn(async () => scene())
    const r = createSceneReader({ grab, displayId: () => 1 })
    await Promise.all([r.read(), r.read()])
    expect(grab).toHaveBeenCalledTimes(1)
  })

  it('um ecrã preto não dá cores', async () => {
    expect(await createSceneReader({ grab: async () => scene(0), displayId: () => 1 }).read()).toBeNull()
  })

  it('ao fim de 3 falhas espera um minuto', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    let t = 0
    const grab = vi.fn(async (): Promise<SceneLight | null> => { throw new Error('sem captura') })
    const r = createSceneReader({ grab, displayId: () => 1, now: () => t })
    for (let i = 0; i < 5; i++) expect(await r.read()).toBeNull()
    expect(grab).toHaveBeenCalledTimes(3)
    t = 61_000
    await r.read()
    expect(grab).toHaveBeenCalledTimes(4)
    warn.mockRestore()
  })

  it('ligar a captura demora e não conta; uma leitura lenta depois disso espaça as seguintes', async () => {
    let t = 0
    const grab = vi.fn(async () => { t += 400; return scene() })
    const r = createSceneReader({ grab, displayId: () => 1, now: () => t })
    await r.read()
    const b = await r.read()
    expect(grab).toHaveBeenCalledTimes(2)
    expect(await r.read()).toBe(b)
    expect(grab).toHaveBeenCalledTimes(2)
    t += 5000
    await r.read()
    expect(grab).toHaveBeenCalledTimes(3)
  })
})
