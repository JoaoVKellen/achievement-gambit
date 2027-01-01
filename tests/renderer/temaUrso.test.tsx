// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { applyTheme, bootLook, styleOf } from '../../src/shared/appStyle'
import type { ThemeFiles } from '../../src/shared/api'
import { App } from '../../src/renderer/src/App'
import { BOOT_MS, Boot } from '../../src/renderer/src/arranque/Boot'
import { ToastView, readToastStyling } from '../../src/renderer/src/Toast'
import { esquecerArte } from '../../src/renderer/src/urso/arte'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { card, installFakeApi, profile, settings } from './fakeApi'

// arte de brincar: a verdadeira só existe cifrada
const b = new Uint8Array([1])
const ART: ThemeFiles = { rio: b, pesca: b, puxa: b, peixe: b, ri: b }
const look = (...opts: string[]): typeof DEFAULT_APPEARANCE => { const a = applyTheme(DEFAULT_APPEARANCE, 'urso'); return { ...a, custom: { ...styleOf(a), opts } } }
const games = [
  card({ id: 1, name: 'Hades', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300, achievementsTotal: 40, achievementsUnlocked: 31 }),
  card({ id: 2, name: 'Celeste', lastPlayedAt: 200, achievementsTotal: 10, achievementsUnlocked: 10 })
]
const open = (owned: boolean, appearance = look('icones', 'madeira', 'tarde', 'sim')): ReturnType<typeof installFakeApi> => {
  const api = installFakeApi({
    getSettings: async () => ({ ...settings, appearance }), getLibrary: async () => games,
    getHome: async () => ({ recentGames: games, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
    listOwnThemes: vi.fn(async () => (owned ? (['urso'] as const).slice() : [])), getOwnTheme: vi.fn(async () => (owned ? ART : null))
  })
  render(<App />)
  return api
}
const root = (): HTMLElement => document.querySelector<HTMLElement>('.ag-root')!

beforeEach(() => {
  localStorage.clear()
  // abaixo de 1100 px não há lugar para o urso
  window.innerWidth = 1360
  esquecerArte()
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue(undefined)
})
afterEach(cleanup)

describe('tema do urso', () => {
  it('com a arte, o Início é o do rio e o urso conta o que falta no jogo escolhido', async () => {
    open(true)
    expect(await screen.findByText('Faltam 9 peixes em Hades.')).toBeTruthy()
    expect(root().dataset.skin).toBe('urso')
    expect(document.querySelector('.ur-rio video')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Celeste' }))
    expect(await screen.findByText('Celeste está completo. Balde cheio!')).toBeTruthy()
  })

  it('sem a arte fica o Ourox, sem rasto do tema, e o escolhido não se perde', async () => {
    const api = open(false)
    await waitFor(() => expect(api.getOwnTheme).toHaveBeenCalledWith('urso'))
    await screen.findByRole('button', { name: /^Biblioteca/ })
    await waitFor(() => expect(root().dataset.skin).not.toBe('urso'))
    expect(document.querySelector('.ur-rio')).toBeNull()
    expect(api.setAppearance).not.toHaveBeenCalled()
  })

  it.each(['icones', 'pequenas', 'placas'])('menu %s: todos os ecrãs se abrem pelo nome, na cor escolhida', async (menu) => {
    open(true, look(menu, 'neon', 'noite', 'sim'))
    await waitFor(() => expect(document.querySelector('.ur-menu')).toBeTruthy())
    const b = screen.getByRole('button', { name: 'Biblioteca' })
    expect(b.closest<HTMLElement>('.ur-menu')!.dataset.cor).toBe('neon')
    fireEvent.click(b)
    await waitFor(() => expect(document.querySelector('.ur-prateleiras')).toBeTruthy())
    expect(screen.getByRole('button', { name: 'Biblioteca' }).getAttribute('aria-current')).toBe('page')
  })

  it('o urso pode ficar calado', async () => {
    open(true, look('icones', 'madeira', 'tarde', 'nao'))
    await screen.findByText(/^Boa tarde/)
    expect(document.querySelector('.ur-fala')).toBeNull()
  })

  it.each([true, false])('na Aparência só aparece a quem o tem (%s)', async (owned) => {
    open(owned, DEFAULT_APPEARANCE)
    fireEvent.click(await screen.findByRole('button', { name: /^Definições/ }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    await screen.findAllByText('Néon')
    if (owned) expect((await screen.findAllByText('Dia de pesca')).length).toBeGreaterThan(0)
    else expect(screen.queryByText('Dia de pesca')).toBeNull()
  })

  it('o arranque mostra o rio em vídeo e sai em 3 segundos', async () => {
    installFakeApi({ getOwnTheme: async () => ART })
    vi.useFakeTimers()
    try {
      const done = vi.fn()
      render(<Boot look={bootLook(look('icones', 'madeira', 'tarde', 'sim'))} name="Jogador" onDone={done} />)
      await act(async () => { await vi.advanceTimersByTimeAsync(10) })
      expect(document.querySelector('.bt .ur-rio video')).toBeTruthy()
      expect(screen.getAllByRole('img', { name: 'Ourox' })).toHaveLength(1)
      await act(async () => { await vi.advanceTimersByTimeAsync(BOOT_MS) })
      expect(done).toHaveBeenCalledTimes(1)
    } finally { vi.useRealTimers() }
  })

  it('o aviso diz o peixe, a conquista e o jogo; o alerta de preço fica no cartão de sempre', async () => {
    installFakeApi({ getOwnTheme: async () => ART })
    const styling = readToastStyling('?estilo=urso')
    const { rerender } = render(<ToastView look={styling} toast={{ kind: 'unlock', name: 'Fuga', gameName: 'Hades', rarityPct: 0.7, rarityTier: 'lendaria', xp: 200, iconUrl: null } as never} />)
    expect(screen.getByText('Peixe lendário!')).toBeTruthy()
    expect(screen.getByText('Fuga')).toBeTruthy()
    expect(screen.getByText(/Hades, 0,7/)).toBeTruthy()
    rerender(<ToastView look={styling} toast={{ kind: 'summary', count: 3, xp: 75 } as never} />)
    expect(screen.getByText('Mais 3 conquistas')).toBeTruthy()
  })
})
