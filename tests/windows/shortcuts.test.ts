import { describe, expect, it } from 'vitest'
import { freeName, gameIcon, syncStartMenu, type Link, type LinkStore } from '../../src/main/windows/shortcuts'
import { readShortcuts } from '../../src/main/platform/shortcuts'

const EXE = 'C:\\Ourox\\Ourox.exe'
const link = (id: number, over: Partial<Link> = {}): Link => ({ target: EXE, args: `--jogar=${id}`, icon: `C:\\j${id}.exe`, ...over })

function store(start: Record<string, Link> = {}): LinkStore & { files: Map<string, Link>; writes: string[]; folder: boolean } {
  const files = new Map(Object.entries(start))
  const s = {
    files, writes: [] as string[], folder: files.size > 0,
    list: async () => [...files.keys()],
    read: (n: string) => files.get(n) ?? null,
    write: (n: string, l: Link) => { s.folder = true; s.writes.push(n); files.set(n, l) },
    remove: async (n: string) => void files.delete(n),
    dropIfEmpty: async () => { if (files.size === 0) s.folder = false }
  }
  return s
}

describe('atalhos no menu Iniciar', () => {
  it('cria os que faltam, tira os que já não são precisos e deixa os certos em paz', async () => {
    const s = store({ Hades: link(1), Velho: link(2) })
    await syncStartMenu(s, new Map([['Hades', link(1)], ['Celeste', link(3)]]))
    expect([...s.files.keys()].sort()).toEqual(['Celeste', 'Hades'])
    expect(s.writes).toEqual(['Celeste'])
  })
  it('a versão portátil mudou de sítio: o atalho passa a apontar para o ficheiro novo', async () => {
    const s = store({ Hades: link(1, { target: 'D:\\antigo.exe' }) })
    await syncStartMenu(s, new Map([['Hades', link(1)]]))
    expect(s.files.get('Hades')?.target).toBe(EXE)
  })
  it('um atalho que a pessoa lá pôs não é nosso e fica', async () => {
    const s = store({ Meu: { target: 'C:\\x.exe', args: '', icon: '' }, Hades: link(1) })
    await syncStartMenu(s, new Map())
    expect([...s.files.keys()]).toEqual(['Meu'])
    expect(s.folder).toBe(true)
  })
  it('nem passa por cima de um com o mesmo nome de um jogo', async () => {
    const own: Link = { target: 'C:\\hades.exe', args: '', icon: '' }
    const s = store({ Hades: own })
    await syncStartMenu(s, new Map([['Hades', link(1)]]))
    expect(s.files.get('Hades')).toEqual(own)
  })
  it('no ambiente de trabalho, o atalho da loja fica e o nosso ganha outro nome', () => {
    const at = (files: Record<string, Link | null>) => (n: string): Link | null | undefined => files[n]
    const steam: Link = { target: 'steam://rungameid/1', args: '', icon: '' }
    expect(freeName('Hades', 1, at({}))).toBe('Hades')
    expect(freeName('Hades', 1, at({ Hades: link(1) }))).toBe('Hades')
    expect(freeName('Hades', 1, at({ Hades: steam }))).toBe('Hades (Ourox)')
    expect(freeName('Hades', 1, at({ Hades: null, 'Hades (Ourox)': link(2) }))).toBe('Hades (Ourox 1)')
  })
  it('sem jogos, a pasta sai', async () => {
    const s = store({ Hades: link(1) })
    await syncStartMenu(s, new Map())
    expect(s.folder).toBe(false)
  })
  it('um atalho que falha não impede os outros', async () => {
    const s = store()
    const write = s.write
    s.write = (n, l) => { if (n === 'Mau') throw new Error('sem acesso'); write(n, l) }
    await syncStartMenu(s, new Map([['Mau', link(1)], ['Bom', link(2)]]), () => undefined)
    expect([...s.files.keys()]).toEqual(['Bom'])
  })
})

describe('o Ourox não toma os seus próprios atalhos por jogos', () => {
  it('ignora os que apontam para o Ourox, instalado ou portátil', async () => {
    const targets: Record<string, string> = { Hades: EXE, Celeste: 'D:\\Ourox Portatil 0.35.0.exe', Peggle: 'D:\\Jogos\\Peggle\\Peggle.exe' }
    const fs = { exists: async () => true, readText: async () => '', list: async () => [], listEntries: async () => Object.keys(targets).map((n) => ({ name: `${n}.lnk`, dir: false })) }
    const found = await readShortcuts({ fs, dirs: ['C:\\Desktop'], target: async (p) => targets[p.split('\\').pop()!.replace('.lnk', '')] })
    expect(found.map((x) => x.name)).toEqual(['Peggle'])
  })
})

describe('ícone do atalho', () => {
  const none = { steamIcon: async () => null, exes: async () => [] }
  it('o executável do jogo vem primeiro, depois o ícone da Steam', async () => {
    expect(await gameIcon({ name: 'Hades', exePath: 'C:\\h\\Hades.exe', steamAppId: 5, dirs: [] }, { ...none, steamIcon: async () => 'C:\\s.ico' })).toBe('C:\\h\\Hades.exe')
    expect(await gameIcon({ name: 'Hades', exePath: null, steamAppId: 5, dirs: [] }, { ...none, steamIcon: async () => 'C:\\s.ico' })).toBe('C:\\s.ico')
  })
  it('sem isso, o executável da pasta que se parece com o nome, e nunca um instalador', async () => {
    const exes = async () => ['unins000.exe', 'crashhandler.exe', 'bin\\deadcells.exe']
    expect(await gameIcon({ name: 'Dead Cells', exePath: null, steamAppId: null, dirs: ['C:\\DC'] }, { ...none, exes })).toBe('C:\\DC\\bin\\deadcells.exe')
    expect(await gameIcon({ name: 'Outro', exePath: null, steamAppId: null, dirs: ['C:\\DC'] }, { ...none, exes })).toBeNull()
  })
})
