// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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
    expect((await screen.findByRole('region', { name: 'Próxima conquista' })).textContent).toContain('12 de 40 feitas')
    expect(await screen.findByRole('group', { name: 'Música: Midnight Drive, Neon Coast' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Discord' }).textContent).toContain('Discord')
  })

  it('as três caixas têm a mesma largura e a mesma altura', async () => {
    installFakeApi()
    render(<OverlayView />)
    const grid = await screen.findByTestId('overlay-widgets')
    expect(grid.style.gridTemplateColumns).toMatch(/^repeat\(3, minmax\(0(px)?, 1fr\)\)$/)
    expect(grid.style.alignItems).toBe('stretch')
    const boxes = [...grid.querySelectorAll('section')]
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual(['Esta sessão', 'Próxima conquista', 'Discord'])
    expect(new Set(boxes.map((b) => `${b.style.padding}|${b.style.minHeight}`)).size).toBe(1)
  })

  it('a ilha abre ao passar o rato, fecha quando o rato sai e controla a música', async () => {
    const api = installFakeApi()
    render(<OverlayView />)
    const island = await screen.findByRole('group', { name: 'Música: Midnight Drive, Neon Coast' })
    expect(screen.queryByRole('button', { name: 'Seguinte' })).toBeNull()
    fireEvent.mouseEnter(island)
    fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }))
    expect(api.mediaControl).toHaveBeenCalledWith('next')
    fireEvent.click(screen.getByRole('button', { name: 'Pausa' }))
    expect(api.mediaControl).toHaveBeenCalledWith('toggle')
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeTruthy()
    expect(api.closeOverlay).not.toHaveBeenCalled()
    fireEvent.mouseLeave(island)
    expect(screen.queryByRole('button', { name: 'Seguinte' })).toBeNull()
    // o teclado também a abre
    fireEvent.focus(island)
    expect(screen.getByRole('button', { name: 'Seguinte' })).toBeTruthy()
  })

  it('próxima conquista: sem lista não diz que já tens todas', async () => {
    const base = { game: { id: 1, name: 'Child of Light', steamAppId: null, coverUrl: null }, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, next: null, hotkey: 'Ctrl+Shift+G' }
    installFakeApi({ getOverlay: async () => ({ ...base, achievements: { total: 0, unlocked: 0 } }) })
    const { unmount } = render(<OverlayView />)
    const next = await screen.findByRole('region', { name: 'Próxima conquista' })
    await screen.findByText('Ainda não há lista de conquistas para este jogo.')
    expect(next.textContent).not.toContain('Já tens')
    expect(screen.getByRole('region', { name: 'Esta sessão' }).textContent).toContain('A mostrar o último que jogaste')
    unmount()
    installFakeApi({ getOverlay: async () => ({ ...base, achievements: { total: 25, unlocked: 25 } }) })
    render(<OverlayView />)
    expect(await screen.findByText('Já tens as 25 conquistas deste jogo.')).toBeTruthy()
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
    const api = installFakeApi({
      getMedia: async () => null,
      getOverlay: async () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, next: null, achievements: { total: 0, unlocked: 0 }, hotkey: 'Ctrl+Shift+G' })
    })
    render(<OverlayView />)
    // sem música: só a nota; ao passar o rato convida a pôr música e clicar abre o Spotify
    const idle = await screen.findByRole('button', { name: 'Nada a tocar. Abrir o Spotify' })
    expect(idle.textContent).toBe('')
    fireEvent.mouseEnter(idle)
    expect(idle.textContent).toBe('Põe música no Spotify')
    fireEvent.click(idle)
    expect(api.openMusicApp).toHaveBeenCalledTimes(1)
    expect(api.closeOverlay).not.toHaveBeenCalled()
    fireEvent.mouseLeave(idle)
    expect(idle.textContent).toBe('')
    expect((await screen.findByRole('region', { name: 'Esta sessão' })).textContent).toContain('Nenhum jogo aberto')
  })
})

describe('atalho do quick overlay em Definições', () => {
  it('muda o atalho com as teclas carregadas', async () => {
    const { Settings } = await import('../../src/renderer/src/screens/Settings')
    const api = installFakeApi()
    render(<Settings />)
    expect((await screen.findByTestId('overlay-hotkey')).textContent).toBe('Ctrl+Shift+G')
    const btn = screen.getByRole('button', { name: 'Mudar atalho' })
    fireEvent.click(btn)
    fireEvent.keyDown(btn, { key: 'Shift', code: 'ShiftLeft', shiftKey: true })
    expect(api.setOverlayHotkey).not.toHaveBeenCalled()
    fireEvent.keyDown(btn, { key: 'o', code: 'KeyO', altKey: true })
    expect(api.setOverlayHotkey).toHaveBeenCalledWith('Alt+O')
    expect(await screen.findByText('Guardado: Alt+O.')).toBeTruthy()
    expect(screen.getByTestId('overlay-hotkey').textContent).toBe('Alt+O')
    fireEvent.click(screen.getByRole('button', { name: 'Repor Ctrl+Shift+G' }))
    expect(api.setOverlayHotkey).toHaveBeenLastCalledWith('CommandOrControl+Shift+G')
  })

  it('avisa quando outra app já usa o atalho', async () => {
    const { Settings } = await import('../../src/renderer/src/screens/Settings')
    installFakeApi({ setOverlayHotkey: async () => ({ ok: false, hotkey: 'CommandOrControl+Shift+G' }) })
    render(<Settings />)
    const btn = await screen.findByRole('button', { name: 'Mudar atalho' })
    fireEvent.click(btn)
    fireEvent.keyDown(btn, { key: 'F9', code: 'F9' })
    expect((await screen.findByRole('alert')).textContent).toContain('F9 já está a ser usado por outra app')
    expect(screen.getByTestId('overlay-hotkey').textContent).toBe('Ctrl+Shift+G')
  })

  it('o overlay mostra o atalho escolhido', async () => {
    installFakeApi({ getOverlay: async () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, next: null, achievements: { total: 0, unlocked: 0 }, hotkey: 'Alt+O' }) })
    render(<OverlayView />)
    expect(await screen.findByRole('button', { name: 'Fechar · Alt+O' })).toBeTruthy()
  })
})

describe('quick overlay: playlists do Spotify', () => {
  it('o botão das playlists abre a lista por baixo da ilha, sem a fechar nem fechar o overlay', async () => {
    const api = installFakeApi({
      getMusicLibrary: async () => ({ state: 'ok', playlists: [{ id: 'a'.repeat(22), uri: `spotify:playlist:${'a'.repeat(22)}`, name: 'Boss fight', cover: null, tracks: 21, collaborative: false, owner: 'João' }] })
    })
    render(<OverlayView />)
    const island = await screen.findByRole('group', { name: 'Música: Midnight Drive, Neon Coast' })
    fireEvent.mouseEnter(island)
    expect(screen.queryByRole('dialog', { name: 'Playlists do Spotify' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Playlists' }))
    const pane = await screen.findByRole('dialog', { name: 'Playlists do Spotify' })
    // a lista está dentro da ilha: passar para ela não fecha
    expect(island.contains(pane)).toBe(true)
    fireEvent.click(await screen.findByRole('button', { name: 'Tocar Boss fight' }))
    await waitFor(() => expect(api.playMusic).toHaveBeenCalledWith(`spotify:playlist:${'a'.repeat(22)}`, null))
    expect(api.closeOverlay).not.toHaveBeenCalled()
    fireEvent.mouseLeave(island)
    expect(screen.queryByRole('dialog', { name: 'Playlists do Spotify' })).toBeNull()
  })

  it('sem música e com o Spotify ligado, a nota abre as playlists em vez do Spotify', async () => {
    const api = installFakeApi({
      getMedia: async () => null,
      getMusicLibrary: async () => ({ state: 'ok', playlists: [] })
    })
    render(<OverlayView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Nada a tocar. Escolher uma playlist do Spotify' }))
    expect((await screen.findByRole('dialog', { name: 'Playlists do Spotify' })).textContent).toContain('Ainda não tens playlists no Spotify.')
    expect(api.openMusicApp).not.toHaveBeenCalled()
    expect(api.closeOverlay).not.toHaveBeenCalled()
  })
})
