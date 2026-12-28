// @vitest-environment jsdom
import { createRef, type MutableRefObject } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { HomeView } from '../../src/shared/api'
import { App } from '../../src/renderer/src/App'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import { heroSlides } from '../../src/renderer/src/components/Hero'
import { withElsewhere } from '../../src/renderer/src/elsewhere'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { card, installFakeApi, profile } from './fakeApi'

const NOW = Math.floor(Date.now() / 1000)
const games = [1, 2, 3, 4, 5, 6, 7].map((id) => card({ id, name: `Jogo ${id}`, platforms: ['steam'], preferredPlatform: 'steam', installed: id % 2 === 1, installedPlatforms: id % 2 === 1 ? ['steam'] : [], lastPlayedAt: NOW - id * 3600 }))
const home = (elsewhere: HomeView['elsewhere'], recent = games.slice(0, 6)): HomeView => ({ recentGames: recent, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere, profile })

describe('continuar o que se abriu noutro aparelho', () => {
  it('o jogo fica no lugar dele se já lá está; senão entra no último', () => {
    const ids = (e: number | null, max: number): number[] => withElsewhere(games.slice(0, 6), e === null ? null : { game: games[e - 1], device: 'steamdeck' }, max).map((g) => g.id)
    expect(ids(null, 3)).toEqual([1, 2, 3])
    expect(ids(1, 3)).toEqual([1, 2, 3])
    expect(ids(5, 3)).toEqual([1, 2, 5])
    expect(ids(7, 6)).toEqual([1, 2, 3, 4, 5, 7])
    expect(withElsewhere([], { game: games[0], device: 'steamdeck' }, 3)).toEqual([games[0]])
  })
  it('o destaque leva o nome do aparelho só no jogo que se abriu lá', () => {
    expect(heroSlides(games, [], { game: games[4], device: 'steamdeck' }).map((s) => s.kind === 'game' && [s.game.id, s.from])).toEqual([[1, null], [2, null], [5, 'steamdeck']])
  })

  it('Início: diz em que aparelho foi, que está instalado neste, e abre-o', async () => {
    const api = installFakeApi({ getHome: async () => home({ game: games[0], device: 'steamdeck' }) })
    render(<App />)
    const hero = await screen.findByRole('region', { name: 'Destaques' })
    expect(hero.textContent).toContain('ÚLTIMO JOGO EM STEAMDECK')
    expect(hero.textContent).toContain('Instalado neste aparelho')
    fireEvent.click(hero.querySelector('.ag-hero-box button')!)
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'steam'))
    fireEvent.click(screen.getByRole('button', { name: 'Destaque seguinte' }))
    expect(hero.textContent).toContain('ÚLTIMO JOGADO')
    expect(hero.textContent).not.toContain('neste aparelho')
  })
  it('Início: se não está instalado neste, di-lo e oferece Instalar', async () => {
    installFakeApi({ getHome: async () => home({ game: games[1], device: 'steamdeck' }, [games[1]]) })
    render(<App />)
    const hero = await screen.findByRole('region', { name: 'Destaques' })
    expect(hero.textContent).toContain('Não está instalado neste aparelho')
    expect(hero.querySelector('.ag-hero-box button')!.textContent).toContain('Instalar')
  })

  it('Big Picture: o jogo está na fila e o destaque diz de que aparelho vem', async () => {
    installFakeApi({ getHome: async () => home({ game: games[6], device: 'PC-DO-JOAO' }), getLibrary: async () => games })
    const ref = createRef<((a: PadEvent) => void) | null>() as MutableRefObject<((a: PadEvent) => void) | null>
    render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} deck onExit={vi.fn()} /></LaunchProvider>)
    await screen.findByRole('button', { name: 'Jogo 7' })
    expect(screen.queryByRole('button', { name: 'Jogo 6' })).toBeNull()
    expect(screen.queryByText(/Último jogo em/)).toBeNull()
    for (let i = 0; i < 5; i++) act(() => ref.current?.('right'))
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Jogo 7')
    expect(screen.getByText('Último jogo em PC-DO-JOAO · há 7 horas')).toBeTruthy()
  })
})
