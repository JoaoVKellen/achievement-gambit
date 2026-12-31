// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PARTICLES } from '../../src/shared/cosmetics'
import { CENAS } from '../../src/renderer/src/particulas/cenas'
import { Motor, amostra } from '../../src/renderer/src/particulas/motor'

/** Um pincel que anota o que se desenhou e recusa números inválidos. */
function brush(): { g: CanvasRenderingContext2D; drawn: () => number; bad: string[] } {
  let n = 0
  const bad: string[] = []
  const g = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => {
      if (k in o) return o[k]
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop: () => {} })
      return (...args: unknown[]) => {
        if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) bad.push(`${k}(${args.join(',')})`)
        if (['fill', 'stroke', 'fillRect', 'fillText', 'drawImage'].includes(k)) n++
      }
    },
    set: (o, k: string, v) => { o[k] = v; if (typeof v === 'number' && !Number.isFinite(v)) bad.push(`${k}=${v}`); return true }
  })
  return { g: g as unknown as CanvasRenderingContext2D, drawn: () => n, bad }
}
const run = (cena: keyof typeof CENAS, op: Partial<ConstructorParameters<typeof Motor>[1]> = {}, seconds = 6): { m: Motor; b: ReturnType<typeof brush> } => {
  const b = brush()
  const m = new Motor(b.g, { cena, quantidade: 1, velocidade: 1, cor: null, ...op })
  m.mede(340, 520)
  for (let i = 0; i < seconds * 30; i++) m.passo(1 / 30)
  return { m, b }
}

describe('partículas', () => {
  // o jsdom não tem canvas; os brilhos guardados precisam de um
  beforeEach(() => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => brush().g) as never) })
  afterEach(() => { vi.restoreAllMocks() })

  it('há uma cena desenhada por cada opção', () => {
    expect(Object.keys(CENAS).sort()).toEqual(PARTICLES.map((p) => p.key).filter((k) => k !== 'nenhuma').sort())
  })

  it.each(Object.keys(CENAS) as (keyof typeof CENAS)[])('%s desenha durante seis segundos sem números inválidos, também com o rato em cima', (cena) => {
    const { m, b } = run(cena)
    m.rato(120, 200)
    for (let i = 0; i < 60; i++) m.passo(1 / 30)
    expect(b.bad).toEqual([])
    expect(b.drawn()).toBeGreaterThan(20)
    expect(m.vivas).toBeGreaterThan(0)
  })

  it('mais quantidade são mais partículas, com um teto', () => {
    expect(run('neve', { quantidade: 2 }).m.vivas).toBeGreaterThan(run('neve', { quantidade: 0.3 }).m.vivas * 3)
    const { m } = run('poeira', { quantidade: 2 }, 0.1)
    m.mede(4000, 3000)
    for (let i = 0; i < 90; i++) m.passo(1 / 30)
    expect(m.vivas).toBeLessThanOrEqual(900)
  })

  it('sem tamanho não faz nada, e recomeçar volta à salva', () => {
    const b = brush()
    const m = new Motor(b.g, { cena: 'confetis', quantidade: 1, velocidade: 1, cor: null })
    m.passo(1 / 30)
    expect(b.drawn()).toBe(0)
    m.mede(340, 520)
    for (let i = 0; i < 200; i++) m.passo(1 / 30)
    const calm = m.vivas
    m.recomeca()
    m.passo(1 / 30)
    expect(m.vivas).toBeGreaterThan(calm)
  })

  it('a amostra do botão não falha sem canvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(amostra('petalas')).toBeNull()
  })
})
