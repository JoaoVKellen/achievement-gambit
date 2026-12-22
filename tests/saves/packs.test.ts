import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { SAVE_PACKS } from '../../src/main/saves/packs'
import { expandVars, isForbidden, parseSave, satisfied, type Parsed, type SavePack } from '../../src/main/saves/rules'
import { validatePack } from '../../src/main/saves/userPacks'

const FIXTURES = join(__dirname, '..', 'fixtures', 'saves')

function pack(id: string): SavePack {
  const p = SAVE_PACKS.find((x) => x.id === id)
  if (!p) throw new Error(`Falta o pacote ${id}`)
  return p
}

/** Conquistas que o pacote confirma num save de exemplo. */
function confirmed(p: SavePack, file: string): string[] {
  const content = readFileSync(join(FIXTURES, p.id, file), p.format === 'binary' ? 'latin1' : 'utf8')
  const save = parseSave(p.format, content) as Parsed
  return Object.keys(p.rules).filter((k) => satisfied(save, p.rules[k])).sort()
}

describe('pacotes incluídos na app', () => {
  it('têm a forma certa, ids únicos e caminhos permitidos', () => {
    expect(SAVE_PACKS.length).toBeGreaterThan(0)
    expect(new Set(SAVE_PACKS.map((p) => p.id)).size).toBe(SAVE_PACKS.length)
    for (const p of SAVE_PACKS) {
      expect(validatePack(p), p.id).not.toBeNull()
      expect(p.saves.some(isForbidden), p.id).toBe(false)
    }
  })
})

describe('VVVVVV', () => {
  it('lê o save em Documentos, mesmo com a pasta no OneDrive', () => {
    const env = { USERPROFILE: 'C:\\Users\\joao', APPDATA: '', LOCALAPPDATA: '', PROGRAMDATA: '', DOCUMENTS: 'C:\\Users\\joao\\OneDrive\\Documentos' }
    expect(pack('vvvvvv').saves.map((s) => expandVars(s, env, null))).toEqual(['C:\\Users\\joao\\OneDrive\\Documentos\\VVVVVV\\saves\\unlock.vvv'])
  })

  it('num save acabado de criar não confirma nada', () => {
    expect(confirmed(pack('vvvvvv'), 'inicio.vvv')).toEqual([])
  })

  it('com o jogo acabado com 180 mortes, só confirma o que foi mesmo feito', () => {
    expect(confirmed(pack('vvvvvv'), 'meio.vvv')).toEqual([
      'vvvvvvcomplete250',
      'vvvvvvcomplete500',
      'vvvvvvgamecomplete',
      'vvvvvvsupgrav10',
      'vvvvvvsupgrav15',
      'vvvvvvsupgrav5',
      'vvvvvvtimetrial_station1_fixed',
      'vvvvvvtimetrial_warp_fixed'
    ])
  })

  it('com tudo feito (e zero mortes) confirma as 19 conquistas', () => {
    const p = pack('vvvvvv')
    expect(Object.keys(p.rules)).toHaveLength(19)
    expect(confirmed(p, 'fim.vvv')).toEqual(Object.keys(p.rules).sort())
  })
})
