import { win32 } from 'node:path'
import { GENERIC_EXES } from '../launch/exeIndex'
import { searchKey } from '../../shared/search'
import { gameFromArgs } from './games'

export interface Link { target: string; args: string; icon: string }

/** A pasta "Ourox" do menu Iniciar; os nomes vão sem ".lnk". */
export interface LinkStore {
  list(): Promise<string[]>
  read(name: string): Link | null
  write(name: string, link: Link): void
  remove(name: string): Promise<void>
  dropIfEmpty(): Promise<void>
}

const same = (a: Link, b: Link): boolean =>
  a.target.toLowerCase() === b.target.toLowerCase() && a.args === b.args && a.icon.toLowerCase() === b.icon.toLowerCase()

/** Nome para um atalho novo sem passar por cima de um que a pessoa já tinha com esse nome (o da loja, por exemplo). */
export function freeName(name: string, gameId: number, taken: (name: string) => Link | null | undefined): string {
  for (const n of [name, `${name} (Ourox)`]) {
    const now = taken(n)
    // undefined = não há; null = há, mas não é um atalho que se consiga ler
    if (now === undefined || (now && gameFromArgs([now.args]) === gameId)) return n
  }
  return `${name} (Ourox ${gameId})`
}

/** Deixa na pasta só os atalhos pedidos. Os que não abrem um jogo pelo Ourox foram lá postos pela pessoa e ficam. */
export async function syncStartMenu(store: LinkStore, wanted: Map<string, Link>, log: (msg: string, e: unknown) => void = console.warn): Promise<void> {
  const names = new Map([...wanted.keys()].map((n) => [n.toLowerCase(), n]))
  const right = new Set<string>()
  for (const name of await store.list()) {
    try {
      const now = store.read(name)
      const want = wanted.get(names.get(name.toLowerCase()) ?? '')
      if (now && want && same(now, want)) right.add(name.toLowerCase())
      // a pessoa pôs lá um com o mesmo nome: fica o dela
      else if (now && want && gameFromArgs([now.args]) === null) right.add(name.toLowerCase())
      else if (now && !want && gameFromArgs([now.args]) !== null) await store.remove(name)
    } catch (e) {
      log(`Atalho ${name}: não foi possível tirar`, e)
    }
  }
  for (const [name, link] of wanted) {
    if (right.has(name.toLowerCase())) continue
    try {
      store.write(name, link)
    } catch (e) {
      log(`Atalho ${name}: não foi possível criar`, e)
    }
  }
  await store.dropIfEmpty()
}

export interface IconGame { name: string; exePath: string | null; steamAppId: number | null; dirs: string[] }
export interface IconDeps {
  /** o .ico que a Steam deixa no registo do Windows ao instalar o jogo */
  steamIcon(appId: number): Promise<string | null>
  /** executáveis de uma pasta, em caminhos relativos */
  exes(dir: string): Promise<string[]>
}

/** Ficheiro com o ícone do jogo; null quando não se sabe (o atalho fica com o do Ourox). */
export async function gameIcon(g: IconGame, deps: IconDeps): Promise<string | null> {
  if (g.exePath) return g.exePath
  const steam = g.steamAppId === null ? null : await deps.steamIcon(g.steamAppId)
  if (steam) return steam
  const plain = (s: string): string => searchKey(s).replace(/ /g, '')
  const name = plain(g.name)
  for (const dir of g.dirs) {
    const exe = (await deps.exes(dir)).find((e) => {
      const base = win32.basename(e)
      const key = plain(base.replace(/\.exe$/i, ''))
      return !GENERIC_EXES.has(base) && key.length > 2 && (name.startsWith(key) || key.startsWith(name))
    })
    if (exe) return win32.join(dir, exe)
  }
  return null
}
