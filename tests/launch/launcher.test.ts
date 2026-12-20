import { describe, expect, it, vi } from 'vitest'
import { installTarget, launch, playTarget, splitArgs } from '../../src/main/launch/launcher'
import type { Platform, PlatformLink } from '../../src/main/db/repo'

const link = (platform: Platform, platformGameId: string): PlatformLink => ({
  platform,
  platformGameId,
  installDir: null
})

describe('playTarget', () => {
  it('steam', () => {
    expect(playTarget(link('steam', '1245620'), null)).toEqual({
      kind: 'uri',
      value: 'steam://rungameid/1245620'
    })
  })
  it('epic codifica o id', () => {
    expect(playTarget(link('epic', 'ns:item:Fortnite'), null)).toEqual({
      kind: 'uri',
      value: 'com.epicgames.launcher://apps/ns%3Aitem%3AFortnite?action=launch&silent=true'
    })
  })
  it('ubisoft', () => {
    expect(playTarget(link('ubisoft', '720'), null)).toEqual({
      kind: 'uri',
      value: 'uplay://launch/720/0'
    })
  })
  it('gog com exe', () => {
    expect(playTarget(link('gog', '123'), 'C:\\G\\a.exe')).toEqual({
      kind: 'exe',
      value: 'C:\\G\\a.exe'
    })
  })
  it('gog sem exe', () => {
    expect(playTarget(link('gog', '123'), null)).toEqual({
      kind: 'uri',
      value: 'goggalaxy://openGameView/123'
    })
  })
  it('ea', () => {
    expect(playTarget(link('ea', 'Origin.OFR.50.0001234'), null)).toEqual({
      kind: 'uri',
      value: 'origin2://game/launch?offerIds=Origin.OFR.50.0001234'
    })
  })
  it('native usa o exe', () => {
    expect(playTarget(link('native', 'x'), 'D:\\DS\\ds.exe')).toEqual({
      kind: 'exe',
      value: 'D:\\DS\\ds.exe'
    })
  })
  it('native sem exe lança erro', () => {
    expect(() => playTarget(link('native', 'x'), null)).toThrow(/executável/)
  })
})

describe('installTarget', () => {
  it('steam', () => {
    expect(installTarget(link('steam', '1245620'))).toBe('steam://install/1245620')
  })
  it('epic', () => {
    expect(installTarget(link('epic', 'ns:item:Fortnite'))).toBe(
      'com.epicgames.launcher://apps/ns%3Aitem%3AFortnite?action=install'
    )
  })
  it('ubisoft', () => {
    expect(installTarget(link('ubisoft', '720'))).toBe('uplay://install/720')
  })
  it('gog', () => {
    expect(installTarget(link('gog', '123'))).toBe('goggalaxy://openGameView/123')
  })
  it('ea', () => {
    expect(installTarget(link('ea', 'Origin.OFR.50.0001234'))).toBe(
      'origin2://game/launch?offerIds=Origin.OFR.50.0001234'
    )
  })
  it('native não tem instalação', () => {
    expect(installTarget(link('native', 'x'))).toBeNull()
  })
})

describe('launch', () => {
  it('uri usa openExternal', async () => {
    const opener = { openExternal: vi.fn().mockResolvedValue(undefined), spawnDetached: vi.fn() }
    await launch({ kind: 'uri', value: 'steam://rungameid/1' }, opener)
    expect(opener.openExternal).toHaveBeenCalledWith('steam://rungameid/1')
    expect(opener.spawnDetached).not.toHaveBeenCalled()
  })
  it('exe com espaços e acentos chega intacto', async () => {
    const opener = { openExternal: vi.fn(), spawnDetached: vi.fn() }
    const exe = 'C:\\Jogos\\Ação Total\\jogo.exe'
    await launch({ kind: 'exe', value: exe }, opener)
    expect(opener.spawnDetached).toHaveBeenCalledWith(exe, 'C:\\Jogos\\Ação Total')
    expect(opener.openExternal).not.toHaveBeenCalled()
  })
  it('exe com argumentos de arranque passa-os ao processo', async () => {
    const opener = { openExternal: vi.fn(), spawnDetached: vi.fn() }
    await launch({ kind: 'exe', value: 'C:\\J\\a.exe', args: ['-windowed', '-lang', 'pt'] }, opener)
    expect(opener.spawnDetached).toHaveBeenCalledWith('C:\\J\\a.exe', 'C:\\J', ['-windowed', '-lang', 'pt'])
  })
  it('erro de spawn rejeita sem crashar', async () => {
    const err = new Error('spawn ENOENT')
    const opener = { openExternal: vi.fn(), spawnDetached: vi.fn().mockRejectedValue(err) }
    await expect(launch({ kind: 'exe', value: 'Z:\\x\\a.exe' }, opener)).rejects.toBe(err)
  })
})

describe('ids hostis', () => {
  it('são codificados em todas as plataformas', () => {
    expect(playTarget(link('steam', '570//-novid'), null).value).toBe(
      'steam://rungameid/570%2F%2F-novid'
    )
    expect(playTarget(link('ea', 'X&offerIds=Y'), null).value).toBe(
      'origin2://game/launch?offerIds=X%26offerIds%3DY'
    )
    expect(playTarget(link('ubisoft', '1/2 3'), null).value).toBe('uplay://launch/1%2F2%203/0')
    expect(playTarget(link('gog', 'a?b#c'), null).value).toBe('goggalaxy://openGameView/a%3Fb%23c')
    expect(installTarget(link('steam', '570//-novid'))).toBe('steam://install/570%2F%2F-novid')
  })
})

describe('Xbox', () => {
  it('jogar e instalar abrem a página do jogo na Microsoft Store', () => {
    const link = { platform: 'xbox' as const, platformGameId: 'Microsoft.Forza_8wekyb3d8bbwe', installDir: null }
    expect(playTarget(link, null)).toEqual({ kind: 'uri', value: 'ms-windows-store://pdp/?PFN=Microsoft.Forza_8wekyb3d8bbwe' })
    expect(installTarget(link)).toBe('ms-windows-store://pdp/?PFN=Microsoft.Forza_8wekyb3d8bbwe')
  })
})

describe('splitArgs', () => {
  it('separa por espaços e respeita aspas', () => {
    expect(splitArgs('-windowed  -lang pt')).toEqual(['-windowed', '-lang', 'pt'])
    expect(splitArgs('-config "C:\\Os Meus Jogos\\cfg.ini" -x')).toEqual(['-config', 'C:\\Os Meus Jogos\\cfg.ini', '-x'])
    expect(splitArgs('')).toEqual([])
    expect(splitArgs(null)).toEqual([])
  })
})
