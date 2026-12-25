import { describe, expect, it } from 'vitest'
import { createGameFront, loadForegroundPid } from '../../src/main/overlay/foreground'

describe('o jogo está à frente?', () => {
  const setup = (): { s: { pid: number | null; games: number[]; app: boolean }; check(): boolean } => {
    const s = { pid: 10 as number | null, games: [10], app: false }
    const front = createGameFront({ foregroundPid: () => s.pid, gamePids: () => s.games, ownPid: 99, appFocused: () => s.app })
    return { s, check: front }
  }

  it('segue o jogo: à frente, atrás do Discord, outra vez à frente', () => {
    const { s, check } = setup()
    expect(check()).toBe(true)
    s.pid = 20
    expect(check()).toBe(false)
    s.pid = 10
    expect(check()).toBe(true)
  })

  it('enquanto o jogo nunca foi visto à frente, não esconde nada (a janela pode ser de um processo que não se reconhece)', () => {
    const { s, check } = setup()
    s.pid = 20
    expect(check()).toBe(true)
  })

  it('sem resposta do Windows fica como estava', () => {
    const { s, check } = setup()
    check()
    s.pid = 20
    check()
    s.pid = null
    expect(check()).toBe(false)
  })

  it('a janela principal do Ourox à frente esconde; o overlay e o chat dele não mudam nada', () => {
    const { s, check } = setup()
    check()
    s.pid = 99
    expect(check()).toBe(true)
    s.app = true
    expect(check()).toBe(false)
  })

  it('o jogo seguinte começa do zero', () => {
    const { s, check } = setup()
    check()
    s.pid = 20
    expect(check()).toBe(false)
    s.games = []
    expect(check()).toBe(true)
    s.games = [30]
    expect(check()).toBe(true)
  })
})

// só corre no Windows (o teste do GitHub é lá): as declarações das funções têm de estar certas
describe.runIf(process.platform === 'win32')('janela da frente no Windows', () => {
  it('lê o processo da janela da frente sem falhar', async () => {
    const read = await loadForegroundPid()
    expect(read).not.toBeNull()
    const pid = read!()
    expect(pid === null || pid > 0).toBe(true)
  })
})
