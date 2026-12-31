import { describe, expect, it } from 'vitest'
import type { ActivityView, GameCard } from '../../src/shared/api'
import { gameFromArgs, playArg, recentGames, shortcutNames, startMenuGames, taskbarProgress } from '../../src/main/windows/games'

const g = (id: number, name: string, lastPlayedAt: number | null, installed = true): GameCard => ({ id, name, lastPlayedAt, installed }) as GameCard
const a = (p: Partial<ActivityView>): ActivityView => ({ kind: 'install', phase: 'a-instalar', percent: null, ...p }) as ActivityView

describe('jogos no Windows', () => {
  it('o argumento de um atalho dá o jogo, e o resto é ignorado', () => {
    expect(gameFromArgs(['C:\\Ourox.exe', playArg(12)])).toBe(12)
    for (const bad of ['--jogar=', '--jogar=0', '--jogar=-3', '--jogar=1.5', '--jogar=12 --x', '--jogar=99999999999999999999', 'jogar=4', '--com-o-windows']) expect(gameFromArgs([bad])).toBeNull()
  })
  it('os recentes são os seis últimos abertos que ainda estão instalados', () => {
    const list = [g(1, 'A', 10), g(2, 'B', null), g(3, 'C', 90, false), ...[4, 5, 6, 7, 8, 9].map((i) => g(i, `J${i}`, i * 10))]
    expect(recentGames(list).map((x) => x.id)).toEqual([9, 8, 7, 6, 5, 4])
  })
  it('o ícone enche com a percentagem da Steam e só mexe nas outras lojas', () => {
    expect(taskbarProgress([])).toBeNull()
    expect(taskbarProgress([a({ kind: 'play', phase: 'a-iniciar' })])).toBeNull()
    expect(taskbarProgress([a({ phase: 'instalado', percent: 100 })])).toBeNull()
    // a Steam ainda está à espera de um sim
    expect(taskbarProgress([a({ phase: 'a-abrir' })])).toBeNull()
    expect(taskbarProgress([a({ percent: 40 })])).toBe(0.4)
    expect(taskbarProgress([a({ percent: 40 }), a({ percent: 80 })])).toBeCloseTo(0.6)
    expect(taskbarProgress([a({})])).toBe('sem-fim')
    expect(taskbarProgress([a({}), a({ percent: 40 })])).toBe(0.4)
  })
  it('os nomes servem para ficheiros do Windows e não se repetem', () => {
    const names = shortcutNames([g(1, 'Half-Life 2: Episode One', 0), g(2, 'What?', 0), g(3, 'what', 0), g(4, 'CON', 0), g(5, '???', 0), g(6, 'Fim. ', 0), g(7, 'x'.repeat(300), 0)])
    expect(names.get(1)).toBe('Half-Life 2 Episode One')
    expect(names.get(2)).toBe('What')
    expect(names.get(3)).toBe('what (3)')
    expect(names.get(4)).toBe('CON (4)')
    expect(names.get(5)).toBe('Jogo 5')
    expect(names.get(6)).toBe('Fim')
    expect(names.get(7)!.length).toBeLessThanOrEqual(100)
  })
  it('no menu Iniciar só ficam jogos instalados, conforme a escolha', () => {
    const list = [g(1, 'A', 1), g(2, 'B', 1), g(3, 'C', 1, false)]
    expect(startMenuGames(list, 'nenhum', [1])).toEqual([])
    expect(startMenuGames(list, 'escolhidos', [1, 3]).map((x) => x.id)).toEqual([1])
    expect(startMenuGames(list, 'todos', []).map((x) => x.id)).toEqual([1, 2])
  })
})
