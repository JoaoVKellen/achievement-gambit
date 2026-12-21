import { describe, expect, it } from 'vitest'
import { bnetProduct, detectBattleNet } from '../../src/main/platform/battlenet'
import { detectRockstar } from '../../src/main/platform/rockstar'
import { installTarget, playTarget } from '../../src/main/launch/launcher'
import { fakeFs, fakeRegistry } from './fakes'

const U = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
const R = 'HKLM\\SOFTWARE\\WOW6432Node\\Rockstar Games'

describe('Battle.net', () => {
  it('reconhece o produto pelo prefixo do uid', () => {
    expect(bnetProduct('prometheus')?.code).toBe('Pro')
    expect(bnetProduct('wow_enus')?.code).toBe('WoW')
    expect(bnetProduct('Fen')?.code).toBe('Fen')
    expect(bnetProduct('desconhecido')).toBeNull()
  })
  it('deteta jogos instalados pelo desinstalador da Blizzard e ignora o resto', async () => {
    const reg = fakeRegistry({
      [U + '\\Overwatch']: {
        DisplayName: 'Overwatch',
        UninstallString: '"C:\\ProgramData\\Battle.net\\Agent\\Blizzard Uninstaller.exe" --lang=enUS --uid=prometheus --displayname="Overwatch"',
        InstallLocation: 'C:\\Program Files (x86)\\Overwatch\\'
      },
      [U + '\\Diablo IV']: { UninstallString: 'C:\\ProgramData\\Battle.net\\Agent\\Blizzard Uninstaller.exe --uid=fen_beta' },
      [U + '\\Battle.net']: { DisplayName: 'Battle.net', UninstallString: '"C:\\Program Files (x86)\\Battle.net\\Battle.net.exe" --uninstall' },
      [U + '\\Outro']: { DisplayName: 'Outro', UninstallString: 'C:\\x\\unins000.exe' }
    })
    const games = await detectBattleNet({ fs: fakeFs({}), reg, log: () => undefined })
    expect(games).toEqual([
      { platform: 'battlenet', platformGameId: 'Pro', name: 'Overwatch', installDir: 'C:\\Program Files (x86)\\Overwatch', exePath: null, installed: true },
      { platform: 'battlenet', platformGameId: 'Fen', name: 'Diablo IV', installDir: null, exePath: null, installed: true }
    ])
  })
  it('o WoW Retail e o WoW Forever (ou o Classic) são jogos à parte, cada um com o seu código', async () => {
    const bnet = (uid: string, dir: string, name = 'World of Warcraft') => ({
      DisplayName: name,
      UninstallString: `"C:\\ProgramData\\Battle.net\\Agent\\Blizzard Uninstaller.exe" --lang=enUS --uid=${uid} --displayname="${name}"`,
      InstallLocation: dir
    })
    const reg = fakeRegistry({
      [U + '\\World of Warcraft']: bnet('wow', 'C:\\Games\\World of Warcraft\\_retail_'),
      [U + '\\World of Warcraft Forever']: bnet('wow_forever', 'C:\\Games\\World of Warcraft\\_forever_'),
      [U + '\\World of Warcraft Classic']: bnet('wow_classic_era', 'C:\\Games\\World of Warcraft\\_classic_era_', 'World of Warcraft Classic')
    })
    const games = await detectBattleNet({ fs: fakeFs({}), reg, log: () => undefined })
    expect(games.map((g) => [g.platformGameId, g.name])).toEqual([
      ['WoW', 'World of Warcraft'],
      ['WoWF', 'World of Warcraft: Forever'],
      ['WoWC#era', 'World of Warcraft Classic Era']
    ])
    expect(playTarget({ platform: 'battlenet', platformGameId: 'WoWF', installDir: null }, null)).toEqual({ kind: 'uri', value: 'battlenet://WoWF' })
    expect(playTarget({ platform: 'battlenet', platformGameId: 'WoWC#era', installDir: null }, null)).toEqual({ kind: 'uri', value: 'battlenet://WoWC' })
    expect(installTarget({ platform: 'battlenet', platformGameId: 'WoWC#era', installDir: null })).toBe('battlenet://WoWC')
    expect(bnetProduct('wow_enus')?.id).toBe('WoW')
    expect(bnetProduct('wow_classic_ptr')?.id).toBe('WoWC')
  })
  it('jogar e instalar abrem a Battle.net no jogo', () => {
    const link = { platform: 'battlenet' as const, platformGameId: 'Pro', installDir: null }
    expect(playTarget(link, null)).toEqual({ kind: 'uri', value: 'battlenet://Pro' })
    expect(installTarget(link)).toBe('battlenet://Pro')
  })
})

describe('Rockstar', () => {
  it('deteta os jogos do launcher com o executável no disco', async () => {
    const reg = fakeRegistry({
      [R + '\\Red Dead Redemption 2']: { InstallFolder: 'D:\\Games\\Red Dead Redemption 2\\' },
      [R + '\\Grand Theft Auto V']: { InstallFolder: 'D:\\Games\\GTAV' },
      [R + '\\Launcher']: { InstallFolder: 'C:\\Program Files\\Rockstar Games\\Launcher' }
    })
    const fs = fakeFs({ 'D:\\Games\\Red Dead Redemption 2\\RDR2.exe': '' })
    const games = await detectRockstar({ fs, reg, log: () => undefined })
    expect(games).toEqual([
      { platform: 'rockstar', platformGameId: 'Red Dead Redemption 2', name: 'Red Dead Redemption 2', installDir: 'D:\\Games\\Red Dead Redemption 2', exePath: 'D:\\Games\\Red Dead Redemption 2\\RDR2.exe', installed: true }
    ])
  })
  it('jogar usa o executável do jogo', () => {
    const link = { platform: 'rockstar' as const, platformGameId: 'Red Dead Redemption 2', installDir: 'D:\\G' }
    expect(playTarget(link, 'D:\\G\\RDR2.exe')).toEqual({ kind: 'exe', value: 'D:\\G\\RDR2.exe' })
    expect(installTarget(link)).toBeNull()
  })
})
