import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Db } from '../../src/main/db/database'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { SessionWatcher, parseCimJson, psListProcesses } from '../../src/main/launch/sessions'

type Proc = { pid: number; path?: string; name: string }

let db: Db
let nowMs: number
let procs: Proc[]
let fail: boolean
let closed: number[]
let w: SessionWatcher
let gameId: number

const mkGame = (name: string): number =>
  repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })

beforeEach(() => {
  db = openDatabase(':memory:')
  nowMs = 1_000_000
  procs = []
  fail = false
  closed = []
  w = new SessionWatcher({
    listProcesses: async () => {
      if (fail) throw new Error('boom')
      return procs
    },
    now: () => nowMs,
    db,
    onGameClosed: (id) => closed.push(id)
  })
  gameId = mkGame('Dark Souls')
})

const rows = () =>
  db.prepare('SELECT game_id, started_at, ended_at FROM sessions ORDER BY id').all() as {
    game_id: number
    started_at: number
    ended_at: number | null
  }[]

describe('SessionWatcher', () => {
  it('hasActive: falso sem vigias, verdadeiro com vigia pendente ou aberto, falso depois de fechar', async () => {
    expect(w.hasActive()).toBe(false)
    w.watch(gameId, 'C:\\Games\\DS')
    expect(w.hasActive()).toBe(true)
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    expect(w.hasActive()).toBe(true)
    procs = []
    await w.tick()
    expect(w.hasActive()).toBe(false)
  })

  it('status e runningGames: à espera → a correr → sem vigia', async () => {
    expect(w.status(gameId)).toBeNull()
    w.watch(gameId, 'C:\\Games\\DS')
    expect(w.status(gameId)).toBe('waiting')
    expect(w.runningGames()).toEqual([])
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    expect(w.status(gameId)).toBe('running')
    expect(w.runningGames()).toEqual([gameId])
    procs = []
    await w.tick()
    expect(w.status(gameId)).toBeNull()
  })

  it('hasActive volta a falso quando o arranque expira', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    nowMs += 121_000
    await w.tick()
    expect(w.hasActive()).toBe(false)
  })

  it('abre sessão quando o processo aparece e fecha com a duração certa (1 só onGameClosed)', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\bin\\ds.exe' }]
    await w.tick()
    expect(rows()).toHaveLength(1)
    expect(rows()[0].ended_at).toBeNull()
    nowMs += 3_600_000
    await w.tick()
    procs = []
    await w.tick()
    await w.tick()
    expect(rows()[0].ended_at! - rows()[0].started_at).toBe(3600)
    expect(repo.totalSeconds(db, gameId)).toBe(3600)
    expect(closed).toEqual([gameId])
  })

  it('não arranca em 120 s: deixa de vigiar, sem sessão nem onGameClosed', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    nowMs += 121_000
    await w.tick()
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    expect(rows()).toHaveLength(0)
    expect(closed).toEqual([])
  })

  it('ainda vigia antes dos 120 s', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    nowMs += 100_000
    await w.tick()
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    expect(rows()).toHaveLength(1)
  })

  it('compara sem maiúsculas, com barras normalizadas e separador final', async () => {
    w.watch(gameId, 'c:\\games\\ds\\')
    procs = [{ pid: 1, name: 'x', path: 'C:/GAMES/DS/x.exe' }]
    await w.tick()
    expect(rows()).toHaveLength(1)
  })

  it('pasta com prefixo parecido não conta; processos sem path são ignorados', async () => {
    w.watch(gameId, 'C:\\Games\\Foo')
    procs = [
      { pid: 1, name: 'a', path: 'C:\\Games\\FooBar\\x.exe' },
      { pid: 2, name: 'b' }
    ]
    await w.tick()
    expect(rows()).toHaveLength(0)
  })

  it('vários processos do mesmo jogo contam como uma sessão', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [
      { pid: 1, name: 'a', path: 'C:\\Games\\DS\\a.exe' },
      { pid: 2, name: 'b', path: 'C:\\Games\\DS\\b.exe' }
    ]
    await w.tick()
    procs = [procs[1]]
    await w.tick()
    expect(rows()).toHaveLength(1)
    expect(rows()[0].ended_at).toBeNull()
    expect(closed).toEqual([])
    procs = []
    await w.tick()
    expect(closed).toEqual([gameId])
  })

  it('vigia vários jogos ao mesmo tempo, cada um com o seu estado', async () => {
    const g2 = mkGame('Outro')
    w.watch(gameId, 'C:\\Games\\DS')
    w.watch(g2, 'D:\\Outro')
    procs = [
      { pid: 1, name: 'a', path: 'C:\\Games\\DS\\a.exe' },
      { pid: 2, name: 'b', path: 'D:\\Outro\\b.exe' }
    ]
    await w.tick()
    procs = [procs[1]]
    await w.tick()
    expect(closed).toEqual([gameId])
    expect(rows().find((r) => r.game_id === g2)!.ended_at).toBeNull()
  })

  it('tick nunca lança: se listProcesses falha, mantém o estado e tenta no tick seguinte', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'a', path: 'C:\\Games\\DS\\a.exe' }]
    await w.tick()
    fail = true
    await expect(w.tick()).resolves.toBeUndefined()
    expect(rows()[0].ended_at).toBeNull()
    expect(closed).toEqual([])
    fail = false
    procs = []
    await w.tick()
    expect(closed).toEqual([gameId])
  })

  it('depois de fechar, deixa de vigiar o jogo', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'a', path: 'C:\\Games\\DS\\a.exe' }]
    await w.tick()
    procs = []
    await w.tick()
    procs = [{ pid: 1, name: 'a', path: 'C:\\Games\\DS\\a.exe' }]
    await w.tick()
    expect(rows()).toHaveLength(1)
  })
})

describe('watch repetido', () => {
  it('mantém o estado se o jogo já está vigiado (sem sessão órfã)', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    w.watch(gameId, 'C:\\Games\\DS')
    procs = []
    await w.tick()
    expect(rows()).toHaveLength(1)
    expect(rows()[0].ended_at).not.toBeNull()
    expect(closed).toEqual([gameId])
  })
})

describe('tick sem jogos vigiados', () => {
  it('não chama listProcesses', async () => {
    const list = vi.fn(async () => [] as Proc[])
    const w2 = new SessionWatcher({ listProcesses: list, now: () => 0, db, onGameClosed: () => {} })
    await w2.tick()
    expect(list).not.toHaveBeenCalled()
  })
})

describe('parseCimJson', () => {
  it('array, com caminho acentuado e ExecutablePath null', () => {
    const txt = JSON.stringify([
      { ProcessId: 4, Name: 'System', ExecutablePath: null },
      { ProcessId: 9, Name: 'jogo.exe', ExecutablePath: 'C:\\Jogos\\Ação\\jogo.exe' }
    ])
    expect(parseCimJson(txt)).toEqual([
      { pid: 4, name: 'System', path: undefined },
      { pid: 9, name: 'jogo.exe', path: 'C:\\Jogos\\Ação\\jogo.exe' }
    ])
  })
  it('objeto único e saída vazia', () => {
    expect(parseCimJson(String.raw`{"ProcessId":1,"Name":"a","ExecutablePath":"C:\\a.exe"}`)).toEqual([
      { pid: 1, name: 'a', path: 'C:\\a.exe' }
    ])
    expect(parseCimJson('  \n')).toEqual([])
  })
  it('psListProcesses usa powershell e rejeita se o exec falha', async () => {
    const ok = vi.fn(async (_f: string, _a: string[]) => '[{"ProcessId":2,"Name":"b","ExecutablePath":null}]')
    expect(await psListProcesses(ok)).toEqual([{ pid: 2, name: 'b', path: undefined }])
    expect(ok.mock.calls[0][0]).toBe('powershell.exe')
    await expect(psListProcesses(async () => { throw new Error('x') })).rejects.toThrow('x')
  })
})
