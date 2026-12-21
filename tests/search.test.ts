import { describe, it, expect } from 'vitest'
import { foldName, matchesSearch, searchKey } from '../src/shared/search'

describe('pesquisa por nome', () => {
  it('encontra o jogo sem ™, acentos, apóstrofos nem números romanos', () => {
    expect(matchesSearch('dark souls 3', 'DARK SOULS™ III')).toBe(true)
    expect(matchesSearch('assassins creed', 'Assassin’s Creed Valhalla')).toBe(true)
    expect(matchesSearch('pokemon', 'Pokémon Scarlet')).toBe(true)
    expect(matchesSearch('final fantasy 7', 'FINAL FANTASY VII REMAKE')).toBe(true)
    expect(matchesSearch('witcher 3', 'The Witcher 3: Wild Hunt')).toBe(true)
    expect(matchesSearch('elden', 'Hades', 'ELDEN RING')).toBe(true)
    expect(matchesSearch('zelda', 'Hades')).toBe(false)
    expect(matchesSearch('   ', 'Hades')).toBe(true)
  })
  it('as palavras com letras soltas não viram números a meio de uma palavra', () => {
    expect(searchKey('Civilization VI')).toBe('civilization 6')
    expect(searchKey('Vivid')).toBe('vivid')
    expect(foldName('Half-Life: Alyx')).toBe('half life alyx')
  })
  it('as primeiras letras de um nome encontram o jogo, mesmo que pareçam números romanos', () => {
    expect(matchesSearch('v', 'Valheim')).toBe(true)
    expect(matchesSearch('vi', 'Vikings: Wolves of Midgard')).toBe(true)
    expect(matchesSearch('x', 'XCOM 2')).toBe(true)
    expect(matchesSearch('dark souls i', 'DARK SOULS™ III')).toBe(true)
    expect(matchesSearch('civilization 6', 'Sid Meier’s Civilization VI')).toBe(true)
    expect(matchesSearch('v', 'Hades')).toBe(false)
  })
})
