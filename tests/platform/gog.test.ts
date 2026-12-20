import { describe, expect, it } from 'vitest'
import { detectGog } from '../../src/main/platform/gog'
import { fakeFs, fakeRegistry } from './fakes'

const K = 'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games'
const fs = fakeFs({})

describe('detectGog', () => {
  it('deteta um jogo com os campos exatos', async () => {
    const reg = fakeRegistry({
      [K + '\\1207658924']: {
        gameName: 'The Witcher 3: Wild Hunt',
        gameID: '1207658924',
        path: 'C:\\GOG Games\\The Witcher 3',
        exe: 'C:\\GOG Games\\The Witcher 3\\bin\\x64\\witcher3.exe'
      }
    })
    expect(await detectGog({ fs, reg, log: () => {} })).toEqual([
      {
        platform: 'gog',
        platformGameId: '1207658924',
        name: 'The Witcher 3: Wild Hunt',
        installDir: 'C:\\GOG Games\\The Witcher 3',
        exePath: 'C:\\GOG Games\\The Witcher 3\\bin\\x64\\witcher3.exe',
        installed: true
      }
    ])
  })

  it('usa o nome da subchave se gameID falta', async () => {
    const reg = fakeRegistry({ [K + '\\42']: { gameName: 'G', path: 'C:\\G', exe: 'C:\\G\\g.exe' } })
    const [g] = await detectGog({ fs, reg, log: () => {} })
    expect(g.platformGameId).toBe('42')
  })

  it('ignora entrada sem exe com aviso, mantém as outras', async () => {
    const logs: string[] = []
    const reg = fakeRegistry({
      [K + '\\1']: { gameName: 'Sem exe', path: 'C:\\A' },
      [K + '\\2']: { gameName: 'Bom', path: 'C:\\B', exe: 'C:\\B\\b.exe' }
    })
    const games = await detectGog({ fs, reg, log: (m) => logs.push(m) })
    expect(games.map((g) => g.name)).toEqual(['Bom'])
    expect(logs).toHaveLength(1)
  })

  it('devolve [] sem log se o GOG não está instalado', async () => {
    const logs: string[] = []
    expect(await detectGog({ fs, reg: fakeRegistry({}), log: (m) => logs.push(m) })).toEqual([])
    expect(logs).toEqual([])
  })
})
