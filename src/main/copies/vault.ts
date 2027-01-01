import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { normalizeName } from '../library/normalize'
import { copyChecked, hashFile, moveFile, writeWhole } from './files'
import type { SaveFile } from './scan'

/**
 * As cópias dos saves. Cada jogo tem uma pasta: "ficheiros" guarda cada ficheiro uma só vez, com o nome do seu
 * conteúdo (sha256), e cada cópia é um .json que diz que ficheiros tinha. O .json é o último a ser escrito:
 * uma cópia a meio não aparece.
 */
export type CopyKind = 'sessao' | 'pedida' | 'antes'

export interface CopiedFile {
  place: string
  token: string
  scope: string
  rel: string
  size: number
  mtimeMs: number
  hash: string
}

export interface Copy {
  v: 1
  id: string
  /** milissegundos */
  at: number
  kind: CopyKind
  /** sítios onde se procurou, mesmo os que estavam vazios: repor só mexe nestes */
  places: string[]
  files: CopiedFile[]
}

export interface GameKey {
  name: string
  /** "steam:480"; um jogo é o mesmo se tiver uma ligação em comum */
  links: string[]
}

export const KEEP = 10
export const KEEP_BEFORE_MS = 90 * 86_400_000

export class VaultFull extends Error {
  constructor() { super('Sem espaço para mais cópias') }
}
/** O save mudou enquanto se copiava. */
export class Moving extends Error {
  constructor() { super('O save estava a mudar') }
}

const INFO = 'jogo.json'
const FILES = 'ficheiros'
const COPY = /^copia-.*\.json$/

export const sameFiles = (a: Pick<CopiedFile, 'scope' | 'token' | 'rel' | 'hash'>[], b: Pick<CopiedFile, 'scope' | 'token' | 'rel' | 'hash'>[]): boolean => {
  const key = (l: typeof a): string => l.map((f) => `${f.scope}|${f.token}|${f.rel}|${f.hash}`).sort().join('\n')
  return a.length === b.length && key(a) === key(b)
}

export class Vault {
  constructor(readonly root: string, private readonly log: (m: string) => void = () => undefined) {}

  /** Pasta do jogo onde se escreve, ou null se ainda não houver. */
  async find(game: GameKey): Promise<string | null> {
    return (await this.findAll(game))[0] ?? null
  }

  /** Todas as pastas do jogo: dois repetidos que se juntaram tinham uma cada. Pelo nome só quando não há ligação nenhuma a uma loja. */
  async findAll(game: GameKey): Promise<string[]> {
    const out: string[] = []
    for (const n of await this.dirs()) {
      const info = await this.info(n)
      if (!info) continue
      const same = game.links.length > 0 || info.links.length > 0
        ? info.links.some((l) => game.links.includes(l))
        : normalizeName(info.name) === normalizeName(game.name)
      if (same) out.push(join(this.root, n))
    }
    return out
  }

  private async open(game: GameKey): Promise<string> {
    const found = await this.find(game)
    if (found) {
      const info = await this.info(found.slice(this.root.length + 1))
      const links = [...new Set([...(info?.links ?? []), ...game.links])]
      if (links.length !== info?.links.length) await writeWhole(join(found, INFO), JSON.stringify({ name: game.name, links }))
      return found
    }
    const slug = game.name.normalize('NFD').replace(/[^\w ]+/g, '').trim().replace(/ +/g, '-').slice(0, 40) || 'jogo'
    const dir = join(this.root, `${slug}-${randomBytes(3).toString('hex')}`)
    await writeWhole(join(dir, INFO), JSON.stringify(game))
    return dir
  }

  /** Da mais recente para a mais antiga. */
  async list(dir: string): Promise<Copy[]> {
    return (await this.read(dir)).copies
  }

  private async read(dir: string): Promise<{ copies: Copy[]; broken: boolean }> {
    const copies: Copy[] = []
    let broken = false
    for (const n of await readdir(dir)) {
      if (!COPY.test(n)) continue
      try {
        const c = JSON.parse(await readFile(join(dir, n), 'utf8')) as Copy
        if (c.v !== 1 || !Array.isArray(c.files) || `copia-${c.id}.json` !== n) throw new Error('forma desconhecida')
        copies.push(c)
      } catch (e) {
        broken = true
        this.log(`Cópias: ${join(dir, n)} ilegível (${String(e)})`)
      }
    }
    return { copies: copies.sort((a, b) => b.at - a.at), broken }
  }

  blob(dir: string, hash: string): string {
    return join(dir, FILES, hash)
  }

  /**
   * Guarda uma cópia, confirmada ficheiro a ficheiro. null = igual à última. A de antes de uma reposição
   * faz-se sempre, mesmo sem espaço marcado: é ela que deixa voltar atrás.
   */
  async save(game: GameKey, o: { files: SaveFile[]; places: string[]; kind: CopyKind; now: number; maxBytes: number }): Promise<Copy | null> {
    const files: (CopiedFile & { path: string })[] = []
    for (const { path, ...f } of o.files) files.push({ ...f, path, hash: await hashFile(path) })
    const existing = await this.find(game)
    const copies = existing ? await this.list(existing) : []
    const last = copies.find((c) => c.kind !== 'antes')
    if (o.kind !== 'antes' && last && sameFiles(last.files, files)) return null

    if (o.kind !== 'antes') {
      const fresh = new Map(files.filter((f) => !existing || !existsSync(this.blob(existing, f.hash))).map((f) => [f.hash, f.size]))
      await this.makeRoom([...fresh.values()].reduce((a, b) => a + b, 0), o.maxBytes, o.now)
    }
    const dir = await this.open(game)
    for (const f of files) {
      const blob = this.blob(dir, f.hash)
      if (existsSync(blob) && (await hashFile(blob)) === f.hash) continue
      try {
        await copyChecked(f.path, `${blob}.tmp`, f.hash)
      } catch (e) {
        await rm(`${blob}.tmp`, { force: true })
        if ((await hashFile(f.path).catch(() => '')) !== f.hash) throw new Moving()
        throw e
      }
      await moveFile(`${blob}.tmp`, blob)
    }
    const at = Math.max(o.now, (copies[0]?.at ?? 0) + 1)
    const copy: Copy = {
      v: 1, id: `${new Date(at).toISOString().replace(/[:.]/g, '-')}-${randomBytes(3).toString('hex')}`, at, kind: o.kind,
      places: o.places, files: files.map(({ path: _, ...f }) => f)
    }
    await writeWhole(join(dir, `copia-${copy.id}.json`), JSON.stringify(copy))
    if (o.kind !== 'antes') await this.prune(dir, o.now)
    return copy
  }

  /** Todos os ficheiros desta cópia estão cá e inteiros? */
  async intact(dir: string, copy: Copy): Promise<boolean> {
    for (const h of new Set(copy.files.map((f) => f.hash))) if ((await hashFile(this.blob(dir, h)).catch(() => '')) !== h) return false
    return true
  }

  private async prune(dir: string, now: number): Promise<void> {
    const copies = await this.list(dir)
    const extra = copies.filter((c) => c.kind !== 'antes').slice(KEEP)
    const old = copies.filter((c) => c.kind === 'antes' && now - c.at > KEEP_BEFORE_MS)
    if (extra.length + old.length > 0) await this.drop(dir, [...extra, ...old])
  }

  /** Apaga cópias e os ficheiros que mais nenhuma usa. */
  private async drop(dir: string, copies: Copy[]): Promise<void> {
    for (const c of copies) await rm(join(dir, `copia-${c.id}.json`), { force: true })
    const { copies: left, broken } = await this.read(dir)
    // com uma cópia ilegível não se sabe de que ficheiros precisa: ficam todos
    if (broken) return
    const used = new Set(left.flatMap((c) => c.files.map((f) => f.hash)))
    for (const n of await readdir(join(dir, FILES)).catch(() => [])) if (!used.has(n)) await rm(join(dir, FILES, n), { force: true })
  }

  /** Tira as mais antigas até caber; nunca a última de cada jogo nem as de antes de uma reposição. */
  private async makeRoom(need: number, maxBytes: number, now: number): Promise<void> {
    let used = await this.used()
    if (used + need <= maxBytes) return
    const spare: { dir: string; copy: Copy }[] = []
    // o que fica mesmo depois de sair tudo o que pode sair
    let least = 0
    for (const n of await this.dirs()) {
      const dir = join(this.root, n)
      await this.prune(dir, now)
      const { copies, broken } = await this.read(dir)
      const old = copies.filter((c) => c.kind !== 'antes').slice(1)
      spare.push(...old.map((copy) => ({ dir, copy })))
      const needed = old.length > 0 && !broken ? new Set(copies.filter((c) => !old.includes(c)).flatMap((c) => c.files.map((f) => f.hash))) : null
      for (const f of await readdir(join(dir, FILES)).catch(() => [])) if (!needed || needed.has(f)) least += (await stat(join(dir, FILES, f))).size
    }
    // nem assim cabe: não se apaga nada
    if (least + need > maxBytes) throw new VaultFull()
    spare.sort((a, b) => a.copy.at - b.copy.at)
    used = await this.used()
    for (const s of spare) {
      if (used + need <= maxBytes) return
      await this.drop(s.dir, [s.copy])
      used = await this.used()
    }
    if (used + need > maxBytes) throw new VaultFull()
  }

  /** Espaço ocupado pelos ficheiros guardados. */
  async used(): Promise<number> {
    let n = 0
    for (const d of await this.dirs()) {
      const dir = join(this.root, d, FILES)
      for (const f of await readdir(dir).catch(() => [])) n += (await stat(join(dir, f))).size
    }
    return n
  }

  private async dirs(): Promise<string[]> {
    if (!existsSync(this.root)) return []
    return (await readdir(this.root, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort()
  }

  private async info(name: string): Promise<GameKey | null> {
    try {
      const i = JSON.parse(await readFile(join(this.root, name, INFO), 'utf8')) as GameKey
      return typeof i.name === 'string' && Array.isArray(i.links) ? i : null
    } catch {
      return null
    }
  }

  /** Copia tudo para outra pasta e confirma lá cada ficheiro. Aqui fica tudo, até clear(). */
  async copyTo(target: string): Promise<void> {
    await mkdir(target, { recursive: true })
    const all: { from: string; to: string }[] = []
    const walk = async (rel: string): Promise<void> => {
      for (const e of await readdir(join(this.root, rel), { withFileTypes: true })) {
        const next = join(rel, e.name)
        if (e.isDirectory()) await walk(next)
        else if (e.isFile()) all.push({ from: join(this.root, next), to: join(target, next) })
      }
    }
    if (existsSync(this.root)) await walk('')
    // os .json por último, para uma mudança a meio não deixar lá cópias sem ficheiros
    all.sort((a, b) => Number(a.from.endsWith('.json')) - Number(b.from.endsWith('.json')))
    for (const f of all) await copyChecked(f.from, f.to, await hashFile(f.from))
  }

  async clear(): Promise<void> {
    for (const n of await this.dirs()) await rm(join(this.root, n), { recursive: true, force: true })
  }
}
