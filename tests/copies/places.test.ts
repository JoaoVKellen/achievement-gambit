import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { contextsOf, steamUserIds, type Machine } from '../../src/main/copies/contexts'
import { SaveIndex, placesOf } from '../../src/main/copies/places'
import { scan } from '../../src/main/copies/scan'
import type { PlatformLink } from '../../src/main/db/repo'
import { clean, put, tmp } from './helpers'

let dir: string
beforeEach(() => { dir = tmp() })
afterEach(() => clean(dir))

const index = (...places: [string, string[]][]): SaveIndex => new SaveIndex([['Jogo', 10, 20, [11], [], ['steam'], places]])
const machine = (p: Partial<Machine> = {}): Machine => ({
  linux: false, home: join(dir, 'eu'), documents: join(dir, 'docs'), appData: join(dir, 'eu/AppData/Roaming'), localAppData: join(dir, 'eu/AppData/Local'),
  programData: join(dir, 'pd'), publicDir: join(dir, 'pub'), winDir: join(dir, 'win'),
  steam: async () => ({ path: join(dir, 'Steam'), steamId: '76561198000000001' }), ubisoftDir: async () => null, ...p
})
const link = (platform: PlatformLink['platform'], platformGameId: string, installDir: string | null = null): PlatformLink => ({ platform, platformGameId, installDir })
const found = async (i: SaveIndex, links: PlatformLink[], m = machine()): Promise<string[]> =>
  (await scan(placesOf(i.find({ name: 'Jogo', steam: 10, gog: null })!, await contextsOf(links, m)))).map((f) => `${f.token}/${f.rel}`)

describe('a lista dos sítios', () => {
  it('a que vai com a app lê-se e conhece jogos a sério', () => {
    const real = SaveIndex.read(join(__dirname, '../../build/saves/lugares.json.gz'))
    const w3 = real.find({ name: 'The Witcher 3: Wild Hunt', steam: 292030, gog: null })
    expect(w3?.places.map((p) => p.pattern)).toContain('<winDocuments>/The Witcher 3/gamesaves/*.sav')
    expect(w3).toBe(real.find({ name: 'outro nome', steam: null, gog: 1495134320 }))
    expect(w3?.cloud).toContain('steam')
  })

  it('encontra pelo número, por outra edição e pelo nome; na dúvida, nenhum', () => {
    const e = ['<home>/x', ['w:']] as [string, string[]]
    const i = new SaveIndex([['Prey', 1, 0, [3], [], [], [e]], ['Só um™', 0, 0, [], [], [], [e]], ['Igual', 5, 0, [], [], [], [e]], ['Igual', 6, 0, [], [], [], [e]]])
    expect(i.find({ name: 'x', steam: 1, gog: null })?.name).toBe('Prey')
    expect(i.find({ name: 'x', steam: 3, gog: null })?.name).toBe('Prey')
    expect(i.find({ name: 'só um', steam: null, gog: null })?.name).toBe('Só um™')
    // o Prey com outro número é outro jogo
    expect(i.find({ name: 'Prey', steam: 2, gog: null })).toBeNull()
    expect(i.find({ name: 'Igual', steam: null, gog: null })).toBeNull()
  })
})

describe('os ficheiros', () => {
  it('só os do save, da loja certa e deste sistema', async () => {
    put(dir, { 'docs/Jogo/a.sav': '1', 'docs/Jogo/video.ini': 'x', 'docs/Jogo/sub/b.sav': '2', 'eu/AppData/LocalLow/J/s1/p.dat': '3', 'eu/.config/j/z': 'n', 'gog/z.sav': 'g' })
    const i = index(['<winDocuments>/Jogo/*.sav', ['w:']], ['<home>/AppData/LocalLow/J', ['w:']], ['<xdgConfig>/j', ['l:']], ['<base>/z.sav', ['w:gog']])
    expect(await found(i, [link('steam', '10', join(dir, 'gog'))])).toEqual(['winDocuments/Jogo/a.sav', 'home/AppData/LocalLow/J/s1/p.dat'])
    expect(await found(i, [link('gog', '20', join(dir, 'gog'))])).toContain('base/z.sav')
  })

  it('o mesmo save visto por duas lojas conta uma vez', async () => {
    put(dir, { 'docs/Jogo/a.sav': '1' })
    expect(await found(index(['<winDocuments>/Jogo', ['w:']]), [link('steam', '10'), link('gog', '20')])).toEqual(['winDocuments/Jogo/a.sav'])
  })

  it('na Steam, só a conta deste PC', async () => {
    const [long, short] = steamUserIds('76561198000000001')
    expect(short).toBe('39734273')
    put(dir, { [`Steam/userdata/${short}/10/remote/a`]: 'eu', 'Steam/userdata/999/10/remote/a': 'irmão', [`docs/J/${long}/b`]: 'eu', 'docs/J/outra/b': 'x' })
    const i = index(['<root>/userdata/<storeUserId>/10/remote', [':steam']], ['<winDocuments>/J/<storeUserId>', ['w:']])
    expect(await found(i, [link('steam', '10')])).toEqual([`root/userdata/${short}/10/remote/a`, `winDocuments/J/${long}/b`].sort((a, b) => (a.startsWith('root') ? -1 : 1) - (b.startsWith('root') ? -1 : 1)))
  })

  it('nunca entra em pastas de cracks nem de emuladores da Steam', async () => {
    put(dir, { 'pub/Documents/Steam/CODEX/10/a.sav': 'x', 'docs/Jogo/steam_settings/a.sav': 'x', 'docs/Jogo/a.sav': '1' })
    expect(await found(index(['<winPublic>/Documents/Steam/*/10', ['w:']], ['<winDocuments>/Jogo', ['w:']]), [link('steam', '10')])).toEqual(['winDocuments/Jogo/a.sav'])
  })

  it('padrões: **, ? e [0,1]', async () => {
    put(dir, { 'docs/J/x/y/a.sav': '', 'docs/J/b.sav': '', 'docs/K/s01': '', 'docs/K/s0': '', 'docs/L/p0': '', 'docs/L/p7': '' })
    expect((await found(index(['<winDocuments>/J/**/*.sav', ['w:']], ['<winDocuments>/K/s0?', ['w:']], ['<winDocuments>/L/p[0,1]', ['w:']]), [link('steam', '10')])).sort())
      .toEqual(['winDocuments/J/b.sav', 'winDocuments/J/x/y/a.sav', 'winDocuments/K/s01', 'winDocuments/L/p0'])
  })
})

// o Proton só existe em Linux, onde maiúsculas e minúsculas fazem diferença
describe.skipIf(process.platform === 'win32')('Steam Deck', () => {
  const deck = (): Machine => machine({ linux: true, home: join(dir, 'deck'), heroicRoots: [join(dir, 'heroic')] })

  it('jogo de Windows na Steam: procura no Proton dele, sem ligar a maiúsculas', async () => {
    const lib = join(dir, 'sd/steamapps')
    mkdirSync(join(lib, 'common/Jogo'), { recursive: true })
    put(lib, { 'compatdata/10/pfx/drive_c/users/steamuser/Documents/jogo/A.sav': '1' })
    expect(await found(index(['<winDocuments>/Jogo/*.sav', ['w:']]), [link('steam', '10', join(lib, 'common/Jogo'))], deck())).toEqual(['winDocuments/jogo/A.sav'])
  })

  it('jogo da Epic: procura no prefixo que o Heroic usa', async () => {
    const prefix = join(dir, 'Prefixes/Jogo')
    put(dir, { 'heroic/GamesConfig/App1.json': JSON.stringify({ App1: { winePrefix: prefix } }), 'Prefixes/Jogo/pfx/drive_c/users/steamuser/AppData/Roaming/J/s': '1' })
    expect(await found(index(['<winAppData>/J', ['w:']]), [link('epic', 'ns:id:App1')], deck())).toEqual(['winAppData/J/s'])
  })
})
