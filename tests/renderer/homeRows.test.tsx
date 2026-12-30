// @vitest-environment jsdom
import { render, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { fullRows } from '../../src/renderer/src/components/fullRows'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { Home } from '../../src/renderer/src/screens/Home'
import type { HomeView } from '../../src/shared/api'
import { card, installFakeApi, profile } from './fakeApi'

const home = (n: number, elsewhere: HomeView['elsewhere'] = null): HomeView => ({
  recentGames: Array.from({ length: n }, (_, i) => card({ id: i + 1, name: `Jogo ${i + 1}`, lastPlayedAt: 9000 - i })),
  recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere, profile
})
const show = async (h: HomeView): Promise<HTMLElement> => {
  installFakeApi({ getHome: vi.fn(async () => h) })
  const { container } = render(<Home onOpenGame={vi.fn()} onNavigate={vi.fn()} />, { wrapper: LaunchProvider })
  return waitFor(() => {
    const piece = container.querySelector<HTMLElement>('[data-piece=continuar]')
    if (!piece) throw new Error('o Início ainda não abriu')
    return piece
  })
}

describe('Início: Continuar a jogar', () => {
  it('só filas cheias, até duas', () => {
    expect(fullRows(8, 4)).toBe(8)
    expect(fullRows(7, 4)).toBe(4)
    expect(fullRows(8, 3)).toBe(6)
    expect(fullRows(8, 5)).toBe(5)
    // em colunas estreitas não cresce mais do que era
    expect(fullRows(8, 2)).toBe(6)
    expect(fullRows(8, 1)).toBe(6)
    // menos do que uma fila: mostra os que há; sem medida também
    expect(fullRows(3, 4)).toBe(3)
    expect(fullRows(8, 0)).toBe(8)
  })

  it('conta o lugar do primeiro cartão quando o tema o faz maior', () => {
    expect(fullRows(8, 4, { cols: 2, rows: 2 })).toBe(5)
    expect(fullRows(8, 5, { cols: 2, rows: 2 })).toBe(7)
    expect(fullRows(2, 4, { cols: 2, rows: 2 })).toBe(2)
  })

  it('não repete o jogo que está em destaque', async () => {
    const piece = await show(home(4))
    expect(within(piece).queryByRole('button', { name: 'Abrir Jogo 1' })).toBeNull()
    expect(within(piece).getByRole('button', { name: 'Abrir Jogo 2' })).toBeTruthy()
    expect(within(piece).getByRole('button', { name: 'Abrir Jogo 4' })).toBeTruthy()
  })

  it('com um só jogo jogado, já em destaque, a secção não aparece', async () => {
    const piece = await show(home(1))
    expect(piece.textContent).toBe('')
  })
})
