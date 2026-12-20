import { describe, it, expect } from 'vitest'
import { detectXbox, parseGamingRoot, parseMicrosoftGameConfig, publisherId } from '../../src/main/platform/xbox'
import { treeFs } from './drivesFake'

const MS = 'CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US'
const config = (name: string, display: string, exe = 'Game.exe'): string =>
  `<?xml version="1.0" encoding="utf-8"?>
<Game configVersion="1">
  <Identity Name="${name}" Publisher="${MS}" Version="1.0.0.0"/>
  <ExecutableList><Executable Name="${exe}" Id="Game" TargetDeviceFamily="PC"/></ExecutableList>
  <ShellVisuals DefaultDisplayName="${display}" PublisherDisplayName="Microsoft"/>
</Game>`
const log = (): void => undefined
const reg = { subkeys: async () => [], values: async () => ({}) }

describe('Xbox', () => {
  it('publisherId dá o sufixo conhecido dos pacotes da Microsoft', () => {
    expect(publisherId(MS)).toBe('8wekyb3d8bbwe')
  })

  it('lê o MicrosoftGame.config', () => {
    expect(parseMicrosoftGameConfig(config('Microsoft.624F8B84B80', 'Forza Horizon 5', 'ForzaHorizon5.exe'))).toEqual({
      pfn: 'Microsoft.624F8B84B80_8wekyb3d8bbwe', displayName: 'Forza Horizon 5', executable: 'ForzaHorizon5.exe'
    })
    expect(parseMicrosoftGameConfig(config('A', 'ms-resource:Nome'))?.displayName).toBeNull()
    expect(parseMicrosoftGameConfig(config('A', 'X', '..\\..\\evil.exe'))?.executable).toBeNull()
    expect(parseMicrosoftGameConfig('<Game/>')).toBeNull()
  })

  it('lê as pastas do .GamingRoot', () => {
    const raw = 'RGBX' + '\u0001\u0000\u0000\u0000' + Buffer.from('Jogos Xbox\u0000', 'utf16le').toString('latin1')
    expect(parseGamingRoot(raw)).toEqual(['Jogos Xbox'])
    expect(parseGamingRoot('nada')).toEqual([])
  })

  it('encontra jogos instalados em qualquer disco', async () => {
    const raw = 'RGBX' + '\u0001\u0000\u0000\u0000' + Buffer.from('Jogos Xbox\u0000', 'utf16le').toString('latin1')
    const fs = treeFs({
      'C:\\Windows\\notepad.exe': '',
      'D:\\XboxGames\\Forza Horizon 5\\Content\\MicrosoftGame.config': config('Microsoft.624F8B84B80', 'Forza Horizon 5', 'ForzaHorizon5.exe'),
      'E:\\.GamingRoot': raw,
      'E:\\Jogos Xbox\\Starfield\\Content\\MicrosoftGame.config': config('BethesdaSoftworks.ProjectGold', 'Starfield', 'Starfield.exe')
    })
    const games = await detectXbox({ fs, reg, log })
    expect(games.map((g) => [g.name, g.installDir, g.exePath])).toEqual([
      ['Forza Horizon 5', 'D:\\XboxGames\\Forza Horizon 5\\Content', 'D:\\XboxGames\\Forza Horizon 5\\Content\\ForzaHorizon5.exe'],
      ['Starfield', 'E:\\Jogos Xbox\\Starfield\\Content', 'E:\\Jogos Xbox\\Starfield\\Content\\Starfield.exe']
    ])
    expect(games[0]).toMatchObject({ platform: 'xbox', platformGameId: 'Microsoft.624F8B84B80_8wekyb3d8bbwe', installed: true })
  })
})
