import { describe, it, expect } from 'vitest'
import { checkChosenExe, cleanName, createNativeDetector, dropNativeInsideStores, gameExe, gameFolderOf } from '../../src/main/platform/native'
import { readShortcuts, shortcutDirs } from '../../src/main/platform/shortcuts'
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

  it('encontra o executável até 3 níveis de subpastas (Unreal: Binaries\\Win64)', async () => {
    const fs = treeFs({
      'D:\\G\\Stray\\Engine\\Binaries\\ThirdParty\\x.exe': '',
      'D:\\G\\Stray\\Hk_project\\Binaries\\Win64\\Stray-Win64-Shipping.exe': '',
      'D:\\G\\Stray\\Stray.exe': ''
    })
    expect(await gameExe(fs, 'D:\\G\\Stray', 'Stray')).toBe('D:\\G\\Stray\\Stray.exe')
    const deep = treeFs({ 'D:\\G\\Jogo\\Game\\Binaries\\Win64\\Jogo-Win64-Shipping.exe': '' })
    expect(await gameExe(deep, 'D:\\G\\Jogo', 'Jogo')).toBe('D:\\G\\Jogo\\Game\\Binaries\\Win64\\Jogo-Win64-Shipping.exe')
  })

  it('a pasta do jogo sobe das pastas de executáveis (bin, x64, Win64…)', () => {
    expect(gameFolderOf('D:\\Games\\Witcher 3\\bin\\x64\\witcher3.exe')).toBe('D:\\Games\\Witcher 3')
    expect(gameFolderOf('D:\\Games\\Celeste\\Celeste.exe')).toBe('D:\\Games\\Celeste')
    expect(cleanName('Hollow_Knight')).toBe('Hollow Knight')
    expect(cleanName('Baldurs.Gate  3')).toBe('Baldurs Gate 3')
  })

  it('não volta a mostrar pastas que o jogador tirou da biblioteca', async () => {
    let ignored: string[] = []
    const detect = createNativeDetector({ customRoots: () => [], ignored: () => ignored, now: () => 0 })
    const fs = treeFs({ 'D:\\Games\\A\\a.exe': '', 'D:\\Games\\B\\b.exe': '' })
    expect((await detect({ fs, reg, log })).map((g) => g.name)).toEqual(['A', 'B'])
    ignored = ['d:\\games\\a']
    expect((await detect({ fs, reg, log })).map((g) => g.name)).toEqual(['B'])
  })

  it('junta jogos dos atalhos do menu Iniciar só quando o nome é de um jogo conhecido', async () => {
    const fs = treeFs({
      'C:\\Program Files\\Hades II\\Ship\\Hades2.exe': '',
      'C:\\Program Files\\Google\\Chrome\\chrome.exe': '',
      'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Portal\\portal.exe': '',
      'C:\\Pirata\\Jogo\\jogo.exe': '',
      'C:\\Pirata\\Jogo\\steam_api.ini': '',
      'C:\\Pirata\\Jogo\\steam_settings\\x.txt': ''
    })
    const known: Record<string, string> = { 'hades ii': 'Hades II', portal: 'Portal', jogo: 'Jogo' }
    const detect = createNativeDetector({
      customRoots: () => [],
      now: () => 0,
      knownGame: (n) => known[n.toLowerCase()] ?? null,
      shortcuts: async () => [
        { name: 'Hades II', target: 'C:\\Program Files\\Hades II\\Ship\\Hades2.exe' },
        { name: 'Google Chrome', target: 'C:\\Program Files\\Google\\Chrome\\chrome.exe' },
        { name: 'Portal', target: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Portal\\portal.exe' },
        { name: 'Jogo', target: 'C:\\Pirata\\Jogo\\jogo.exe' },
        { name: 'Bloco de notas', target: 'C:\\Windows\\notepad.exe' }
      ]
    })
    const games = await detect({ fs, reg, log })
    expect(games.map((g) => [g.name, g.installDir, g.exePath])).toEqual([['Hades II', 'C:\\Program Files\\Hades II', 'C:\\Program Files\\Hades II\\Ship\\Hades2.exe']])
  })

  it('o executável escolhido à mão tem de existir e a pasta não pode ter cracks', async () => {
    const fs = treeFs({
      'D:\\Velho\\Jogo\\bin\\jogo.exe': '',
      'D:\\Velho\\Crack\\jogo.exe': '',
      'D:\\Velho\\Crack\\bin\\steam_emu.ini': '',
      'D:\\Velho\\Leia.txt': ''
    })
    expect(await checkChosenExe(fs, 'D:\\Velho\\Jogo\\bin\\jogo.exe')).toBe('ok')
    expect(await checkChosenExe(fs, 'D:\\Velho\\Crack\\jogo.exe')).toBe('proibido')
    expect(await checkChosenExe(fs, 'D:\\Velho\\Nada\\x.exe')).toBe('nao-encontrado')
    expect(await checkChosenExe(fs, 'D:\\Velho\\Leia.txt')).toBe('nao-exe')
    expect(await checkChosenExe(fs, 'jogo.exe')).toBe('nao-exe')
  })
})

describe('atalhos do Windows', () => {
  it('procura no menu Iniciar e no ambiente de trabalho', () => {
    expect(shortcutDirs({ APPDATA: 'C:\\U\\AppData\\Roaming', ProgramData: 'C:\\ProgramData', USERPROFILE: 'C:\\U', PUBLIC: 'C:\\Users\\Public' })).toEqual([
      'C:\\U\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs',
      'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs',
      'C:\\U\\Desktop',
      'C:\\Users\\Public\\Desktop'
    ])
  })

  it('lê os .lnk das subpastas e ignora os que não se conseguem ler', async () => {
    const fs = treeFs({
      'C:\\SM\\Hades II.lnk': '',
      'C:\\SM\\Supergiant\\Pyre.lnk': '',
      'C:\\SM\\Leia-me.txt': '',
      'C:\\SM\\Partido.lnk': ''
    })
    const targets: Record<string, string> = { 'C:\\SM\\Hades II.lnk': 'C:\\H\\Hades2.exe', 'C:\\SM\\Supergiant\\Pyre.lnk': 'C:\\P\\Pyre.exe' }
    const out = await readShortcuts({ fs, dirs: ['C:\\SM'], target: async (l) => targets[l] ?? null })
    expect(out.sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: 'Hades II', target: 'C:\\H\\Hades2.exe' },
      { name: 'Pyre', target: 'C:\\P\\Pyre.exe' }
    ])
  })
})
