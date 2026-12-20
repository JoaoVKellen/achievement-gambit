import { describe, it, expect } from 'vitest'
import { createNativeDetector, dropNativeInsideStores, gameExe } from '../../src/main/platform/native'
import type { DetectedGame } from '../../src/main/platform/types'
import { treeFs } from './drivesFake'

const log = (): void => undefined
const reg = { subkeys: async () => [], values: async () => ({}) }

const FILES = {
  'C:\\Windows\\notepad.exe': '',
  'D:\\Games\\Hollow Knight\\hollow_knight.exe': '',
  'D:\\Games\\Hollow Knight\\UnityCrashHandler64.exe': '',
  'D:\\Games\\Hollow Knight\\unins000.exe': '',
  'D:\\Games\\Witcher 3\\bin\\x64\\witcher3.exe': '',
  'D:\\Games\\Witcher 3\\bin\\x64\\dxsetup.exe': '',
  'D:\\Games\\Pirata\\game.exe': '',
  'D:\\Games\\Pirata\\steam_emu.ini': '',
  'D:\\Games\\Outro Pirata\\jogo.exe': '',
  'D:\\Games\\Outro Pirata\\steam_settings\\x.txt': '',
  'D:\\Games\\Fortnite\\.egstore\\x.manifest': '',
  'D:\\Games\\Fortnite\\FortniteLauncher.exe': '',
  'D:\\Games\\SteamLibrary\\steamapps\\common\\X\\x.exe': '',
  'D:\\Games\\Documentos\\leia.txt': '',
  'E:\\Jogos\\Celeste\\Celeste.exe': '',
  'F:\\Coisas\\Doom Classic\\doom.exe': ''
}

describe('jogos sem loja', () => {
  it('procura Games/Jogos em todos os discos e as pastas juntadas; ignora pastas de lojas, cracks e pastas sem jogo', async () => {
    const roots: string[][] = []
    const detect = createNativeDetector({ customRoots: () => ['F:\\Coisas'], onRoots: (r) => void roots.push(r), now: () => 0 })
    const games = await detect({ fs: treeFs(FILES), reg, log })
    expect(roots).toEqual([['D:\\Games', 'E:\\Jogos']])
    expect(games.map((g) => [g.name, g.exePath])).toEqual([
      ['Hollow Knight', 'D:\\Games\\Hollow Knight\\hollow_knight.exe'],
      ['Witcher 3', 'D:\\Games\\Witcher 3\\bin\\x64\\witcher3.exe'],
      // pasta com marcas da Epic: entra como jogo sem loja, e sai se a Epic a conhecer (dropNativeInsideStores)
      ['Fortnite', 'D:\\Games\\Fortnite\\FortniteLauncher.exe'],
      ['Celeste', 'E:\\Jogos\\Celeste\\Celeste.exe'],
      ['Doom Classic', 'F:\\Coisas\\Doom Classic\\doom.exe']
    ])
    expect(games[0]).toMatchObject({ platform: 'native', platformGameId: 'd:\\games\\hollow knight', installDir: 'D:\\Games\\Hollow Knight', installed: true })
  })

  it('guarda o resultado 2 minutos (mas volta a procurar se as pastas mudam)', async () => {
    let now = 0
    let custom: string[] = []
    const files: Record<string, string> = { 'D:\\Games\\A\\a.exe': '' }
    const detect = createNativeDetector({ customRoots: () => custom, now: () => now })
    expect(await detect({ fs: treeFs(files), reg, log })).toHaveLength(1)
    files['D:\\Games\\B\\b.exe'] = ''
    expect(await detect({ fs: treeFs(files), reg, log })).toHaveLength(1)
    custom = ['F:\\X']
    expect(await detect({ fs: treeFs(files), reg, log })).toHaveLength(2)
    now += 3 * 60 * 1000
    expect(await detect({ fs: treeFs(files), reg, log })).toHaveLength(2)
  })

  it('escolhe o executável com o nome do jogo', async () => {
    const fs = treeFs({ 'D:\\G\\Hades\\x64\\Hades.exe': '', 'D:\\G\\Hades\\Tool.exe': '' })
    expect(await gameExe(fs, 'D:\\G\\Hades', 'Hades')).toBe('D:\\G\\Hades\\x64\\Hades.exe')
  })

  it('tira jogos sem loja que estão na pasta de um jogo de uma loja', () => {
    const g = (platform: DetectedGame['platform'], dir: string): DetectedGame => ({ platform, platformGameId: dir, name: dir, installDir: dir, exePath: null, installed: true })
    const out = dropNativeInsideStores([g('epic', 'D:\\Games\\Fortnite'), g('native', 'D:\\Games\\Fortnite'), g('native', 'D:\\Games\\Celeste'), g('native', 'D:\\Games\\Fortnite\\Win64')])
    expect(out.map((x) => `${x.platform}:${x.installDir}`)).toEqual(['epic:D:\\Games\\Fortnite', 'native:D:\\Games\\Celeste'])
  })
})
