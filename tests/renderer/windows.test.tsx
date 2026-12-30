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
import { game, installFakeApi, settings } from './fakeApi'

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
