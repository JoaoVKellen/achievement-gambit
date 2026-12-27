import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Db } from '../../src/main/db/database'
import { openDatabase } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { AUTO_SCAN_MS, SessionWatcher, parseCimJson, processOwner, psListProcesses, usableDirs } from '../../src/main/launch/sessions'
import { ExeIndex, listExes, MAX_DEPTH, type ExeDirent } from '../../src/main/launch/exeIndex'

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

/** o tempo passa com o vigia a ler os processos (de 5 em 5 min chega: a pausa só conta acima de 10 min) */
const play = async (ms: number): Promise<void> => {
  for (let left = ms; left > 0; left -= 300_000) {
    nowMs += Math.min(300_000, left)
    await w.tick()
  }
}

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

  it('runningPids: os processos do jogo aberto, sem os relatórios de erro', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [
      { pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' },
      { pid: 2, name: 'crashreportclient.exe', path: 'C:\\Games\\DS\\crashreportclient.exe' },
      { pid: 3, name: 'discord.exe', path: 'C:\\Discord\\discord.exe' }
    ]
    await w.tick()
    expect(w.runningPids()).toEqual([1])
    procs = []
    await w.tick()
    expect(w.runningPids()).toEqual([])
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
    await play(3_600_000)
    procs = []
    await w.tick()
    await w.tick()
    expect(rows()[0].ended_at! - rows()[0].started_at).toBe(3600)
    expect(repo.totalSeconds(db, gameId)).toBe(3600)
    expect(closed).toEqual([gameId])
  })

  it('o relatório de erro que fica na pasta depois de o jogo sair não mantém a sessão aberta', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [
      { pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' },
      { pid: 2, name: 'UnityCrashHandler64.exe', path: 'C:\\Games\\DS\\UnityCrashHandler64.exe' }
    ]
    await w.tick()
    expect(rows()).toHaveLength(1)
    nowMs += 60_000
    procs = [{ pid: 2, name: 'UnityCrashHandler64.exe', path: 'C:\\Games\\DS\\UnityCrashHandler64.exe' }]
    await w.tick()
    expect(rows()[0].ended_at).not.toBeNull()
    expect(closed).toEqual([gameId])
  })

  it('regista que o jogo continua aberto: se a app for abaixo, o tempo jogado não se perde', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    await play(1_800_000)
    // a app morre aqui: a sessão fica aberta; no arranque seguinte fecha-se até à última vez visto
    expect(rows()[0].ended_at).toBeNull()
    repo.closeOrphanSessions(db)
    expect(repo.totalSeconds(db, gameId)).toBe(1800)
  })

  it('PC suspenso com o jogo aberto: o tempo da pausa não conta', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    nowMs += 600_000 // 10 min a jogar, de 5 em 5 s
    await w.tick()
    nowMs += 8 * 3_600_000 // a noite com o portátil fechado
    await w.tick()
    nowMs += 300_000 // mais 5 min depois de acordar
    await w.tick()
    procs = []
    await w.tick()
    expect(repo.totalSeconds(db, gameId)).toBe(600 + 300)
    expect(rows()).toHaveLength(2)
    expect(closed).toEqual([gameId])
  })

  it('uma pausa curta avisada pelo sistema também não conta, mesmo que se perca o aviso de acordar', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    await play(60_000)
    w.suspended()
    nowMs += 4_000
    await w.tick() // ainda não adormeceu: não se lê
    nowMs += 296_000
    w.resumed()
    await w.tick()
    await play(60_000)
    w.suspended()
    nowMs += 240_000 // sem aviso de acordar
    await w.tick()
    await play(30_000)
    procs = []
    await w.tick()
    expect(repo.totalSeconds(db, gameId)).toBe(60 + 60 + 30)
  })
  it('em Linux, o relatório de erros do jogo não o mantém aberto', async () => {
    w.watch(gameId, '/home/deck/Games/DS')
    procs = [{ pid: 1, name: 'ds', path: '/home/deck/Games/DS/ds' }, { pid: 2, name: 'crashpad_handler', path: '/home/deck/Games/DS/crashpad_handler' }]
    await w.tick()
    procs = procs.slice(1)
    nowMs += 5_000
    await w.tick()
    expect(closed).toEqual([gameId])
  })
  it('PC suspenso e o jogo já fechado ao acordar: a sessão acaba antes da pausa', async () => {
    w.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await w.tick()
    nowMs += 60_000
    await w.tick()
    nowMs += 3_600_000
    procs = []
    await w.tick()
    expect(repo.totalSeconds(db, gameId)).toBe(60)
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

describe('jogos abertos fora do Gambit', () => {
  let dirs: { gameId: number; dir: string }[]
  let started: number[]
  let list: ReturnType<typeof vi.fn>
  let auto: SessionWatcher
  let rune: number

  beforeEach(() => {
    rune = mkGame('RuneScape: Dragonwilds')
    dirs = [
      { gameId, dir: 'C:\\Games\\DS' },
      { gameId: rune, dir: 'D:\\SteamLibrary\\steamapps\\common\\RuneScape Dragonwilds' }
    ]
    started = []
    list = vi.fn(async () => procs)
    auto = new SessionWatcher({
      listProcesses: list as unknown as () => Promise<Proc[]>, now: () => nowMs, db,
      onGameClosed: (id) => closed.push(id), installedDirs: () => dirs, onSessionStarted: (id) => started.push(id)
    })
  })

  it('abre sessão para um jogo aberto pela Steam e fecha-a quando o jogo sai', async () => {
    procs = [{ pid: 7, name: 'RSDragonwilds.exe', path: 'D:\\SteamLibrary\\steamapps\\common\\RuneScape Dragonwilds\\RSDragonwilds\\Binaries\\Win64\\RSDragonwilds.exe' }]
    await auto.tick()
    expect(auto.runningGames()).toEqual([rune])
    expect(started).toEqual([rune])
    expect(rows()).toEqual([{ game_id: rune, started_at: 1000, ended_at: null }])
    nowMs += 60_000
    procs = []
    await auto.tick()
    expect(auto.runningGames()).toEqual([])
    expect(rows()[0].ended_at).toBe(1060)
    expect(closed).toEqual([rune])
  })

  it('sem jogos vigiados só lê os processos de 30 em 30 s, a não ser que se peça já', async () => {
    await auto.tick()
    expect(list).toHaveBeenCalledTimes(1)
    nowMs += 5_000
    await auto.tick()
    expect(list).toHaveBeenCalledTimes(1)
    await auto.tick({ scan: true })
    expect(list).toHaveBeenCalledTimes(2)
    nowMs += AUTO_SCAN_MS
    await auto.tick()
    expect(list).toHaveBeenCalledTimes(3)
  })

  it('um jogo lançado pelo Gambit não fica com duas sessões', async () => {
    auto.watch(gameId, 'C:\\Games\\DS')
    procs = [{ pid: 1, name: 'ds.exe', path: 'C:\\Games\\DS\\ds.exe' }]
    await auto.tick()
    await auto.tick()
    expect(rows()).toHaveLength(1)
    expect(started).toEqual([gameId])
  })

  it('relatórios de erro, launchers e o Wallpaper Engine não contam como jogo aberto', async () => {
    procs = [
      { pid: 2, name: 'CrashReportClient.exe', path: 'C:\\Games\\DS\\Engine\\CrashReportClient.exe' },
      { pid: 3, name: 'wallpaper32.exe', path: 'D:\\SteamLibrary\\steamapps\\common\\RuneScape Dragonwilds\\wallpaper32.exe' }
    ]
    await auto.tick({ scan: true })
    expect(auto.runningGames()).toEqual([])
    expect(rows()).toHaveLength(0)
  })

  it('pastas rasas ou que contêm outro jogo não servem', () => {
    expect(usableDirs([
      { gameId: 1, dir: 'C:\\Jogos' },
      { gameId: 2, dir: 'C:\\Jogos\\Hades' },
      { gameId: 3, dir: 'C:\\Program Files\\Rockstar Games' },
      { gameId: 4, dir: 'C:\\Program Files\\Rockstar Games\\GTA V\\' },
      { gameId: 5, dir: 'c:\\jogos\\hades' },
      { gameId: 6, dir: '' }
    ])).toEqual([
      { gameId: 2, dir: 'c:\\jogos\\hades' },
      { gameId: 4, dir: 'c:\\program files\\rockstar games\\gta v' }
    ])
  })
})

describe('jogos sem caminho legível (anti-batota) ou por outro caminho', () => {
  const DRAGON = 'd:\\steamlibrary\\steamapps\\common\\runescape dragonwilds'
  const exes: Record<string, string[]> = {
    'c:\\games\\ds': ['ds.exe', 'launcher.exe', 'engine\\crashreportclient.exe'],
    [DRAGON]: ['rsdragonwilds.exe', 'start_protected_game.exe', 'rsdragonwilds\\binaries\\win64\\rsdragonwilds-win64-shipping.exe']
  }
  let rune: number
  let started: number[]
  let auto: SessionWatcher
  beforeEach(() => {
    rune = mkGame('RuneScape: Dragonwilds')
    started = []
    auto = new SessionWatcher({
      listProcesses: async () => procs, now: () => nowMs, db, onGameClosed: (id) => closed.push(id),
      installedDirs: () => [{ gameId, dir: 'C:\\Games\\DS' }, { gameId: rune, dir: DRAGON }],
      onSessionStarted: (id) => started.push(id), exesOf: (d) => exes[d] ?? null
    })
  })

  it('o Windows não dá o caminho: reconhece pelo nome do executável da pasta, e fecha quando sai', async () => {
    procs = [{ pid: 9, name: 'RSDragonwilds-Win64-Shipping.exe' }]
    await auto.tick({ scan: true })
    expect(auto.runningGames()).toEqual([rune])
    expect(started).toEqual([rune])
    nowMs += 120_000
    procs = []
    await auto.tick()
    expect(auto.runningGames()).toEqual([])
    expect(closed).toEqual([rune])
  })

  it('o jogo corre por outro caminho para a mesma pasta (junção): reconhece pelo fim do caminho', async () => {
    procs = [{ pid: 9, name: 'RSDragonwilds-Win64-Shipping.exe', path: 'E:\\Jogos\\Dragon\\RSDragonwilds\\Binaries\\Win64\\RSDragonwilds-Win64-Shipping.exe' }]
    await auto.tick({ scan: true })
    expect(auto.runningGames()).toEqual([rune])
  })

  it('nomes comuns, relatórios de erro e executáveis de outros programas não contam', async () => {
    procs = [
      { pid: 1, name: 'launcher.exe' },
      { pid: 2, name: 'CrashReportClient.exe' },
      // mesmo nome de um executável do jogo, mas noutra pasta e sem o resto do caminho
      { pid: 3, name: 'RSDragonwilds.exe', path: 'C:\\Outro\\RSDragonwilds.exe' },
      { pid: 4, name: 'notepad.exe', path: 'C:\\Windows\\notepad.exe' }
    ]
    await auto.tick({ scan: true })
    expect(auto.runningGames()).toEqual([])
  })

  it('o mesmo executável em dois jogos não decide nada', () => {
    const owner = processOwner(
      [{ gameId: 1, dir: 'c:\\a\\b\\x' }, { gameId: 2, dir: 'c:\\a\\b\\y' }],
      () => ['start_protected_game.exe', 'x.exe']
    )
    expect(owner({ pid: 1, name: 'start_protected_game.exe' })).toBeNull()
    expect(owner({ pid: 1, name: 'x.exe', path: 'c:\\a\\b\\y\\x.exe' })).toBe(2)
  })

  it('listExes: só .exe, até 4 níveis, sem pastas de instaladores', async () => {
    const tree: Record<string, ExeDirent[]> = {}
    const dir = (name: string): ExeDirent => ({ name, isDirectory: () => true, isFile: () => false })
    const file = (name: string): ExeDirent => ({ name, isDirectory: () => false, isFile: () => true })
    tree['R'] = [file('Game.EXE'), file('readme.txt'), dir('_CommonRedist'), dir('Bin')]
    tree['R\\_CommonRedist'] = [file('vc_redist.x64.exe')]
    tree['R\\Bin'] = [dir('Win64')]
    tree['R\\Bin\\Win64'] = [file('Jogo-Shipping.exe'), dir('a')]
    tree['R\\Bin\\Win64\\a'] = [dir('b')]
    tree['R\\Bin\\Win64\\a\\b'] = [file('nivel4.exe'), dir('c')]
    tree['R\\Bin\\Win64\\a\\b\\c'] = [file('fundo.exe')]
    const fs = { readdir: async (d: string) => { const t = Object.keys(tree).find((k) => k.toLowerCase() === d.toLowerCase()); if (!t) throw new Error('ENOENT'); return tree[t] } }
    expect(MAX_DEPTH).toBe(4)
    const all = ['game.exe', 'bin\\win64\\jogo-shipping.exe', 'bin\\win64\\a\\b\\nivel4.exe']
    expect(await listExes('R', fs)).toEqual(all)
    // a cache lê em segundo plano e responde null até lá
    let now = 0
    const idx = new ExeIndex({ now: () => now, fs })
    expect(idx.get('R')).toBeNull()
    await idx.idle()
    expect(idx.get('R')).toEqual(all)
    // passada a validade continua a responder com a lista velha enquanto lê de novo
    now += 7 * 3600 * 1000
    expect(idx.get('R')).toEqual(all)
    await idx.idle()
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
    expect(await psListProcesses(ok, null)).toEqual([{ pid: 2, name: 'b', path: undefined }])
    expect(ok.mock.calls[0][0]).toBe('powershell.exe')
    await expect(psListProcesses(async () => { throw new Error('x') }, null)).rejects.toThrow('x')
  })
})
