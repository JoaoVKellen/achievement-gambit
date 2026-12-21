import { describe, it, expect } from 'vitest'
import { mergeDetected } from '../../src/main/library/merge'
import { normalizeName } from '../../src/main/library/normalize'
import type { DetectedGame } from '../../src/main/platform/types'

const g = (o: Partial<DetectedGame> & Pick<DetectedGame, 'platform' | 'name'>): DetectedGame => ({
  platformGameId: o.platform + ':' + o.name,
  installDir: null,
  exePath: null,
  installed: true,
  ...o
})

describe('normalizeName', () => {
  it('ignora símbolos, dois pontos, espaços repetidos e maiúsculas', () => {
    expect(normalizeName('ELDEN RING™')).toBe('elden ring')
    expect(normalizeName('Elden Ring')).toBe('elden ring')
    expect(normalizeName('Foo:  Bar® ©')).toBe('foo bar')
  })
  it('o mesmo jogo com nomes escritos de maneira diferente em cada loja', () => {
    expect(normalizeName('Pokémon')).toBe(normalizeName('Pokemon'))
    expect(normalizeName('Assassin’s Creed Valhalla')).toBe(normalizeName("Assassin's Creed® Valhalla"))
    expect(normalizeName('Disco Elysium – The Final Cut')).toBe(normalizeName('Disco Elysium - The Final Cut'))
    expect(normalizeName('Ratchet & Clank')).toBe('ratchet and clank')
    expect(normalizeName('Hades')).not.toBe(normalizeName('Hades II'))
  })
  it('nomes noutros alfabetos não se juntam todos num só', () => {
    expect(normalizeName('ペルソナ5')).toBe('ペルソナ5')
    expect(normalizeName('ペルソナ5')).not.toBe(normalizeName('ドラゴンクエスト'))
    expect(normalizeName('???')).toBe('???')
  })
})

describe('mergeDetected', () => {
  it('junta o mesmo nome em plataformas diferentes', () => {
    const m = mergeDetected([g({ platform: 'epic', name: 'Hades' }), g({ platform: 'steam', name: 'Hades' })])
    expect(m).toHaveLength(1)
    expect(m[0].links).toHaveLength(2)
    expect(m[0].name).toBe('Hades')
  })
  it('junta pelo mesmo steamAppId com nomes diferentes', () => {
    const m = mergeDetected([
      g({ platform: 'steam', name: 'Game A', steamAppId: 5 }),
      g({ platform: 'gog', name: 'Game A: GOTY', steamAppId: 5 })
    ])
    expect(m).toHaveLength(1)
    expect(m[0].steamAppId).toBe(5)
    expect(m[0].name).toBe('Game A')
  })
  it('jogos diferentes ficam separados', () => {
    expect(mergeDetected([g({ platform: 'steam', name: 'A' }), g({ platform: 'steam', name: 'B' })])).toHaveLength(2)
  })
})
