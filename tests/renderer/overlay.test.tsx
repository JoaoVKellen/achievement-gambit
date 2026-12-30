// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { OverlayView, isOverlay, isViewOnly, overlayMode } from '../../src/renderer/src/Overlay'
import { discordView, installFakeApi, settings } from './fakeApi'
import { defaultOverlayLayout, type OverlayLayout } from '../../src/shared/overlayLayout'
import type { OverlayEvent, OverlayView as OverlayViewData, TrackerItem, TrackerView } from '../../src/shared/api'
import { TrackerWidget } from '../../src/renderer/src/components/TrackerWidget'
import { PinnedView } from '../../src/renderer/src/Pinned'

describe('quick overlay', () => {
  it('só abre com ?overlay=1', () => {
    expect(isOverlay('?overlay=1')).toBe(true)
    expect(isOverlay('?toast=x')).toBe(false)
    expect(isOverlay('?overlay=pinned')).toBe(false)
    expect(overlayMode('?overlay=pinned')).toBe('pinned')
    expect(overlayMode('?overlay=1')).toBe('quick')
    expect(overlayMode('')).toBeNull()
  })

  it('mostra a hora, a sessão, a próxima conquista e a música', async () => {
    installFakeApi()
    render(<OverlayView />)
    expect(screen.getByTestId('overlay-time').textContent).toMatch(/^\d\d:\d\d$/)
    const session = await screen.findByRole('region', { name: 'Esta sessão' })
    // a caixa aparece vazia antes de os dados chegarem
    await waitFor(() => expect(session.textContent).toContain('1h 42m'))
    expect(session.textContent).toContain('2 conquistas')
    expect(session.textContent).toContain('+150 XP')
    expect(session.textContent).toContain('Dark Souls')
    expect((await screen.findByRole('region', { name: 'Conquistas' })).textContent).toContain('Lenda nórdica')
    expect((await screen.findByRole('region', { name: 'Conquistas' })).textContent).toContain('12 de 40')
    expect(await screen.findByRole('group', { name: 'Música: Midnight Drive, Neon Coast' })).toBeTruthy()
    // chat do Discord: amigos online para escolher e a caixa de escrever
    const chat = await screen.findByRole('region', { name: 'Chat do Discord' })
    expect(await screen.findByRole('radio', { name: 'Diogo' })).toBeTruthy()
    // todos os amigos, online primeiro e os offline no fim (antes só apareciam os online)
    const who = within(chat).getByRole('radiogroup', { name: 'Com quem falar' })
    expect(Array.from(who.querySelectorAll('[role=radio]')).map((b) => b.getAttribute('aria-label'))).toEqual(['Diogo', 'Rita', 'Tiago'])
    expect(screen.getByRole('radio', { name: 'Tiago' }).getAttribute('title')).toBe('Tiago · offline')
    expect(chat.querySelector('input[aria-label="Mensagem"]')).toBeTruthy()
    // amigos online vem desligado no overlay
    expect(screen.queryByRole('region', { name: 'Amigos online' })).toBeNull()
  })

  it('cada widget fica no sítio guardado; os desligados no overlay não aparecem', async () => {
    const layout = defaultOverlayLayout()
    layout.widgets.sessao = { ...layout.widgets.sessao, x: 12, y: 30 }
    layout.widgets.conquista = { ...layout.widgets.conquista, overlay: false }
    layout.widgets.amigos = { ...layout.widgets.amigos, overlay: true }
    installFakeApi({ getOverlayLayout: async () => layout })
    render(<OverlayView />)
    const friends = await screen.findByRole('region', { name: 'Amigos online' })
    expect(friends.textContent).toContain('Diogo')
    expect(friends.textContent).toContain('A jogar Peggle')
    expect(friends.textContent).not.toContain('Tiago')
    const slot = (await screen.findByRole('region', { name: 'Esta sessão' })).closest('[data-widget]') as HTMLElement
    expect(slot.style.left).toContain('12%')
    expect(slot.style.top).toContain('30%')
    expect(screen.queryByRole('region', { name: 'Conquistas' })).toBeNull()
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
    const base = { game: { id: 1, name: 'Child of Light', steamAppId: null, coverUrl: null }, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, hotkey: 'Ctrl+Shift+G' }
    installFakeApi({ getOverlay: async () => ({ ...base, achievements: { total: 0, unlocked: 0 } }) })
    const { unmount } = render(<OverlayView />)
    const next = await screen.findByRole('region', { name: 'Conquistas' })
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
      getOverlay: async () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: 'Ctrl+Shift+G' })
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
    render(<Settings initialTab="jogo" />)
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
    render(<Settings initialTab="jogo" />)
    const btn = await screen.findByRole('button', { name: 'Mudar atalho' })
    fireEvent.click(btn)
    fireEvent.keyDown(btn, { key: 'F9', code: 'F9' })
    expect((await screen.findByRole('alert')).textContent).toContain('F9 já está a ser usado por outra app')
    expect(screen.getByTestId('overlay-hotkey').textContent).toBe('Ctrl+Shift+G')
  })

  it('o overlay mostra o atalho escolhido', async () => {
    installFakeApi({ getOverlay: async () => ({ game: null, running: false, sessionStartedAt: null, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: 'Alt+O' }) })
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

/** guarda o ouvinte dos avisos do processo principal, para os testes os mandarem */
function withEvents(): { emit(e: OverlayEvent): void; over: { onOverlayEvent(cb: (e: OverlayEvent) => void): () => void } } {
  let cb: ((e: OverlayEvent) => void) | null = null
  return {
    emit: (e) => act(() => cb?.(e)),
    over: { onOverlayEvent: (f) => { cb = f; return () => { cb = null } } }
  }
}

describe('quick overlay: arrumar widgets', () => {
  it('arrasta um widget, guarda a posição, repõe e acaba', async () => {
    const saved: OverlayLayout[] = []
    const api = installFakeApi({ setOverlayLayout: async (l) => { saved.push(l); return l } })
    render(<OverlayView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Arrumar widgets' }))
    expect(screen.getByRole('toolbar', { name: 'Arrumar widgets' })).toBeTruthy()
    // os fixos no jogo também aparecem para arrumar, com a etiqueta
    const chat = screen.getByRole('button', { name: 'Mover Chat do Discord' })
    expect(chat.textContent).toContain('Chat do Discord · fixo no jogo')
    // a arrumar, clicar fora não fecha o overlay
    fireEvent.click(screen.getByTestId('overlay'))
    expect(api.closeOverlay).not.toHaveBeenCalled()
    // jsdom: 1024 × 768; 102,4 px = 10 % da largura, 76,8 px = 10 % da altura
    fireEvent.pointerDown(chat, { clientX: 500, clientY: 400, pointerId: 1 })
    fireEvent.pointerMove(chat, { clientX: 397.6, clientY: 323.2, pointerId: 1 })
    fireEvent.pointerUp(chat, { clientX: 397.6, clientY: 323.2, pointerId: 1 })
    await waitFor(() => expect(saved.length).toBe(1))
    expect(saved[0].widgets.chat).toMatchObject({ x: 60, y: 33 })
    // setas: 1 %, com Shift 5 %
    const time = screen.getByRole('button', { name: 'Mover Hora' })
    fireEvent.keyDown(time, { key: 'ArrowRight' })
    fireEvent.keyDown(time, { key: 'ArrowDown', shiftKey: true })
    await waitFor(() => expect(saved.length).toBe(3))
    expect(saved[2].widgets.hora).toMatchObject({ x: 4, y: 10 })
    fireEvent.click(screen.getByRole('button', { name: 'Repor posições' }))
    await waitFor(() => expect(saved.length).toBe(4))
    expect(saved[3].widgets.chat).toMatchObject({ x: 70, y: 43 })
    expect(saved[3].widgets.hora).toMatchObject({ x: 3, y: 5 })
    fireEvent.click(screen.getByRole('button', { name: 'Feito' }))
    expect(screen.queryByRole('toolbar')).toBeNull()
    expect(screen.queryByRole('button', { name: /^Mover / })).toBeNull()
  })

  it('abre já a arrumar quando vem das Definições, e o atalho do chat escreve no chat', async () => {
    const ev = withEvents()
    const layout = defaultOverlayLayout()
    layout.widgets.chat = { ...layout.widgets.chat, overlay: false }
    installFakeApi({ ...ev.over, getOverlayLayout: async () => layout })
    render(<OverlayView />)
    await screen.findByRole('region', { name: 'Esta sessão' })
    expect(screen.queryByRole('region', { name: 'Chat do Discord' })).toBeNull()
    ev.emit({ kind: 'arrange' })
    expect(screen.getByRole('toolbar', { name: 'Arrumar widgets' })).toBeTruthy()
    // o chat desligado no overlay aparece com o atalho, pronto a escrever
    ev.emit({ kind: 'chat' })
    expect(screen.queryByRole('toolbar')).toBeNull()
    const input = await screen.findByRole('textbox', { name: 'Mensagem' })
    await waitFor(() => expect(document.activeElement).toBe(input))
  })
})

describe('quick overlay: chat do Discord', () => {
  it('escolhe o amigo e envia só o que escreves', async () => {
    const api = installFakeApi({ getDiscordChat: async () => [{ id: 'm1', mine: false, text: 'Bora uma partida?', at: 1 }] })
    render(<OverlayView />)
    expect(await screen.findByText('Bora uma partida?')).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Rita' }))
    expect(screen.getByRole('radio', { name: 'Rita' }).getAttribute('aria-checked')).toBe('true')
    const input = screen.getByRole('textbox', { name: 'Mensagem' })
    expect(input.getAttribute('placeholder')).toBe('Mensagem para Rita')
    fireEvent.change(input, { target: { value: 'Já vou' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(api.sendDiscordMessage).toHaveBeenCalledWith('333333333333', 'Já vou'))
    await waitFor(() => expect((input as HTMLInputElement).value).toBe(''))
  })

  it('Enter repetido com o Discord lento envia uma só vez; a mensagem seguinte sai por ordem', async () => {
    const done: (() => void)[] = []
    const api = installFakeApi({ sendDiscordMessage: vi.fn(() => new Promise<{ ok: true }>((r) => { done.push(() => r({ ok: true })) })) })
    render(<OverlayView />)
    const input = (await screen.findByRole('textbox', { name: 'Mensagem' })) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'olá' } })
    for (let i = 0; i < 5; i++) fireEvent.submit(input.closest('form')!)
    expect(input.value).toBe('')
    fireEvent.change(input, { target: { value: 'segunda' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(done.length).toBe(1))
    await new Promise((r) => setTimeout(r, 20))
    expect(api.sendDiscordMessage).toHaveBeenCalledTimes(1)
    done[0]()
    await waitFor(() => expect(api.sendDiscordMessage).toHaveBeenCalledTimes(2))
    expect(api.sendDiscordMessage).toHaveBeenLastCalledWith(expect.any(String), 'segunda')
    done[1]()
    await waitFor(() => expect(input.getAttribute('placeholder')).toContain('Mensagem para'))
  })

  it('mostra a conversa toda; a ler as antigas, uma mensagem nova não puxa para baixo', async () => {
    const msgs = Array.from({ length: 40 }, (_, i) => ({ id: `m${i}`, mine: i % 2 === 0, text: `linha ${i}.`, at: i }))
    let changed = (): void => undefined
    installFakeApi({ getDiscordChat: async () => [...msgs], onDataChanged: (cb) => { const prev = changed; changed = () => { prev(); cb(null) }; return () => undefined } })
    render(<OverlayView />)
    expect(await screen.findByText('linha 0.')).toBeTruthy()
    expect(screen.getByText('linha 39.')).toBeTruthy()
    const log = screen.getByRole('log')
    expect(log.textContent).toContain('72 horas')
    const scrollTo = vi.fn()
    log.scrollTo = scrollTo as never
    Object.defineProperties(log, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } })
    log.scrollTop = 100
    fireEvent.scroll(log)
    msgs.push({ id: 'n1', mine: false, text: 'nova dele', at: 50 })
    changed()
    await screen.findByText('nova dele')
    expect(scrollTo).not.toHaveBeenCalled()
    msgs.push({ id: 'n2', mine: true, text: 'nova minha', at: 51 })
    changed()
    await screen.findByText('nova minha')
    expect(scrollTo).toHaveBeenCalledWith({ top: 1000 })
  })

  it('sem Discord ligado diz onde ligar', async () => {
    installFakeApi({ getDiscord: async () => ({ ...discordView, status: 'desligado', me: null, friends: [] }) })
    render(<OverlayView />)
    expect((await screen.findByRole('region', { name: 'Chat do Discord' })).textContent).toContain('Liga o Discord em Definições › Música e Discord')
  })

  it('erros ao enviar aparecem por baixo', async () => {
    installFakeApi({ sendDiscordMessage: async () => ({ ok: false, error: 'limite' }) })
    render(<OverlayView />)
    const input = await screen.findByRole('textbox', { name: 'Mensagem' })
    fireEvent.change(input, { target: { value: 'olá' } })
    fireEvent.submit(input.closest('form')!)
    expect((await screen.findByRole('status')).textContent).toContain('O Discord limita as mensagens')
    // o texto volta à caixa, para não se perder
    expect((input as HTMLInputElement).value).toBe('olá')
  })
})

describe('widgets fixos por cima do jogo', () => {
  it('mostra só os fixos, pequenos e com a opacidade escolhida (como pílulas, sem encolher)', async () => {
    const layout = { ...defaultOverlayLayout(), collapse: false, island: false }
    layout.opacity = 55
    installFakeApi({ getOverlayLayout: async () => layout })
    render(<PinnedView />)
    const music = await screen.findByRole('group', { name: 'Música: Midnight Drive' })
    expect((music.closest('[data-widget]') as HTMLElement).style.opacity).toBe('0.55')
    expect((await screen.findByRole('group', { name: 'Chat do Discord' })).textContent).toContain('Diogo')
    // a hora e a sessão não são fixas por defeito
    expect(screen.queryByRole('group', { name: 'Hora' })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Esta sessão' })).toBeNull()
    // não apanham os cliques
    expect(screen.getByTestId('pinned').style.pointerEvents).toBe('none')
  })

  it('mensagem nova aparece 6 s no sítio do chat; o atalho abre a caixa de escrever', async () => {
    const ev = withEvents()
    const api = installFakeApi({ ...ev.over, getOverlayLayout: async () => ({ ...defaultOverlayLayout(), island: false }), getDiscordChat: async () => [{ id: 'm1', mine: false, text: 'Estás aí?', at: 1 }] })
    render(<PinnedView />)
    await screen.findByRole('group', { name: 'Chat do Discord' })
    ev.emit({ kind: 'message', friendId: '333333333333' })
    const toast = await screen.findByRole('status', { name: 'Mensagem nova' })
    expect(toast.textContent).toContain('Rita')
    expect(toast.textContent).toContain('Estás aí?')
    expect(toast.textContent).toContain('Ctrl+Shift+Enter para responder')
    // a mensagem ocupa o lugar da pílula do chat
    expect(screen.queryByRole('group', { name: 'Chat do Discord' })).toBeNull()
    ev.emit({ kind: 'chat' })
    expect(screen.queryByRole('status', { name: 'Mensagem nova' })).toBeNull()
    const input = await screen.findByRole('textbox', { name: 'Mensagem' })
    // responde a quem escreveu
    expect(input.getAttribute('placeholder')).toBe('Mensagem para Rita')
    fireEvent.change(input, { target: { value: 'Sim!' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(api.sendDiscordMessage).toHaveBeenCalledWith('333333333333', 'Sim!'))
    // enviar não fecha: fica pronto para a mensagem seguinte
    await new Promise((r) => setTimeout(r, 20))
    expect(api.endPinnedChat).not.toHaveBeenCalled()
    expect((input as HTMLInputElement).value).toBe('')
    expect(document.activeElement).toBe(input)
    fireEvent.change(input, { target: { value: 'E tu?' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(api.sendDiscordMessage).toHaveBeenLastCalledWith('333333333333', 'E tu?'))
    ev.emit({ kind: 'chat-end' })
    expect(screen.queryByRole('textbox', { name: 'Mensagem' })).toBeNull()
  })

  it('a escrever, a mensagem de outro amigo não muda o destinatário; só depois de fechar', async () => {
    const ev = withEvents()
    installFakeApi({ ...ev.over })
    render(<PinnedView />)
    await screen.findByRole('group', { name: 'Chat do Discord' })
    ev.emit({ kind: 'chat' })
    const input = await screen.findByRole('textbox', { name: 'Mensagem' })
    expect(input.getAttribute('placeholder')).toBe('Mensagem para Diogo')
    ev.emit({ kind: 'message', friendId: '333333333333' })
    expect(input.getAttribute('placeholder')).toBe('Mensagem para Diogo')
    ev.emit({ kind: 'chat-end' })
    ev.emit({ kind: 'chat' })
    expect((await screen.findByRole('textbox', { name: 'Mensagem' })).getAttribute('placeholder')).toBe('Mensagem para Rita')
  })

  it('com "só com novidades" ficam escondidos até haver uma', async () => {
    const ev = withEvents()
    const layout = { ...defaultOverlayLayout(), onlyNews: true }
    installFakeApi({ ...ev.over, getOverlayLayout: async () => layout, getMedia: async () => null })
    render(<PinnedView />)
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Chat do Discord' })).toBeNull())
    ev.emit({ kind: 'message', friendId: '222222222222' })
    expect(await screen.findByRole('group', { name: 'Chat do Discord' })).toBeTruthy()
  })

  it('com as mensagens por cima do jogo desligadas, não aparece a mensagem', async () => {
    const ev = withEvents()
    const layout = { ...defaultOverlayLayout(), chatToasts: false, opacity: 40, collapse: false }
    installFakeApi({ ...ev.over, getOverlayLayout: async () => layout })
    render(<PinnedView />)
    const pill = await screen.findByRole('group', { name: 'Chat do Discord' })
    // a disposição guardada já chegou
    await waitFor(() => expect((pill.closest('[data-widget]') as HTMLElement).style.opacity).toBe('0.4'))
    ev.emit({ kind: 'message', friendId: '222222222222' })
    await new Promise((r) => setTimeout(r, 20))
    expect(screen.queryByRole('status', { name: 'Mensagem nova' })).toBeNull()
  })
})

describe('widgets fixos que se encolhem (v15)', () => {
  it('encolhidos por defeito; passar o rato abre, apanha os cliques e sair devolve-os ao jogo', async () => {
    const layout = { ...defaultOverlayLayout(), opacity: 60, island: false }
    const api = installFakeApi({ getOverlayLayout: async () => layout })
    render(<PinnedView />)
    const bubble = await screen.findByRole('group', { name: 'Música: Midnight Drive' })
    const slot = bubble.closest('[data-widget]') as HTMLElement
    await waitFor(() => expect(slot.style.opacity).toBe('0.6'))
    // encolhida: só a capa, sem o nome da música
    expect(bubble.textContent).not.toContain('Midnight Drive')
    fireEvent.pointerEnter(bubble.closest('[data-hit]')!)
    const card = await screen.findByRole('region', { name: 'Música' })
    expect(card.textContent).toContain('Midnight Drive')
    expect(slot.style.opacity).toBe('1')
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(true)
    fireEvent.click(within(card).getByRole('button', { name: 'Seguinte' }))
    expect(api.mediaControl).toHaveBeenCalledWith('next')
    fireEvent.pointerLeave(card.closest('[data-hit]')!)
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Música' })).toBeNull())
  })

  it('o rato a passar fora de um widget devolve os cliques ao jogo', async () => {
    const api = installFakeApi()
    render(<PinnedView />)
    const bubble = await screen.findByRole('group', { name: 'Música: Midnight Drive' })
    fireEvent.pointerEnter(bubble.closest('[data-hit]')!)
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(true)
    fireEvent.mouseMove(document.body)
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(false)
  })

  it('minimizar guarda e deixa uma lingueta na borda; clicar volta a mostrar', async () => {
    const api = installFakeApi()
    render(<PinnedView />)
    const bubble = await screen.findByRole('group', { name: 'Chat do Discord' })
    fireEvent.pointerEnter(bubble.closest('[data-hit]')!)
    fireEvent.click(await screen.findByRole('button', { name: 'Minimizar Chat do Discord' }))
    await waitFor(() => expect(api.setOverlayLayout).toHaveBeenCalledWith(expect.objectContaining({ minimized: ['chat'] })))
    expect(screen.queryByRole('group', { name: 'Chat do Discord' })).toBeNull()
    const tab = screen.getByRole('button', { name: 'Mostrar Chat do Discord' })
    // o chat fica à direita: a lingueta está na borda direita
    expect(tab.style.right).toBe('0px')
    fireEvent.click(tab)
    await waitFor(() => expect(api.setOverlayLayout).toHaveBeenLastCalledWith(expect.objectContaining({ minimized: [] })))
    expect(await screen.findByRole('group', { name: 'Chat do Discord' })).toBeTruthy()
  })

  it('o chat aberto mostra as últimas mensagens e "Responder" abre a caixa de escrever', async () => {
    const api = installFakeApi({ getDiscordChat: async () => [{ id: 'm1', mine: false, text: 'Bora?', at: 1 }] })
    render(<PinnedView />)
    const bubble = await screen.findByRole('group', { name: 'Chat do Discord' })
    fireEvent.pointerEnter(bubble.closest('[data-hit]')!)
    const card = await screen.findByRole('region', { name: 'Chat do Discord' })
    await waitFor(() => expect(card.textContent).toContain('Bora?'))
    fireEvent.click(within(card).getByRole('button', { name: /Responder/ }))
    expect(api.startPinnedChat).toHaveBeenCalledTimes(1)
  })

  it('a mensagem nova mostra o número na bolha do chat', async () => {
    const ev = withEvents()
    installFakeApi({ ...ev.over, getOverlayLayout: async () => ({ ...defaultOverlayLayout(), chatToasts: false }) })
    render(<PinnedView />)
    await screen.findByRole('group', { name: 'Chat do Discord' })
    ev.emit({ kind: 'message', friendId: '222222222222' })
    ev.emit({ kind: 'message', friendId: '222222222222' })
    expect((await screen.findByLabelText('2 mensagens novas')).textContent).toBe('2')
  })
})

describe('Definições › Overlay', () => {
  it('escolhe o que aparece, o que fica fixo, a opacidade e as mensagens', async () => {
    const { Settings } = await import('../../src/renderer/src/screens/Settings')
    const saved: OverlayLayout[] = []
    const api = installFakeApi({ setOverlayLayout: async (l) => { saved.push(l); return l } })
    render(<Settings initialTab="jogo" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Widgets' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Amigos online no overlay' }))
    await waitFor(() => expect(saved.length).toBe(1))
    expect(saved[0].widgets.amigos.overlay).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hora fixo no jogo' }))
    await waitFor(() => expect(saved.length).toBe(2))
    expect(saved[1].widgets.hora.pinned).toBe(true)
    expect(saved[1].widgets.amigos.overlay).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: /Só aparecem quando há novidades/ }))
    await waitFor(() => expect(saved.length).toBe(3))
    expect(saved[2].onlyNews).toBe(true)
    // as mensagens novas ligam-se em Notificações, e a mudança junta-se às que já estavam feitas
    fireEvent.click(screen.getByRole('tab', { name: 'Notificações' }))
    fireEvent.click(await screen.findByRole('checkbox', { name: /Mostrar mensagens novas por cima do jogo/ }))
    await waitFor(() => expect(saved.length).toBe(4))
    expect(saved[3].chatToasts).toBe(false)
    expect(saved[3].widgets.amigos.overlay).toBe(true)
    fireEvent.click(screen.getByRole('tab', { name: 'No jogo' }))
    expect((screen.getByRole('checkbox', { name: 'Amigos online no overlay' }) as HTMLInputElement).checked).toBe(true)
    const range = screen.getByRole('slider', { name: 'Opacidade dos widgets fixos' })
    fireEvent.change(range, { target: { value: '45' } })
    fireEvent.pointerUp(range)
    await waitFor(() => expect(saved.length).toBe(5))
    expect(saved[4].opacity).toBe(45)
    fireEvent.click(screen.getByRole('button', { name: 'Arrumar widgets' }))
    expect(api.arrangeOverlay).toHaveBeenCalledTimes(1)
  })

  it('liga e desliga o encolher dos fixos e mostra outra vez os minimizados', async () => {
    const { Settings } = await import('../../src/renderer/src/screens/Settings')
    const saved: OverlayLayout[] = []
    installFakeApi({
      getSettings: async () => ({ ...settings, overlayLayout: { ...defaultOverlayLayout(), minimized: ['musica', 'chat'] } }),
      setOverlayLayout: async (l) => { saved.push(l); return l }
    })
    render(<Settings initialTab="jogo" />)
    expect(await screen.findByText('Minimizados: Música, Chat do Discord')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: /Encolher os fixos/ }))
    await waitFor(() => expect(saved.length).toBe(1))
    expect(saved[0].collapse).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar todos' }))
    await waitFor(() => expect(saved.length).toBe(2))
    expect(saved[1].minimized).toEqual([])
    expect(saved[1].collapse).toBe(false)
  })

  it('muda o atalho do chat', async () => {
    const { Settings } = await import('../../src/renderer/src/screens/Settings')
    const api = installFakeApi()
    render(<Settings initialTab="musica" />)
    expect((await screen.findByTestId('chat-hotkey')).textContent).toBe('Ctrl+Shift+Enter')
    const btn = screen.getByRole('button', { name: 'Mudar atalho do chat' })
    fireEvent.click(btn)
    fireEvent.keyDown(btn, { key: 'Enter', code: 'Enter', ctrlKey: true, altKey: true })
    expect(api.setChatHotkey).toHaveBeenCalledWith('CommandOrControl+Alt+Enter')
    expect(await screen.findByText('Guardado: Ctrl+Alt+Enter.')).toBeTruthy()
    expect(screen.getByTestId('chat-hotkey').textContent).toBe('Ctrl+Alt+Enter')
  })
})

describe('overlay vivo: luz do jogo', () => {
  const scene = (v: number): { width: number; height: number; rgb: number[] } => ({ width: 32, height: 18, rgb: Array.from({ length: 32 * 18 * 3 }, () => v) })

  it('num jogo claro o vidro fica claro; sem leitura fica como estava', async () => {
    let now: ReturnType<typeof scene> | null = scene(240)
    installFakeApi({ readScene: async () => now })
    render(<OverlayView />)
    const slot = (await screen.findByRole('region', { name: 'Esta sessão' })).closest('[data-widget]') as HTMLElement
    await waitFor(() => expect(slot.getAttribute('data-lit')).toBe('claro'))
    expect(slot.style.getPropertyValue('--ink')).not.toBe('')
    // continua no sítio dela
    expect(slot.style.left).toContain('3%')
    now = null
    await waitFor(() => expect(slot.getAttribute('data-lit')).toBeNull(), { timeout: 2000 })
    expect(slot.style.getPropertyValue('--ink')).toBe('')
  })

  it('desligado nas Definições, não lê o ecrã', async () => {
    const api = installFakeApi({ getOverlayLayout: async () => ({ ...defaultOverlayLayout(), followLight: false }) })
    render(<OverlayView />)
    await screen.findByRole('region', { name: 'Esta sessão' })
    await waitFor(() => expect(document.querySelector('[data-lit]')).toBeNull())
    const before = (api.readScene as unknown as { mock: { calls: unknown[] } }).mock.calls.length
    await act(async () => { await new Promise((r) => setTimeout(r, 900)) })
    expect((api.readScene as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBe(before)
  })

  it('nos fixos, a opacidade passa para o vidro e o texto fica inteiro', async () => {
    installFakeApi({ readScene: async () => scene(20), getOverlayLayout: async () => ({ ...defaultOverlayLayout(), opacity: 70 }) })
    render(<PinnedView />)
    await waitFor(() => expect(document.querySelector('[data-widget="chat"]')?.getAttribute('data-lit')).toBe('escuro'))
    const el = document.querySelector('[data-widget="chat"]') as HTMLElement
    expect(el.style.opacity).toBe('1')
    expect(el.style.getPropertyValue('--s')).toContain('0.7')
  })
})

describe('ilha no jogo', () => {
  const unlock = (name: string, xp = 50) => ({ kind: 'unlock' as const, gameName: 'Dark Souls', name, description: null, iconUrl: null, xp, rarityTier: 'rara' as const, rarityPct: 4.2, dark: true })
  const events = () => {
    const cbs: ((e: OverlayEvent) => void)[] = []
    return { emit: (e: OverlayEvent) => act(() => { for (const cb of cbs) cb(e) }), over: { onOverlayEvent: (cb: (e: OverlayEvent) => void) => { cbs.push(cb); return () => undefined } } }
  }

  it('em repouso é só a nota musical; o rato abre a música e deixa clicar', async () => {
    const api = installFakeApi({ getMedia: async () => null })
    render(<PinnedView />)
    const isl = await screen.findByTestId('ilha')
    expect(isl.textContent).toBe('')
    expect(isl.querySelector('svg')).toBeTruthy()
    fireEvent.pointerEnter(isl)
    expect(await within(isl).findByRole('region', { name: 'Música' })).toBeTruthy()
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(true)
    fireEvent.pointerLeave(isl)
    expect(api.setPinnedInteractive).toHaveBeenLastCalledWith(false)
    await waitFor(() => expect(within(isl).queryByRole('region', { name: 'Música' })).toBeNull())
  })

  it('a conquista cresce na ilha com o XP', async () => {
    const ev = events()
    installFakeApi({ ...ev.over, getMedia: async () => null })
    render(<PinnedView />)
    await screen.findByTestId('ilha')
    ev.emit({ kind: 'news', items: [unlock('Fim da saga')] })
    const st = await screen.findByRole('status', { name: 'Conquista' })
    expect(st.textContent).toContain('Fim da saga')
    expect(st.textContent).toContain('4,2% dos jogadores têm')
    expect(within(st).getByLabelText('+50 XP')).toBeTruthy()
  })

  it('a mensagem mostra quem escreveu e responde a essa pessoa', async () => {
    const ev = events()
    const api = installFakeApi({ ...ev.over, getMedia: async () => null, getDiscordChat: async () => [{ id: 'm1', mine: false, text: 'Bora?', at: 1 }] })
    render(<PinnedView />)
    await screen.findByRole('group', { name: 'Chat do Discord' })
    ev.emit({ kind: 'message', friendId: '333333333333' })
    const st = await screen.findByRole('status', { name: 'Mensagem nova' })
    expect(st.textContent).toContain('Rita')
    expect(st.textContent).toContain('Bora?')
    fireEvent.click(within(st).getByRole('button', { name: 'Já vou' }))
    await waitFor(() => expect(api.sendDiscordMessage).toHaveBeenCalledWith('333333333333', 'Já vou'))
    expect(await within(st).findByText('Enviada')).toBeTruthy()
    // com o chat aberto para escrever, a ilha sai da frente
    ev.emit({ kind: 'chat' })
    expect(screen.queryByRole('status', { name: 'Mensagem nova' })).toBeNull()
  })

  it('uma conquista ganha a escrever no chat espera e aparece ao fechar', async () => {
    const ev = events()
    installFakeApi({ ...ev.over, getMedia: async () => null })
    render(<PinnedView />)
    await screen.findByTestId('ilha')
    ev.emit({ kind: 'chat' })
    await screen.findByRole('textbox', { name: 'Mensagem' })
    vi.useFakeTimers()
    try {
      ev.emit({ kind: 'news', items: [unlock('Fim da saga')] })
      expect(screen.queryByRole('status', { name: 'Conquista' })).toBeNull()
      act(() => { vi.advanceTimersByTime(20_000) })
      ev.emit({ kind: 'chat-end' })
      expect(screen.getByRole('status', { name: 'Conquista' }).textContent).toContain('Fim da saga')
      act(() => { vi.advanceTimersByTime(5000) })
      expect(screen.queryByRole('status', { name: 'Conquista' })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('no overlay aberto, a conquista aparece na ilha e os widgets saem e voltam', async () => {
    const ev = events()
    installFakeApi(ev.over)
    render(<OverlayView />)
    const root = screen.getByTestId('overlay')
    expect(root.dataset.fase).toBe('fora')
    await waitFor(() => expect(root.dataset.fase).toBe('dentro'))
    ev.emit({ kind: 'news', items: [unlock('Lenda')] })
    expect((await screen.findByRole('status', { name: 'Conquista' })).textContent).toContain('Lenda')
    ev.emit({ kind: 'closing' })
    expect(root.dataset.fase).toBe('fora')
    ev.emit({ kind: 'opening' })
    expect(root.dataset.fase).toBe('dentro')
  })

  it('na Steam Deck só se vê: sem chat, amigos nem botões, e diz como fechar com o comando', async () => {
    expect(isViewOnly('?overlay=1&deck=1')).toBe(true)
    expect(isViewOnly('?overlay=1')).toBe(false)
    const layout = defaultOverlayLayout()
    layout.widgets.amigos = { ...layout.widgets.amigos, overlay: true }
    installFakeApi({ getOverlayLayout: async () => layout })
    render(<OverlayView viewOnly />)
    expect((await screen.findByRole('region', { name: 'Esta sessão' })).textContent).toContain('Dark Souls')
    expect(screen.getByText('Fechar · View + Menu · Mantém para voltar ao Ourox')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Chat do Discord' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Amigos online' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Arrumar widgets' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Abrir no Ourox' })).toBeNull()
  })
})

const item = (o: Partial<TrackerItem> & { id: number; name: string }): TrackerItem => ({ description: null, iconUrl: null, rarityPct: null, progress: null, hidden: false, followed: false, ...o })
const LIST = [
  item({ id: 1, name: 'Descanso', rarityPct: 64, progress: { current: 2, total: 4 }, followed: true }),
  item({ id: 2, name: 'Livros', rarityPct: 38, progress: { current: 15, total: 100 } }),
  item({ id: 3, name: 'O traidor', description: 'Segredo do fim', rarityPct: 12, hidden: true })
]
const baseOverlay = installFakeApi().getOverlay
const withTracker = (tracker: Partial<TrackerView>) => ({
  getOverlay: async () => ({ ...(await baseOverlay()), tracker: { followed: [], suggestions: [], staleAt: null, ...tracker } }),
  getTrackerList: async () => LIST
})

describe('overlay: seguidor de conquistas', () => {
  it('diz porque sugere e mostra o progresso das seguidas', async () => {
    installFakeApi(withTracker({ followed: [LIST[0]], suggestions: [{ why: 'perto', item: LIST[1] }] }))
    render(<OverlayView />)
    const w = await screen.findByRole('region', { name: 'Conquistas' })
    await waitFor(() => expect(w.textContent).toContain('Mais perto: 15% feita'))
    expect(within(w).getByRole('progressbar', { name: 'Descanso' }).getAttribute('aria-valuenow')).toBe('2')
    expect(within(w).getByRole('button', { name: 'Deixar de seguir Descanso' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('a lista tapa as escondidas, também na procura, e a estrela segue', async () => {
    const api = installFakeApi({ ...withTracker({}), setFollowed: vi.fn(async () => ({ ok: false as const, error: 'limite' as const })) })
    render(<OverlayView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher entre as 28 que faltam' }))
    const list = await screen.findByRole('group', { name: 'Conquistas que faltam' })
    await within(list).findByText('Livros')
    expect(list.textContent).toContain('Conquista escondida')
    expect(list.textContent).not.toContain('O traidor')
    const search = screen.getByRole('textbox', { name: 'Procurar conquista' })
    fireEvent.change(search, { target: { value: 'traidor' } })
    expect(screen.getByText('Nenhuma conquista com esse nome.')).toBeTruthy()
    fireEvent.change(search, { target: { value: '' } })
    fireEvent.click(within(list).getByRole('button', { name: 'Mostrar (pode ter spoilers)' }))
    expect(list.textContent).toContain('O traidor')
    fireEvent.click(within(list).getByRole('button', { name: 'Seguir Livros' }))
    expect(api.setFollowed).toHaveBeenCalledWith(2, true)
    expect((await screen.findByText(/Já segues 5 neste jogo/))).toBeTruthy()
  })

  it('carregar em "Escolher" mal o botão aparece deixa a lista aberta, mesmo num PC lento', async () => {
    const ready = await (withTracker({}).getOverlay)()
    installFakeApi(withTracker({}))
    let show: (v: OverlayViewData) => void = () => undefined
    // com um desenho de mais de 5 ms, o React deixa os efeitos para depois de o botão já estar na página
    const Slow = (): JSX.Element => {
      const [view, setView] = useState<OverlayViewData | null>(null)
      show = setView
      const t = performance.now()
      while (performance.now() - t < 12) { /* lento de propósito */ }
      return <TrackerWidget view={view} pinned={false} onPin={() => undefined} onChanged={() => undefined} />
    }
    const mine = within(render(<Slow />).container)
    const seen = new MutationObserver(() => {
      const b = mine.queryByText('Escolher entre as 28 que faltam')
      if (b) { seen.disconnect(); b.click() }
    })
    seen.observe(document.body, { childList: true, subtree: true })
    const g = globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }
    g.IS_REACT_ACT_ENVIRONMENT = false
    try {
      show(ready)
      await new Promise((r) => setTimeout(r, 150))
      expect(mine.queryByRole('group', { name: 'Conquistas que faltam' })).toBeTruthy()
    } finally {
      seen.disconnect()
      g.IS_REACT_ACT_ENVIRONMENT = true
    }
  })

  it('"Fixar no jogo" guarda a escolha', async () => {
    const api = installFakeApi()
    render(<OverlayView />)
    const pin = await screen.findByRole('button', { name: /Fix(o|ar) no jogo/ })
    const was = pin.getAttribute('aria-pressed') === 'true'
    fireEvent.click(pin)
    await waitFor(() => expect(api.setOverlayLayout).toHaveBeenCalledWith(expect.objectContaining({ widgets: expect.objectContaining({ conquista: expect.objectContaining({ pinned: !was }) }) })))
  })

  it('na Steam Deck só se vê: sem estrelas, sem lista, sem fixar', async () => {
    installFakeApi(withTracker({ followed: [LIST[0]] }))
    render(<OverlayView viewOnly />)
    const w = await screen.findByRole('region', { name: 'Conquistas' })
    await waitFor(() => expect(w.textContent).toContain('Descanso'))
    expect(within(w).queryAllByRole('button')).toEqual([])
  })

  const pinnedLayout = (trackerLines: boolean): OverlayLayout => {
    const l = defaultOverlayLayout()
    return { ...l, trackerLines, widgets: { ...l.widgets, conquista: { ...l.widgets.conquista, pinned: true } } }
  }
  it('fixo: 3 linhas e "e mais N"; encolhido fica uma bolha', async () => {
    const followed = [1, 2, 3, 4].map((n) => item({ id: n, name: `C${n}`, followed: true, progress: { current: n, total: 9 } }))
    installFakeApi({ ...withTracker({ followed }), getOverlayLayout: async () => pinnedLayout(true) })
    const { unmount } = render(<PinnedView />)
    const lines = await screen.findByRole('group', { name: 'Conquistas a seguir' })
    expect(lines.textContent).toBe('C11 / 9C22 / 9C33 / 9e mais 1')
    unmount()
    installFakeApi({ ...withTracker({ followed }), getOverlayLayout: async () => pinnedLayout(false) })
    render(<PinnedView />)
    expect((await screen.findByRole('group', { name: 'Conquistas' })).textContent).toBe('1 / 9')
  })

  it('a ilha diz quando uma seguida avança', async () => {
    const ev = withEvents()
    installFakeApi(ev.over)
    render(<PinnedView />)
    await screen.findByRole('group', { name: 'Música: Midnight Drive' })
    ev.emit({ kind: 'progress', name: 'Descanso', iconUrl: null, current: 3, total: 4 })
    expect(await screen.findByText('3 de 4')).toBeTruthy()
  })
})
