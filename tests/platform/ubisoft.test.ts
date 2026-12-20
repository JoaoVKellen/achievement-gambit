import { describe, expect, it } from 'vitest'
import { detectUbisoft } from '../../src/main/platform/ubisoft'
import { fakeFs, fakeRegistry } from './fakes'

const K = 'HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs'
const fs = fakeFs({})

describe('detectUbisoft', () => {
  it('deteta um jogo normalizando InstallDir', async () => {
    const reg = fakeRegistry({
      [K + '\\5059']: {
        InstallDir:
          "C:/Program Files (x86)/Ubisoft/Ubisoft Game Launcher/games/Assassin's Creed Valhalla/"
      }
    })
    const games = await detectUbisoft({ fs, reg, log: () => {} })
    expect(games).toEqual([
      {
        platform: 'ubisoft',
        platformGameId: '5059',
        name: "Assassin's Creed Valhalla",
        installDir:
          "C:\\Program Files (x86)\\Ubisoft\\Ubisoft Game Launcher\\games\\Assassin's Creed Valhalla",
        exePath: null,
        installed: true
      }
    ])
  })

  it('ignora InstallDir vazio ou em falta com aviso, mantém os outros', async () => {
    const logs: string[] = []
    const reg = fakeRegistry({
      [K + '\\1']: { InstallDir: '' },
      [K + '\\2']: {},
      [K + '\\3']: { InstallDir: 'D:/Games/Far Cry 6/' }
    })
    const games = await detectUbisoft({ fs, reg, log: (m) => logs.push(m) })
    expect(games.map((g) => g.name)).toEqual(['Far Cry 6'])
    expect(logs).toHaveLength(2)
  })

  it('devolve [] sem log se o Ubisoft Connect não está instalado', async () => {
    const logs: string[] = []
    expect(await detectUbisoft({ fs, reg: fakeRegistry({}), log: (m) => logs.push(m) })).toEqual([])
    expect(logs).toEqual([])
  })
})
