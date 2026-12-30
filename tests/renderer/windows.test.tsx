// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_WINDOWS } from '../../src/shared/windows'
import { App } from '../../src/renderer/src/App'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { Game } from '../../src/renderer/src/screens/Game'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { findSettings } from '../../src/renderer/src/settingsIndex'
import { applyTheme } from '../../src/shared/appStyle'
import type { OverlayEvent } from '../../src/shared/api'
import { QuickSearchView } from '../../src/renderer/src/QuickSearch'
import { card, game, installFakeApi, settings } from './fakeApi'

const WIN = { ...settings, windows: { ...DEFAULT_WINDOWS } }

describe('Definições › Windows', () => {
  it('na Steam Deck o separador não existe, nem na pesquisa', async () => {
    installFakeApi()
    render(<Settings initialTab="geral" />)
    await screen.findByRole('tab', { name: 'Geral' })
    expect(screen.queryByRole('tab', { name: 'Windows' })).toBeNull()
    expect(findSettings('menu iniciar', settings)).toEqual([])
  })
  it('cada opção liga e desliga', async () => {
    const api = installFakeApi({ getSettings: vi.fn(async () => WIN) })
    render(<Settings initialTab="windows" />)
    const flip = async (name: string, patch: object): Promise<void> => {
      fireEvent.click(await screen.findByRole('checkbox', { name }))
      await waitFor(() => expect(api.setWindows).toHaveBeenLastCalledWith(patch))
    }
    await flip('Jogos recentes no ícone do Ourox', { recent: false })
    await flip('Progresso e novidades na barra de tarefas', { progress: false })
    await flip('Claro ou escuro como o Windows', { theme: true })
    await flip('Cor de destaque do Windows', { accent: true })
    await flip('Abrir em Big Picture ao ligar o PC', { bigPicture: true })
    await flip('Abrir links do Ourox', { links: false })
    await flip('Procura rápida', { quick: false })
    fireEvent.click(screen.getByRole('combobox', { name: 'Jogos no menu Iniciar' }))
    fireEvent.click(screen.getByRole('option', { name: 'Todos os instalados' }))
    await waitFor(() => expect(api.setWindows).toHaveBeenLastCalledWith({ startMenu: 'todos' }))
  })
  it('se o Windows recusar, o interruptor volta atrás', async () => {
    installFakeApi({ getSettings: vi.fn(async () => WIN), setWindows: vi.fn(async () => { throw new Error('não') }) })
    render(<Settings initialTab="windows" />)
    const box = (await screen.findByRole('checkbox', { name: 'Cor de destaque do Windows' })) as HTMLInputElement
    fireEvent.click(box)
    await waitFor(() => expect(box.checked).toBe(false))
  })
  it('avisa quando outra app já usa as teclas da procura rápida', async () => {
    installFakeApi({ getSettings: vi.fn(async () => ({ ...WIN, quickTaken: true })) })
    render(<Settings initialTab="windows" />)
    expect(await screen.findByText(/Outra app já usa Ctrl\+Shift\+Espaço/)).toBeTruthy()
  })
  it('com um tema completo diz que o aspeto está em pausa', async () => {
    installFakeApi({ getSettings: vi.fn(async () => ({ ...WIN, windows: { ...DEFAULT_WINDOWS, theme: true }, appearance: applyTheme(settings.appearance, 'neon') })) })
    render(<Settings initialTab="windows" />)
    expect(await screen.findByText(/em pausa/)).toBeTruthy()
  })
})

describe('atalhos na página do jogo', () => {
  const open = (): void => { render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider }) }
  it('cria no ambiente de trabalho e põe no menu Iniciar', async () => {
    const api = installFakeApi({ getInStartMenu: vi.fn(async () => 'nao' as const) })
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Atalhos' }))
    fireEvent.click(screen.getByRole('button', { name: 'Criar atalho' }))
    expect(await screen.findByText('Atalho criado no ambiente de trabalho.')).toBeTruthy()
    expect(api.createDesktopShortcut).toHaveBeenCalledWith(1)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pôr no menu Iniciar' }))
    await waitFor(() => expect(api.setInStartMenu).toHaveBeenCalledWith(1, true))
  })
  it('na Steam Deck, ou com o jogo por instalar, não há atalhos', async () => {
    installFakeApi({ getInStartMenu: vi.fn(async () => null) })
    open()
    await screen.findByRole('heading', { name: game.name })
    expect(screen.queryByRole('button', { name: 'Atalhos' })).toBeNull()
  })
})

describe('Big Picture ao ligar o PC', () => {
  it('a janela abre logo em ecrã inteiro', async () => {
    window.history.replaceState(null, '', '/?grande=1')
    const api = installFakeApi()
    render(<App />)
    await waitFor(() => expect(api.setBigPicture).toHaveBeenCalledWith(true))
    window.history.replaceState(null, '', '/')
  })
})

describe('procura rápida', () => {
  const lib = [
    card({ id: 1, name: 'Hades', installed: true, lastPlayedAt: 50 }), card({ id: 2, name: 'Celeste', installed: false, lastPlayedAt: null }), card({ id: 3, name: 'Hollow Knight', installed: true, lastPlayedAt: 90 })
  ]
  const open = async (): Promise<{ api: ReturnType<typeof installFakeApi>; box: HTMLElement }> => {
    const api = installFakeApi({ getLibrary: vi.fn(async () => lib) })
    render(<QuickSearchView />)
    const box = await screen.findByRole('combobox', { name: 'Procurar um jogo' })
    await screen.findByRole('option', { name: /Hollow Knight/ })
    return { api, box }
  }
  it('abre com os recentes e Enter joga o que está escolhido', async () => {
    const { api, box } = await open()
    expect(screen.getAllByRole('option').map((o) => o.getAttribute('aria-label'))).toEqual(['Hollow Knight, Jogar', 'Hades, Jogar'])
    fireEvent.keyDown(box, { key: 'ArrowDown' })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(api.quickOpen).toHaveBeenCalledWith(1, 'jogar')
  })
  it('um jogo por instalar abre a página, e Ctrl+Enter abre-a sempre', async () => {
    const { api, box } = await open()
    fireEvent.change(box, { target: { value: 'cel' } })
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(api.quickOpen).toHaveBeenLastCalledWith(2, 'pagina')
    fireEvent.change(box, { target: { value: 'had' } })
    fireEvent.keyDown(box, { key: 'Enter', ctrlKey: true })
    expect(api.quickOpen).toHaveBeenLastCalledWith(1, 'pagina')
  })
  it('um jogo sem imagem mostra a inicial, e não o nome cortado', async () => {
    const sem = card({ id: 9, name: 'Jogo de Teste', installed: true, lastPlayedAt: 1, steamAppId: null, coverUrl: null })
    installFakeApi({ getLibrary: vi.fn(async () => [sem]) })
    render(<QuickSearchView />)
    await screen.findByRole('option', { name: /Jogo de Teste/ })
    expect(screen.getByTestId('thumb-initial').textContent).toBe('J')
  })
  it('sem resultados diz, e Enter não faz nada', async () => {
    const { api, box } = await open()
    fireEvent.change(box, { target: { value: 'zzz' } })
    expect(screen.getByText('Nenhum jogo teu com esse nome.')).toBeTruthy()
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(api.quickOpen).not.toHaveBeenCalled()
  })
})

describe('links', () => {
  it('copia o link do jogo', async () => {
    const writeText = vi.fn(async () => undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    installFakeApi({ getShareLink: vi.fn(async () => 'https://x.dev/abrir/#jogo/570') })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Copiar link' }))
    expect(await screen.findByRole('button', { name: 'Link copiado' })).toBeTruthy()
    expect(writeText).toHaveBeenCalledWith('https://x.dev/abrir/#jogo/570')
  })
  it('sem link possível não há botão', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByRole('heading', { name: game.name })
    expect(screen.queryByRole('button', { name: 'Copiar link' })).toBeNull()
  })
  const arrive = async (e: OverlayEvent, over = {}): Promise<ReturnType<typeof installFakeApi>> => {
    let send: (e: OverlayEvent) => void = () => undefined
    const api = installFakeApi({ ...over, onOverlayEvent: (cb: (e: OverlayEvent) => void) => { send = cb; return () => undefined } })
    render(<App />)
    await screen.findByTestId('app-root')
    await waitFor(() => expect(api.getSettings).toHaveBeenCalled())
    send(e)
    return api
  }
  it('um jogo que não é meu abre na Loja, com o nome verdadeiro', async () => {
    const api = await arrive({ kind: 'open-store', appId: 1145360 }, { getStoreGame: vi.fn(async () => ({ name: 'Hades', details: null, libraryGameId: null, wishlistId: null })) })
    expect(await screen.findByTestId('store-game')).toBeTruthy()
    await waitFor(() => expect(api.getStoreGame).toHaveBeenLastCalledWith({ appId: 1145360, title: 'Hades' }))
  })
  it('o perfil de quem não é amigo não abre e diz porquê', async () => {
    const api = await arrive({ kind: 'open-friend', id: '999999999999999999' })
    expect(await screen.findByText(/ainda não são amigos no Discord/)).toBeTruthy()
    expect(api.getFriendPage).not.toHaveBeenCalled()
  })
})
