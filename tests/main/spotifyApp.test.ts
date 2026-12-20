import { describe, expect, it } from 'vitest'
import { SPOTIFY_WEB, createSpotifyOpener, hasSpotifyApp } from '../../src/main/music/spotifyApp'
import type { RegistryReader } from '../../src/main/platform/types'

function reg(values: Record<string, Record<string, string>>, subkeys: Record<string, string[]> = {}): RegistryReader & { calls: number } {
  const r = {
    calls: 0,
    async values(path: string) { r.calls++; return values[path] ?? {} },
    async subkeys(path: string) { r.calls++; return subkeys[path] ?? [] }
  }
  return r
}
const STORE = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\Repository\\Packages'

describe('abrir o Spotify', () => {
  it('reconhece a app do site (spotify: no Classes) e a da Microsoft Store', async () => {
    expect(await hasSpotifyApp(reg({ 'HKCU\\Software\\Classes\\spotify': { '': 'URL:spotify', 'URL Protocol': '' } }))).toBe(true)
    expect(await hasSpotifyApp(reg({}, { [STORE]: ['Microsoft.Photos_2024.1_x64__8wekyb3d8bbwe', 'SpotifyAB.SpotifyMusic_1.250.0.0_x64__zpdnekdrzrea0'] }))).toBe(true)
    expect(await hasSpotifyApp(reg({}, { [STORE]: ['Microsoft.Photos_2024.1_x64__8wekyb3d8bbwe'] }))).toBe(false)
  })

  it('abre a app se estiver instalada; senão, o leitor no navegador', async () => {
    const opened: string[] = []
    const withApp = createSpotifyOpener({ reg: reg({ 'HKLM\\Software\\Classes\\spotify': { 'URL Protocol': '' } }), openExternal: async (u) => { opened.push(u) } })
    expect(await withApp.open()).toBe('app')
    const without = createSpotifyOpener({ reg: reg({}), openExternal: async (u) => { opened.push(u) } })
    expect(await without.open()).toBe('web')
    expect(opened).toEqual(['spotify:', SPOTIFY_WEB])
  })

  it('depois de encontrar a app não volta a ler o registo', async () => {
    const r = reg({ 'HKCU\\Software\\Classes\\spotify': { 'URL Protocol': '' } })
    const o = createSpotifyOpener({ reg: r, openExternal: async () => undefined })
    await o.open()
    const calls = r.calls
    await o.open()
    expect(r.calls).toBe(calls)
  })
})
