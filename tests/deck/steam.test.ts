import { describe, expect, it } from 'vitest'
import { createLinuxRegistry } from '../../src/main/deck/steamRoot'
import { detectSteam, readSteamManifest } from '../../src/main/platform/steam'
import { detectSteamId } from '../../src/main/steam/account'
import type { FileSystem } from '../../src/main/platform/types'

const HOME = '/home/deck'
const MAIN = `${HOME}/.local/share/Steam`
const SD = '/run/media/deck/Cartao'
const manifest = (id: number, name: string, dir: string, flags = 4): string =>
  `"AppState"\n{\n\t"appid"\t\t"${id}"\n\t"name"\t\t"${name}"\n\t"StateFlags"\t\t"${flags}"\n\t"installdir"\t\t"${dir}"\n\t"BytesToDownload"\t"10"\n}`

/** o Linux distingue maiúsculas: caminhos comparados tal e qual */
function fs(files: Record<string, string>): FileSystem {
  const paths = Object.keys(files)
  return {
    exists: async (p) => p in files || paths.some((f) => f.startsWith(p + '/')),
    readText: async (p) => { if (!(p in files)) throw new Error('ENOENT ' + p); return files[p] },
    list: async (d) => [...new Set(paths.filter((f) => f.startsWith(d + '/')).map((f) => f.slice(d.length + 1).split('/')[0]))]
  }
}
const FILES = {
  [`${MAIN}/steamapps/libraryfolders.vdf`]: `"libraryfolders"\n{\n\t"0"\n\t{\n\t\t"path"\t\t"${MAIN}"\n\t}\n\t"1"\n\t{\n\t\t"path"\t\t"${SD}"\n\t}\n}`,
  [`${MAIN}/steamapps/appmanifest_620.acf`]: manifest(620, 'Portal 2', 'Portal 2'),
  [`${MAIN}/steamapps/appmanifest_1493710.acf`]: manifest(1493710, 'Proton Experimental', 'Proton - Experimental'),
  [`${MAIN}/steamapps/appmanifest_2805730.acf`]: manifest(2805730, 'Proton 9.0', 'Proton 9.0'),
  [`${MAIN}/steamapps/appmanifest_1628350.acf`]: manifest(1628350, 'Steam Linux Runtime 3.0 (sniper)', 'SteamLinuxRuntime_sniper'),
  [`${SD}/steamapps/appmanifest_1145360.acf`]: manifest(1145360, 'Hades', 'Hades'),
  [`${SD}/steamapps/appmanifest_7.acf`]: manifest(7, 'Proton Pulse', 'Proton Pulse'),
  [`${MAIN}/config/loginusers.vdf`]: '"users"\n{\n\t"76561190000000001"\n\t{\n\t\t"MostRecent"\t\t"1"\n\t}\n}'
}

describe('Steam em Linux', () => {
  it('lê os jogos do disco e do cartão SD, sem o Proton nem os runtimes', async () => {
    const f = fs(FILES)
    const games = await detectSteam({ fs: f, reg: createLinuxRegistry(f, HOME), log: () => undefined })
    expect(games.map((g) => [g.name, g.installDir, g.installed])).toEqual([
      ['Portal 2', `${MAIN}/steamapps/common/Portal 2`, true],
      ['Hades', `${SD}/steamapps/common/Hades`, true],
      ['Proton Pulse', `${SD}/steamapps/common/Proton Pulse`, true]
    ])
  })
  it('lê o progresso da instalação e a conta', async () => {
    const f = fs(FILES)
    expect((await readSteamManifest(f, [SD], '1145360'))?.bytesToDownload).toBe(10)
    expect(await detectSteamId(f, MAIN)).toBe('76561190000000001')
  })
  it('encontra a Steam em Flatpak e, sem Steam, não inventa nada', async () => {
    const flat = `${HOME}/.var/app/com.valvesoftware.Steam/.local/share/Steam`
    const reg = createLinuxRegistry(fs({ [`${flat}/steamapps/x`]: '' }), HOME)
    expect(await reg.values('HKCU\\Software\\Valve\\Steam')).toEqual({ SteamPath: flat })
    expect(await reg.values('HKLM\\SOFTWARE\\GOG.com')).toEqual({})
    expect(await createLinuxRegistry(fs({}), HOME).values('HKCU\\Software\\Valve\\Steam')).toEqual({})
  })
})
