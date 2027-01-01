import { existsSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import type { ChooseSaveFolderResult, RestoreSaveResult, SaveCopySettings, SaveProblem, SavesView } from '../../shared/api'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import { appIdKey } from '../saves/engine'
import { isForbidden } from '../saves/rules'
import { contextsOf, type Machine } from './contexts'
import { hashFile } from './files'
import { chosenPlace, isPlace, placesOf, storeNames, type Place, type SaveEntry, type SaveIndex } from './places'
import { TooBig, scan, stamp } from './scan'
import { applySwap, pending, recover, swapped, type SwapInput } from './swap'
import { Moving, Vault, VaultFull, sameFiles, type Copy, type CopyKind, type GameKey } from './vault'

/** desligado de origem: só há cópias depois de alguém as ligar nas Definições */
const ON = 'saves_on'
const MAX_GB = 'saves_max_gb'
const DIR = 'saves_dir'
/** pasta escolhida pelo jogador; passa para o jogo que fica quando se juntam repetidos */
export const SAVE_DIR_KEY = 'save_dir_'
export const GB_CHOICES = [1, 5, 10, 25, 50] as const
const DEFAULT_GB = 5
/** nome da pasta que se cria dentro da que o jogador escolher para as cópias */
const FOLDER = 'Cópias de saves do Ourox'

const QUIET_MS = 5_000
const SETTLE_TRIES = 24

const NO_SAVES: repo.Platform[] = ['psn', 'nintendo', 'emulacao']

export interface SaveCopiesDeps {
  db: Db
  index(): SaveIndex
  machine: Machine
  /** onde ficam as cópias de origem, e os diários das trocas */
  dataDir: string
  /** o jogo está aberto, ou a abrir, neste momento? null = não se conseguiu ver */
  isOpen(gameId: number): Promise<boolean | null>
  now(): number
  sleep(ms: number): Promise<void>
  log(...args: unknown[]): void
  /** testes: para a troca num passo */
  step?(name: string): void
}

const problemOf = (e: unknown): SaveProblem =>
  e instanceof TooBig ? 'grande' : e instanceof VaultFull ? 'cheio' : e instanceof Moving ? 'a-mudar' : 'falhou'

const holds = (parent: string, child: string): boolean => {
  const r = relative(parent, child)
  return r === '' || (r !== '..' && !r.startsWith(`..${sep}`) && !isAbsolute(r))
}

/** Cópias dos saves: guarda uma ao fechar cada jogo e repõe qualquer uma, sempre com cópia do que lá estava. */
export class SaveCopies {
  private queue: Promise<unknown> = Promise.resolve()
  private readonly problems = new Map<number, SaveProblem>()
  private readonly swapping = new Set<number>()
  private index: SaveIndex | null = null

  constructor(private readonly deps: SaveCopiesDeps) {}

  private get swaps(): string { return join(this.deps.dataDir, 'trocas') }
  private get customDir(): string | null { return repo.getSyncState(this.deps.db, DIR) || null }
  private get root(): string { return this.customDir ?? join(this.deps.dataDir, 'copias') }
  private vault(): Vault { return new Vault(this.root, (m) => this.deps.log(m)) }
  /** a pasta escolhida pode estar num disco externo que não está ligado: aí não se cria outra no mesmo caminho */
  private get reachable(): boolean { return this.customDir === null || existsSync(this.customDir) }

  settings(): SaveCopySettings {
    const gb = Number(repo.getSyncState(this.deps.db, MAX_GB))
    return {
      on: repo.getSyncState(this.deps.db, ON) === '1',
      maxGb: (GB_CHOICES as readonly number[]).includes(gb) ? gb : DEFAULT_GB,
      choices: [...GB_CHOICES],
      folder: this.root,
      missing: !this.reachable
    }
  }

  async usage(): Promise<SaveCopySettings & { used: number }> {
    return { ...this.settings(), used: this.reachable ? await this.vault().used() : 0 }
  }

  set(p: { on?: unknown; maxGb?: unknown }): void {
    if (p.on !== undefined) {
      if (typeof p.on !== 'boolean') throw new Error('Opção inválida')
      repo.setSyncState(this.deps.db, ON, p.on ? '1' : '')
    }
    if (p.maxGb !== undefined) {
      if (!(GB_CHOICES as readonly unknown[]).includes(p.maxGb)) throw new Error('Espaço inválido')
      repo.setSyncState(this.deps.db, MAX_GB, String(p.maxGb))
    }
  }

  /** Passa as cópias para dentro desta pasta. */
  setFolder(parent: string): Promise<void> {
    return this.serial(async () => {
      if (!this.reachable) throw new Error('A pasta das cópias não está ligada')
      const target = join(parent, FOLDER)
      if (holds(this.root, target) || isForbidden(target)) throw new Error('Escolhe outra pasta')
      const old = this.vault()
      await old.copyTo(target)
      repo.setSyncState(this.deps.db, DIR, target)
      // só se apaga daqui com a pasta nova já guardada
      await old.clear().catch((e) => this.deps.log('A pasta antiga das cópias não ficou limpa', e))
    })
  }

  private key(game: repo.GameWithPlatforms): GameKey {
    return { name: game.name, links: game.platforms.map((l) => `${l.platform}:${l.platformGameId}`) }
  }

  private game(id: number): repo.GameWithPlatforms {
    const g = repo.listGames(this.deps.db).find((x) => x.id === id)
    if (!g) throw new Error('Jogo desconhecido')
    return g
  }

  private entry(g: repo.GameWithPlatforms): SaveEntry | null {
    const id = (p: repo.Platform): number | null => Number(g.platforms.find((l) => l.platform === p)?.platformGameId) || null
    this.index ??= this.deps.index()
    return this.index.find({ name: g.name, steam: id('steam') ?? (Number(repo.getSyncState(this.deps.db, appIdKey(g.id))) || null), gog: id('gog') })
  }

  private async places(g: repo.GameWithPlatforms): Promise<Place[]> {
    const chosen = repo.getSyncState(this.deps.db, SAVE_DIR_KEY + g.id)
    if (chosen) return [chosenPlace(chosen)]
    const e = this.entry(g)
    if (!e) return []
    // um jogo que mudou de pasta fica com a ligação antiga: conta a do executável, e as que já não existem vão para o fim
    const rank = (l: repo.PlatformLink): number => (!l.installDir ? 1 : !existsSync(l.installDir) ? 2 : g.exePath && holds(l.installDir, g.exePath) ? 0 : 1)
    return placesOf(e, await contextsOf([...g.platforms].sort((a, b) => rank(a) - rank(b)), this.deps.machine))
  }

  async view(gameId: number): Promise<SavesView> {
    const g = this.game(gameId)
    const chosen = repo.getSyncState(this.deps.db, SAVE_DIR_KEY + gameId)
    const base = { on: this.settings().on, chosen: !!chosen, folders: [], cloud: false, problem: null, copies: [] }
    // desligado nas Definições: não se lê nada no disco
    if (!base.on) return { ...base, status: 'sem-suporte' }
    if (g.platforms.length > 0 && g.platforms.every((l) => NO_SAVES.includes(l.platform))) return { ...base, status: 'sem-suporte' }
    const places = await this.places(g)
    let problem = this.problems.get(gameId) ?? null
    let folders: string[] = []
    try {
      const files = await scan(places)
      const dirs = files.map((f) => f.path.slice(0, f.path.lastIndexOf(sep)))
      // só as de cima: as subpastas do save não interessam
      folders = [...new Set(dirs)].filter((d, _, all) => !all.some((o) => o !== d && holds(o, d)))
    } catch (e) {
      problem = problemOf(e)
    }
    const stores = g.platforms.flatMap((l) => storeNames(l.platform))
    const copies: Copy[] = []
    if (!this.reachable) problem = 'sem-pasta'
    else {
      const vault = this.vault()
      for (const dir of await vault.findAll(this.key(g))) copies.push(...(await vault.list(dir)))
      copies.sort((x, y) => y.at - x.at)
    }
    return {
      ...base,
      status: places.length === 0 ? 'desconhecido' : folders.length > 0 ? 'ok' : 'sem-save',
      folders: folders.slice(0, 4),
      cloud: !chosen && (this.entry(g)?.cloud.some((s) => stores.includes(s)) ?? false),
      problem,
      copies: copies.map((c) => ({ id: c.id, at: Math.floor(c.at / 1000), kind: c.kind, files: c.files.length, bytes: c.files.reduce((n, f) => n + f.size, 0) }))
    }
  }

  /** O jogo fechou: espera que o save pare de mudar e guarda uma cópia. Nunca lança. */
  async afterClose(gameId: number): Promise<void> {
    if (!this.settings().on) return
    try {
      const g = this.game(gameId)
      const places = await this.places(g)
      if (places.length === 0) return
      let last: string | null = null
      for (let i = 0; i < SETTLE_TRIES; i++) {
        // desligado entretanto
        if (!this.settings().on) return
        const now = stamp(await scan(places))
        if (now === last) break
        last = now
        await this.deps.sleep(QUIET_MS)
      }
      // voltou a abrir: a cópia faz-se quando fechar outra vez
      if (await this.deps.isOpen(gameId)) return
      await this.serial(() => this.copy(g, places, 'sessao'))
    } catch (e) {
      this.problems.set(gameId, problemOf(e))
      this.deps.log('Cópia do save falhou', e)
    }
  }

  copyNow(gameId: number): Promise<'ok' | 'igual' | 'sem-save' | 'aberto' | SaveProblem> {
    return this.serial(async () => {
      if (!this.settings().on) return 'falhou'
      const g = this.game(gameId)
      if (await this.deps.isOpen(gameId)) return 'aberto'
      try {
        return await this.copy(g, await this.places(g), 'pedida')
      } catch (e) {
        this.deps.log('Cópia do save falhou', e)
        const p = problemOf(e)
        this.problems.set(gameId, p)
        return p
      }
    })
  }

  private async copy(g: repo.GameWithPlatforms, places: Place[], kind: CopyKind): Promise<'ok' | 'igual' | 'sem-save' | 'sem-pasta'> {
    if (!this.reachable) {
      this.problems.set(g.id, 'sem-pasta')
      return 'sem-pasta'
    }
    await recover(this.swaps, g.id)
    const files = await scan(places)
    // um save apagado não se copia: as cópias de antes ficam como estão
    if (files.length === 0) return 'sem-save'
    const made = await this.vault().save(this.key(g), { files, places: places.map((p) => p.key), kind, now: this.deps.now(), maxBytes: this.settings().maxGb * 1e9 })
    this.problems.delete(g.id)
    return made ? 'ok' : 'igual'
  }

  /** Põe uma cópia no lugar do save atual. O atual fica guardado antes, e volta sozinho se algo falhar. */
  restore(gameId: number, copyId: string): Promise<RestoreSaveResult> {
    return this.serial(async () => {
      if (!this.settings().on) return { ok: false, error: 'falhou' }
      const g = this.game(gameId)
      if (!this.reachable) return { ok: false, error: 'sem-pasta' }
      this.swapping.add(gameId)
      try {
        // já marcado como em troca: a app não o abre a partir daqui
        const open = await this.deps.isOpen(gameId)
        if (open !== false) return { ok: false, error: open ? 'aberto' : 'por-ver' }
        await recover(this.swaps, gameId)
        const vault = this.vault()
        let dir: string | null = null
        let copy: Copy | undefined
        for (const d of await vault.findAll(this.key(g))) {
          copy = (await vault.list(d)).find((c) => c.id === copyId)
          dir = d
          if (copy) break
        }
        if (!dir || !copy) return { ok: false, error: 'sem-copia' }
        if (!(await vault.intact(dir, copy))) return { ok: false, error: 'estragada' }

        const known = await this.places(g)
        const places = known.filter((p) => copy.places.some((k) => isPlace(p, k)))
        const targets = new Map<string, { hash: string; mtimeMs: number }>()
        for (const f of copy.files) {
          const p = places.find((x) => isPlace(x, f.place))
          const parts = f.rel.split('/').filter(Boolean)
          // o jogo já não está instalado nesta loja, ou a pasta escolhida é outra
          if (!p) return { ok: false, error: 'sem-lugar' }
          const target = join(p.dir, ...parts)
          if (!holds(p.dir, target) || parts.includes('..') || isForbidden(target)) return { ok: false, error: 'sem-lugar' }
          targets.set(target, { hash: f.hash, mtimeMs: f.mtimeMs })
        }

        const current = await scan(places)
        const now = await Promise.all(current.map(async ({ path, ...f }) => ({ ...f, hash: await hashFile(path) })))
        if (sameFiles(now, copy.files)) return { ok: true, same: true, undo: null }
        const before = await vault.save(this.key(g), { files: current, places: places.map((p) => p.key), kind: 'antes', now: this.deps.now(), maxBytes: 0 })
        const beforeDir = await vault.find(this.key(g))
        if (!before || !beforeDir || !(await vault.intact(beforeDir, before))) throw new Error('A cópia do save atual não ficou boa')

        const from = dir
        const inputs: SwapInput[] = [...targets].map(([target, f]) => ({ target, had: existsSync(target), hash: f.hash, mtimeMs: f.mtimeMs, source: vault.blob(from, f.hash) }))
        const inside = new Set([...targets.keys()].map((t) => (process.platform === 'win32' ? t.toLowerCase() : t)))
        for (const f of current) {
          if (!inside.has(process.platform === 'win32' ? f.path.toLowerCase() : f.path)) inputs.push({ target: f.path, had: true, hash: null, mtimeMs: 0, source: null })
        }
        // um ficheiro que não está na cópia de antes não se pode substituir
        const saved = new Set(current.map((f) => (process.platform === 'win32' ? f.path.toLowerCase() : f.path)))
        if (inputs.some((i) => i.had && !saved.has(process.platform === 'win32' ? i.target.toLowerCase() : i.target))) return { ok: false, error: 'sem-lugar' }
        // o jogo abriu ou a loja mexeu no save desde a cópia: o que lá está já não é o que se guardou
        if ((await this.deps.isOpen(gameId)) !== false || stamp(await scan(places)) !== stamp(current)) return { ok: false, error: 'aberto' }

        try {
          await applySwap(this.swaps, gameId, inputs, this.deps.step)
        } catch (e) {
          // a troca já estava feita e só faltou limpar: o save é o da cópia, e dá para anular
          const done = await swapped(this.swaps, gameId)
          this.deps.log(done ? 'Save reposto; ficaram restos por limpar' : 'Repor o save falhou; volta o que estava', e)
          if (!done) {
            await recover(this.swaps, gameId)
            return { ok: false, error: 'falhou' }
          }
          await recover(this.swaps, gameId).catch((x) => this.deps.log('Os restos da troca ficam para a próxima', x))
        }
        for (const i of inputs) if (i.hash && (await hashFile(i.target).catch(() => '')) !== i.hash) this.deps.log(`Save: ${i.target} mudou logo a seguir à reposição`)
        return { ok: true, same: false, undo: before.id }
      } catch (e) {
        this.deps.log('Repor o save falhou', e)
        return { ok: false, error: e instanceof TooBig ? 'grande' : 'falhou' }
      } finally {
        this.swapping.delete(gameId)
      }
    })
  }

  /** Antes de abrir o jogo: false se o save está a ser trocado, ou se uma troca interrompida ainda não se conseguiu desfazer. */
  async readyToPlay(gameId: number): Promise<boolean> {
    if (this.swapping.has(gameId)) return false
    if (!existsSync(join(this.swaps, `troca-${gameId}.json`))) return true
    return this.serial(async () => {
      try {
        this.deps.log(`Save do jogo ${gameId}: troca interrompida, ${await recover(this.swaps, gameId)}`)
        return true
      } catch (e) {
        this.deps.log('A troca interrompida ainda não se conseguiu desfazer', e)
        return false
      }
    })
  }

  /** Ao arrancar: põe como estavam os saves de trocas que ficaram a meio. */
  async recoverAll(): Promise<void> {
    for (const id of await pending(this.swaps)) await this.readyToPlay(id)
  }

  /** O jogador diz onde o jogo guarda; null volta à lista. */
  async chooseFolder(gameId: number, dir: string | null): Promise<ChooseSaveFolderResult> {
    this.game(gameId)
    if (dir === null) {
      repo.setSyncState(this.deps.db, SAVE_DIR_KEY + gameId, '')
      return { ok: true }
    }
    if (isForbidden(dir)) return { ok: false, error: 'proibida' }
    const m = this.deps.machine
    // a pasta do utilizador, os Documentos ou um disco inteiro têm muito mais do que o save
    const wide = [m.home, m.documents, m.appData, m.localAppData, join(m.home, 'Saved Games'), join(m.home, 'Desktop'), join(m.home, 'Downloads'), m.programData, m.winDir, this.root, this.deps.dataDir]
    if (wide.some((w) => w && holds(dir, w)) || holds(this.root, dir) || holds(this.deps.dataDir, dir) || (m.winDir && holds(m.winDir, dir))) return { ok: false, error: 'larga' }
    try {
      await scan([chosenPlace(dir)])
    } catch (e) {
      return { ok: false, error: e instanceof TooBig ? 'larga' : 'ilegivel' }
    }
    repo.setSyncState(this.deps.db, SAVE_DIR_KEY + gameId, dir)
    return { ok: true }
  }

  private serial<T>(work: () => Promise<T>): Promise<T> {
    const run = this.queue.then(work, work)
    this.queue = run.catch(() => undefined)
    return run
  }
}
