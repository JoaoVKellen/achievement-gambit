// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { OverlayView, isOverlay } from '../../src/renderer/src/Overlay'
import { installFakeApi } from './fakeApi'

describe('quick overlay', () => {
  it('só abre com ?overlay=1', () => {
    expect(isOverlay('?overlay=1')).toBe(true)
    expect(isOverlay('?toast=x')).toBe(false)
  })

  it('mostra a hora, a sessão, a próxima conquista e a música', async () => {
    installFakeApi()
    render(<OverlayView />)
    expect(screen.getByTestId('overlay-time').textContent).toMatch(/^\d\d:\d\d$/)
    const session = await screen.findByRole('region', { name: 'Esta sessão' })
    expect(session.textContent).toContain('1h 42m')
    expect(session.textContent).toContain('2 conquistas')
    expect(session.textContent).toContain('+150 XP')
    expect(session.textContent).toContain('Dark Souls')
    expect((await screen.findByRole('region', { name: 'Próxima conquista' })).textContent).toContain('Lenda nórdica')
    expect(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Discord' }).textContent).toContain('Discord')
  })

  it('a ilha abre e controla a música', async () => {
    const api = installFakeApi()
    render(<OverlayView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Midnight Drive, Neon Coast' }))
    fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(api.mediaControl).toHaveBeenCalledWith('next')
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }))
    expect(api.mediaControl).toHaveBeenCalledWith('toggle')
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeTruthy()
    expect(api.closeOverlay).not.toHaveBeenCalled()
  })

  it('fecha no botão ou ao clicar fora dos cartões', async () => {
    const api = installFakeApi()
    render(<OverlayView />)
    fireEvent.click(await screen.findByRole('button', { name: /Fechar · Ctrl\+Shift\+G/ }))
    expect(api.closeOverlay).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('region', { name: 'Esta sessão' }))
    expect(api.closeOverlay).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByTestId('overlay'))
    expect(api.closeOverlay).toHaveBeenCalledTimes(2)
  })

  it('sem nada a tocar e sem jogo aberto', async () => {
    installFakeApi({
      getMedia: async () => null,
      getOverlay: async () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, next: null, hotkey: 'Ctrl+Shift+G' })
    })
    render(<OverlayView />)
    expect(await screen.findByRole('button', { name: 'Nada a tocar' })).toBeTruthy()
    expect((await screen.findByRole('region', { name: 'Esta sessão' })).textContent).toContain('Nenhum jogo aberto')
  })
})
