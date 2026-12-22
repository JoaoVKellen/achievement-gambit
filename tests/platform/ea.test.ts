import { describe, expect, it } from 'vitest'
import { detectEa, launcherExe } from '../../src/main/platform/ea'
import { fakeFs, fakeRegistry } from './fakes'

const K = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
const GAME = 'C:\\Program Files\\EA Games\\Battlefield 2042'
const XML = (id: string): string =>
  `<?xml version="1.0"?><DiPManifest><gameTitles><gameTitle locale="en_US">BF</gameTitle></gameTitles><contentIDs><contentID>${id}</contentID><contentID>OTHER</contentID></contentIDs></DiPManifest>`
const XML_PATH = GAME + '\\__Installer\\installerdata.xml'

describe('detectEa', () => {
  const reg = fakeRegistry({
    [K + '\\{A}']: {
      DisplayName: 'Battlefield 2042',
      Publisher: 'Electronic Arts',
      InstallLocation: GAME
    },
    [K + '\\{B}']: { DisplayName: 'Outro', Publisher: 'Valve', InstallLocation: 'C:\\Outro' },
    [K + '\\{C}']: {
      DisplayName: 'EA app',
      Publisher: 'Electronic Arts',
      InstallLocation: 'C:\\Program Files\\Electronic Arts\\EA Desktop'
    }
  })

  it('deteta um jogo EA e ignora outros editores e a EA app (sem XML) sem log', async () => {
    const logs: string[] = []
    const fs = fakeFs({ [XML_PATH]: XML('1026482') })
    const games = await detectEa({ fs, reg, log: (m) => logs.push(m) })
    expect(games).toEqual([
      {
        platform: 'ea',
        platformGameId: '1026482',
        name: 'Battlefield 2042',
        installDir: GAME,
        exePath: null,
        installed: true
      }
    ])
    expect(logs).toEqual([])
  })

  it('ignora XML sem contentID com aviso', async () => {
    const logs: string[] = []
    const fs = fakeFs({ [XML_PATH]: '<DiPManifest></DiPManifest>' })
    expect(await detectEa({ fs, reg, log: (m) => logs.push(m) })).toEqual([])
    expect(logs).toHaveLength(1)
  })

  it('InstallLocation com aspas e barra final é limpo (xml e installDir)', async () => {
    for (const loc of [`"${GAME}"`, GAME + '\\', `"${GAME}\\"`, ` "${GAME}" `]) {
      const r = fakeRegistry({
        [K + '\\{A}']: { DisplayName: 'Battlefield 2042', Publisher: 'Electronic Arts', InstallLocation: loc }
      })
      const fs = fakeFs({ [XML_PATH]: XML('42') })
      const games = await detectEa({ fs, reg: r, log: () => {} })
      expect(games).toHaveLength(1)
      expect(games[0].installDir).toBe(GAME)
    }
  })

  it('Publisher é comparado sem distinguir maiúsculas', async () => {
    const r = fakeRegistry({
      [K + '\\{A}']: { DisplayName: 'X', Publisher: 'ELECTRONIC ARTS INC.', InstallLocation: GAME }
    })
    const fs = fakeFs({ [XML_PATH]: XML('7') })
    expect(await detectEa({ fs, reg: r, log: () => {} })).toHaveLength(1)
  })
})

describe('launcherExe', () => {
  const DIR = 'C:\\Program Files (x86)\\Origin Games\\Peggle'
  const xml = (...l: string[]): string => `<DiPManifest><runtime>${l.join('')}</runtime></DiPManifest>`
  const L = (path: string, trial = 0): string => `<launcher><filePath>${path}</filePath><trial>${trial}</trial></launcher>`

  it('tira a pasta entre [] e fica com o primeiro que existe e não é demo', async () => {
    const fs = fakeFs({ [DIR + '\\Peggle.exe']: '', [DIR + '\\PeggleTrial.exe']: '' })
    expect(await launcherExe(fs, DIR, xml(L('[HKEY_LOCAL_MACHINE\\SOFTWARE\\PopCap\\Peggle\\Install Dir]PeggleTrial.exe', 1), L('[HKEY_LOCAL_MACHINE\\SOFTWARE\\PopCap\\Peggle\\Install Dir]Peggle.exe')))).toBe(DIR + '\\Peggle.exe')
  })

  it('sem launcher, ficheiro em falta ou caminho para fora da pasta: nada', async () => {
    const fs = fakeFs({ 'C:\\Windows\\x.exe': '' })
    expect(await launcherExe(fs, DIR, '<DiPManifest/>')).toBeNull()
    expect(await launcherExe(fs, DIR, xml(L('[X]Peggle.exe')))).toBeNull()
    expect(await launcherExe(fs, DIR, xml(L('[X]..\\..\\..\\Windows\\x.exe')))).toBeNull()
  })
})

