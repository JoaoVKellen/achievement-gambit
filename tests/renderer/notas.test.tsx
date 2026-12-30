// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ActivityView, GameNotes, OuroxApi, SessionRecap as Recap } from '../../src/shared/api'
import { Hero, heroSlides } from '../../src/renderer/src/components/Hero'
import { LaunchStage } from '../../src/renderer/src/components/LaunchStage'
import { RECAP_AUTO_MS, SessionRecap } from '../../src/renderer/src/components/SessionRecap'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { Game } from '../../src/renderer/src/screens/Game'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { card, game, installFakeApi } from './fakeApi'

const recap: Recap = { id: 1, gameId: 7, gameName: 'Zelda', steamAppId: null, coverUrl: null, seconds: 3600, endedAt: 1, unlocks: 0, xp: 0, top: [], askNote: true }
const now = (): number => Math.floor(Date.now() / 1000)

/** Um núcleo que guarda mesmo as notas e avisa os ecrãs. */
function core(notes: GameNotes = {}, over: Partial<OuroxApi> = {}): ReturnType<typeof installFakeApi> {
  let all = notes
  const subs = new Set<Parameters<OuroxApi['onDataChanged']>[0]>()
  return installFakeApi({
    getSessionRecap: async () => recap,
    getGameNotes: async () => all,
    setGameNote: vi.fn(async (id: number, text: string) => {
      const { [id]: _, ...rest } = all
      all = text.trim() ? { ...rest, [id]: { text: text.trim(), at: now() } } : rest
      subs.forEach((f) => f(['notas']))
    }),
    onDataChanged: vi.fn((f) => { subs.add(f); return () => subs.delete(f) }) as never,
    ...over
  })
}
const tick = (): Promise<void> => act(() => new Promise<void>((r) => { setTimeout(r, 5) }))
const field = (): HTMLInputElement => screen.getByRole('textbox', { name: 'Onde ficaste?' })
const type = (v: string): void => { fireEvent.change(field(), { target: { value: v } }) }
afterEach(() => { vi.useRealTimers() })

describe('nota no resumo da sessão', () => {
  it('o campo não rouba o teclado; Enter guarda e a nota fica à vista', async () => {
    const api = core()
    render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    await screen.findByRole('region', { name: 'Resumo da sessão' })
    await tick()
    expect(document.activeElement).not.toBe(field())
    type('Falta a chave')
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect((await screen.findByTestId('game-note')).textContent).toBe('Onde ficaste · hojeFalta a chave')
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
    expect(api.setGameNote).toHaveBeenCalledTimes(1)
    expect(api.setGameNote).toHaveBeenCalledWith(7, 'Falta a chave')
  })
  it('fechar com a frase por guardar guarda-a; sem nada escrito não mexe', async () => {
    const api = core()
    const { unmount } = render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    await screen.findByRole('region', { name: 'Resumo da sessão' })
    type('Boss do gelo')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar o resumo' }))
    await waitFor(() => expect(api.setGameNote).toHaveBeenCalledWith(7, 'Boss do gelo'))
    unmount()
    const other = core()
    render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar o resumo' }))
    expect(other.setGameNote).not.toHaveBeenCalled()
  })
  it('mostra a nota antiga e deixa apagá-la', async () => {
    core({ 7: { text: 'Antiga', at: 1000 } })
    render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    expect((await screen.findByTestId('game-note')).textContent).toContain('Antiga')
    expect(field().value).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Apagar nota' }))
    await waitFor(() => expect(screen.queryByTestId('game-note')).toBeNull())
  })
  it('se não der para guardar, diz e não perde o texto', async () => {
    core({}, { setGameNote: async () => { throw new Error('x') } })
    render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    await screen.findByRole('region', { name: 'Resumo da sessão' })
    type('Falta a chave')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível guardar')
    expect(field().value).toBe('Falta a chave')
  })
  it('com a opção desligada não pergunta', async () => {
    core({}, { getSessionRecap: async () => ({ ...recap, askNote: false }) })
    render(<SessionRecap profile={null} auto={false} onOpenGame={() => undefined} />)
    await screen.findByRole('region', { name: 'Resumo da sessão' })
    expect(screen.queryByRole('textbox')).toBeNull()
  })
  it('no Big Picture abre o teclado e não fecha a meio; Cancelar não guarda', async () => {
    const api = core()
    render(<SessionRecap profile={null} auto onOpenGame={() => undefined} />)
    const button = await screen.findByRole('button', { name: 'Escrever nota' })
    expect(document.activeElement).toBe(button)
    vi.useFakeTimers()
    fireEvent.click(button)
    expect(api.openSteamKeyboard).toHaveBeenCalled()
    expect(document.activeElement).toBe(field())
    type('Falta')
    act(() => { vi.advanceTimersByTime(RECAP_AUTO_MS * 3) })
    expect(screen.getByTestId('session-recap')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    act(() => { vi.advanceTimersByTime(RECAP_AUTO_MS + 10) })
    expect(screen.queryByTestId('session-recap')).toBeNull()
    expect(api.setGameNote).not.toHaveBeenCalled()
  })
})

describe('nota ao voltar', () => {
  const notes: GameNotes = { 1: { text: 'Falar com o ferreiro', at: 1000 } }
  it('está no destaque do Início', async () => {
    core(notes)
    render(<Hero slides={heroSlides([card({ id: 1, name: 'A' })], [])} onPlay={() => undefined} onOpenGame={() => undefined} onOpenNews={() => undefined} />)
    expect((await screen.findByTestId('game-note')).textContent).toContain('Falar com o ferreiro')
  })
  it('está no ecrã de partida', async () => {
    core(notes)
    const a: ActivityView = { id: 5, gameId: 1, gameName: 'A', steamAppId: null, coverUrl: null, platform: 'steam', kind: 'play', phase: 'a-iniciar', percent: null, bytesDone: null, bytesTotal: null }
    render(<LaunchStage activity={a} title="A abrir" origin={null} leaving={false} onClose={() => undefined} />)
    expect((await screen.findByTestId('game-note')).textContent).toContain('Falar com o ferreiro')
  })
  it('na página do jogo escreve-se, muda-se e apaga-se', async () => {
    const api = core({}, { getGame: async () => ({ ...game, id: 1 }) })
    render(<LaunchProvider><Game id={1} onBack={() => undefined} /></LaunchProvider>)
    const box = await screen.findByRole('region', { name: 'Onde fiquei' })
    await tick()
    fireEvent.click(within(box).getByRole('button', { name: 'Escrever nota' }))
    type('Capítulo 3')
    fireEvent.click(within(box).getByRole('button', { name: 'Guardar' }))
    expect((await within(box).findByTestId('game-note')).textContent).toContain('Capítulo 3')
    fireEvent.click(within(box).getByRole('button', { name: 'Mudar nota' }))
    expect(field().value).toBe('Capítulo 3')
    fireEvent.keyDown(field(), { key: 'Escape' })
    fireEvent.click(await within(box).findByRole('button', { name: 'Apagar nota' }))
    await waitFor(() => expect(within(box).queryByTestId('game-note')).toBeNull())
    expect(api.setGameNote).toHaveBeenCalledTimes(2)
  })
})

it('a opção está nas Definições', async () => {
  const api = core()
  render(<Settings initialTab="geral" />)
  fireEvent.click(await screen.findByRole('checkbox', { name: /Perguntar onde fiquei/ }))
  expect(api.setAskNote).toHaveBeenCalledWith(false)
})
