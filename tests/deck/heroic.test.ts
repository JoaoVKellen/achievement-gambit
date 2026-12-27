import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createHeroicEpic, createHeroicGog, hasHeroic, heroicUrl, linuxStoreTarget } from '../../src/main/deck/heroic'
import { desktopEntry, ensureShortcut } from '../../src/main/deck/shortcut'
import type { FileSystem, RegistryReader } from '../../src/main/platform/types'
import type { PlatformLink } from '../../src/main/db/repo'

const HOME = '/home/deck'
const FLAT = `${HOME}/.var/app/com.heroicgameslauncher.hgl/config/heroic`
const NATIVE = `${HOME}/.config/heroic`
const GAMES = `${HOME}/Games/Heroic`
const reg = {} as RegistryReader

function fs(files: Record<string, string>): FileSystem {
  const paths = Object.keys(files)
  return {
    exists: async (p) => p in files || paths.some((f) => f.startsWith(p + '/')),
    readText: async (p) => { if (!(p in files)) throw new Error('ENOENT ' + p); return files[p] },
    list: async () => []
  }
}
const epic = (root: string, installed: object): Record<string, string> => ({
  [`${root}/legendaryConfig/legendary/installed.json`]: JSON.stringify(installed),
  [`${root}/legendaryConfig/legendary/metadata/Quail.json`]: JSON.stringify({ app_name: 'Quail', metadata: { id: 'item1', namespace: 'ns1', title: 'Hades' } })
})
const quail = { app_name: 'Quail', title: 'Hades', install_path: `${GAMES}/Hades`, executable: 'x64\\Hades.exe', is_dlc: false }

describe('Heroic', () => {
  it('Epic: o id é o mesmo da conta, sem DLC nem jogos sem dados', async () => {
    const f = fs({
      ...epic(FLAT, { Quail: quail, Extra: { ...quail, is_dlc: true }, SemDados: { ...quail, app_name: 'SemDados' } }),
      [`${GAMES}/Hades/x64/Hades.exe`]: ''
    })
    const log = vi.fn()
    expect(await createHeroicEpic(HOME)({ fs: f, reg, log })).toEqual([
      { platform: 'epic', platformGameId: 'ns1:item1:Quail', name: 'Hades', installDir: `${GAMES}/Hades`, exePath: `${GAMES}/Hades/x64/Hades.exe`, installed: true }
    ])
    expect(log).toHaveBeenCalledTimes(1)
  })
  it('GOG: nome da biblioteca do Heroic; jogo cuja pasta não está (cartão SD fora) fica por instalar', async () => {
    const f = fs({
      [`${NATIVE}/gog_store/installed.json`]: JSON.stringify({ installed: [
        { appName: '1207664643', install_path: `${GAMES}/Witcher`, executable: 'start.sh', is_dlc: false, platform: 'linux' },
        { appName: '99', install_path: '/run/media/deck/SD/Outro Jogo', executable: 'a.exe', is_dlc: false }
      ] }),
      [`${NATIVE}/store_cache/gog_library.json`]: JSON.stringify({ games: [{ app_name: '1207664643', title: 'The Witcher 3' }] }),
      [`${GAMES}/Witcher/start.sh`]: ''
    })
    expect((await createHeroicGog(HOME)({ fs: f, reg, log: () => undefined })).map((g) => [g.platformGameId, g.name, g.exePath, g.installed])).toEqual([
      ['1207664643', 'The Witcher 3', `${GAMES}/Witcher/start.sh`, true],
      ['99', 'Outro Jogo', '/run/media/deck/SD/Outro Jogo/a.exe', false]
    ])
  })
  it('o mesmo jogo em duas instalações do Heroic conta uma vez, e ficheiros estragados não param a leitura', async () => {
    const f = fs({
      ...epic(FLAT, { Quail: { ...quail, install_path: '/desaparecida' } }),
      ...epic(NATIVE, { Quail: quail }),
      [`${GAMES}/Hades/a`]: '',
      [`${FLAT}/gog_store/installed.json`]: '{estragado'
    })
    const games = await createHeroicEpic(HOME)({ fs: f, reg, log: () => undefined })
    expect(games.map((g) => [g.installDir, g.installed])).toEqual([[`${GAMES}/Hades`, true]])
    expect(await createHeroicGog(HOME)({ fs: f, reg, log: () => undefined })).toEqual([])
    expect(await createHeroicEpic(HOME)({ fs: fs({}), reg, log: () => undefined })).toEqual([])
  })
  it('abre pelo Heroic, avisa se ele faltar e diz que lojas não existem na Deck', async () => {
    const link = (platform: string, platformGameId: string): PlatformLink => ({ platform, platformGameId, installDir: null }) as PlatformLink
    expect(heroicUrl(link('epic', 'ns1:item1:Quail'), 'play')).toBe('heroic://launch?appName=Quail&runner=legendary&gui=false')
    expect(heroicUrl(link('gog', '42'), 'install')).toBe('heroic://launch?appName=42&runner=gog')
    const yes = async (): Promise<boolean> => true
    expect(await linuxStoreTarget(link('gog', '42'), 'play', yes)).toEqual({ kind: 'uri', value: 'heroic://launch?appName=42&runner=gog&gui=false' })
    expect(await linuxStoreTarget(link('gog', '42'), 'play', async () => false)).toBe('sem-heroic')
    expect(await linuxStoreTarget(link('ea', '1'), 'play', yes)).toBe('so-windows')
    expect(await linuxStoreTarget(link('steam', '620'), 'play', yes)).toBeNull()
    expect(await hasHeroic(fs({ '/var/lib/flatpak/app/com.heroicgameslauncher.hgl/x': '' }), HOME)).toBe(true)
    expect(await hasHeroic(fs({}), HOME)).toBe(false)
  })
})

describe('Atalho na lista da Steam', () => {
  it('protege os caracteres especiais do caminho', () => {
    const e = desktopEntry('/home/deck/a b/100% $x.AppImage', '/i.png')
    expect(e).toContain('Exec="/home/deck/a b/100%% \\\\$x.AppImage"\n')
    expect(e).toContain('TryExec=/home/deck/a b/100% $x.AppImage\n')
  })
  it('cria-o ao abrir, não mexe se já estiver certo e acerta-o se o ficheiro mudar de sítio', async () => {
    const home = mkdtempSync(join(tmpdir(), 'ourox-'))
    const icon = join(home, 'tray.png')
    writeFileSync(icon, 'png')
    const file = join(home, '.local/share/applications/ourox.desktop')
    expect(await ensureShortcut({ appImage: undefined, home, icon })).toBe(false)
    expect(await ensureShortcut({ appImage: '/x/Ourox.AppImage', home, icon })).toBe(true)
    expect(await ensureShortcut({ appImage: '/x/Ourox.AppImage', home, icon })).toBe(false)
    expect(await ensureShortcut({ appImage: '/y/Ourox.AppImage', home, icon })).toBe(true)
    expect(readFileSync(file, 'utf8')).toContain('Exec="/y/Ourox.AppImage"')
    expect(readFileSync(join(home, '.local/share/icons/ourox.png'), 'utf8')).toBe('png')
    if (process.platform !== 'win32') expect(statSync(file).mode & 0o111).not.toBe(0)
  })
})
