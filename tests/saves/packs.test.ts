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

describe('FTL: Faster Than Light', () => {
  it('num perfil novo não confirma nada', () => {
    expect(confirmed(pack('ftl'), 'inicio.sav')).toEqual([])
  })

  it('só confirma as conquistas que estão na lista do perfil', () => {
    expect(confirmed(pack('ftl'), 'meio.sav')).toEqual(['ACH_NO_DRONES', 'ACH_SCRAP', 'ACH_SECTOR_5', 'ACH_WIN_EASY'])
  })

  it('lê também o perfil antigo, anterior à Advanced Edition', () => {
    expect(confirmed(pack('ftl'), 'antigo.sav')).toEqual(['ACH_SECTOR_5', 'ACH_SECTOR_8'])
  })

  it('com o perfil completo confirma as 51 conquistas', () => {
    const p = pack('ftl')
    expect(Object.keys(p.rules)).toHaveLength(51)
    expect(confirmed(p, 'fim.sav')).toEqual(Object.keys(p.rules).sort())
  })
})

describe('Plants vs. Zombies GOTY', () => {
  // Montado pela tabela publicada do formato: não há um save real no repositório
  const PLANTS_AT = 0x334
  function user(earned: number[], plants = 0, version = 12): Parsed {
    const b = Buffer.alloc(PLANTS_AT + plants * 88 + 40 + 26)
    b.writeUInt32LE(version, 0)
    b.writeUInt32LE(plants, PLANTS_AT - 4)
    // as plantas vão cheias de 0x01, para se notar se a regra lesse no sítio errado
    b.fill(1, PLANTS_AT, PLANTS_AT + plants * 88)
    for (const i of earned) b.writeUInt16LE(0x0101, PLANTS_AT + plants * 88 + i * 2)
    return parseSave('binary', b.toString('latin1')) as Parsed
  }
  const got = (s: Parsed): string[] => Object.entries(pack('plants-vs-zombies').rules).filter(([, r]) => satisfied(s, r)).map(([k]) => k).sort()

  it('num perfil sem conquistas não confirma nada, com ou sem plantas no Zen Garden', () => {
    expect(got(user([]))).toEqual([])
    expect(got(user([], 37))).toEqual([])
    expect(got(user([], 200))).toEqual([])
  })

  it('encontra as conquistas a seguir às plantas do Zen Garden', () => {
    for (const plants of [0, 1, 10, 37, 200]) {
      expect(got(user([0, 4, 19], plants)), `${plants} plantas`).toEqual(['finished_adventure', 'mustache_mode', 'potato_mine'])
    }
  })

  it('com tudo feito confirma 20; a que o ficheiro não guarda fica de fora', () => {
    const p = pack('plants-vs-zombies')
    expect(got(user([...Array(20).keys()], 5))).toHaveLength(20)
    expect(p.rules.hypnotize_dancer).toBeUndefined()
    expect(p.unverifiable).toEqual(['hypnotize_dancer'])
  })

  it('ignora ficheiros de outra versão e ficheiros sem a parte das conquistas', () => {
    expect(got(user([0, 1], 0, 14))).toEqual([])
    expect(got(parseSave('binary', '\x0c\0\0\0'.padEnd(PLANTS_AT, '\0')) as Parsed)).toEqual([])
  })
})
