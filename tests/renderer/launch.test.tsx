// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ActivityView, GameView } from '../../src/shared/api'
import { LaunchProvider, activityText, launchChoices, pickPlatform } from '../../src/renderer/src/launch'
import { Game } from '../../src/renderer/src/screens/Game'
import { game, installFakeApi } from './fakeApi'

const two: GameView = { ...game, platforms: ['steam', 'epic'], installedPlatforms: ['steam', 'epic'] }

describe('pickPlatform', () => {
  it('uma loja: usa-a; várias: pergunta; lembrada: usa-a', () => {
    expect(pickPlatform(game, 'play')).toBe('steam')
    expect(pickPlatform(two, 'play')).toBe('perguntar')
    expect(pickPlatform({ ...two, chosenPlatform: 'epic' }, 'play')).toBe('epic')
  })
  it('jogar só pergunta entre as lojas onde está instalado', () => {
    const g = { ...two, installedPlatforms: ['epic' as const] }
    expect(pickPlatform(g, 'play')).toBe('epic')
    expect(launchChoices(g, 'install')).toEqual(['steam', 'epic'])
  })
  it('instalar ignora executáveis próprios', () => {
    expect(launchChoices({ ...game, installed: false, platforms: ['native'], installedPlatforms: [] }, 'install')).toEqual([])
  })
})

describe('Escolha da loja', () => {
  it('jogo em duas lojas: pergunta, e a escolha arranca nessa loja', async () => {
    const api = installFakeApi({ getGame: async () => two })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: /^Jogar$/ }))
    const dialog = await screen.findByRole('dialog', { name: /Escolher a loja/ })
    expect(dialog.textContent).toContain('Onde queres jogar?')
    fireEvent.click(screen.getByRole('button', { name: /Epic Games/ }))
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'epic'))
    expect(api.setChosenPlatform).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('"Lembrar a escolha" guarda a loja', async () => {
    const api = installFakeApi({ getGame: async () => two })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: /^Jogar$/ }))
    fireEvent.click(await screen.findByRole('checkbox', { name: /Lembrar a escolha/ }))
    fireEvent.click(screen.getByRole('button', { name: /Steam/ }))
    await waitFor(() => expect(api.setChosenPlatform).toHaveBeenCalledWith(1, 'steam'))
    expect(api.play).toHaveBeenCalledWith(1, 'steam')
  })

  it('com loja lembrada não pergunta, e "Perguntar sempre" esquece-a', async () => {
    const api = installFakeApi({ getGame: async () => ({ ...two, chosenPlatform: 'epic' }) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: /^Jogar$/ }))
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'epic'))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Jogar na Steam' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Perguntar sempre' }))
    await waitFor(() => expect(api.setChosenPlatform).toHaveBeenCalledWith(1, null))
  })

  it('Cancelar fecha sem arrancar', async () => {
    const api = installFakeApi({ getGame: async () => ({ ...two, installed: false, installedPlatforms: [] }) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Instalar' }))
    expect((await screen.findByRole('dialog')).textContent).toContain('Onde queres instalar?')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.install).not.toHaveBeenCalled()
  })
})

const act = (p: Partial<ActivityView>): ActivityView => ({
  id: 1, gameId: 1, gameName: 'Hades', steamAppId: null, coverUrl: null, platform: 'steam', kind: 'install',
  phase: 'a-instalar', percent: null, bytesDone: null, bytesTotal: null, ...p
})

describe('Pop-up de instalar e jogar', () => {
  it('textos de cada fase', () => {
    expect(activityText(act({ phase: 'a-abrir' })).detail).toContain('Confirma a instalação')
    expect(activityText(act({ percent: 42, bytesDone: 3 * 1024 ** 3, bytesTotal: 7.1 * 1024 ** 3 })).detail).toBe('42% · 3,0 GB de 7,1 GB')
    expect(activityText(act({ platform: 'epic' })).title).toBe('A instalar na Epic…')
    expect(activityText(act({ kind: 'play', phase: 'a-iniciar' })).title).toBe('A iniciar pela Steam…')
    expect(activityText(act({ kind: 'play', phase: 'sem-sinal' })).title).toBe('A Steam não abriu o jogo')
    // o caso do Peggle: a EA recusa quando a conta não tem o jogo ou o EA Play acabou
    const ea = activityText(act({ kind: 'play', phase: 'sem-sinal', platform: 'ea' }))
    expect(ea.title).toBe('A EA não abriu o jogo')
    expect(ea.detail).toBe('Confirma que entraste na EA app com a conta que tem o jogo. Se veio do EA Play, a subscrição tem de estar ativa. Se a loja estiver a atualizar, espera um pouco.')
    expect(activityText(act({ kind: 'play', phase: 'sem-sinal', platform: 'native' })).detail).toMatch(/Em Opções do jogo podes escolher outro/)
  })

  it('mostra as atividades do núcleo, com barra de progresso, e fechar avisa o núcleo', async () => {
    const api = installFakeApi({ getActivities: vi.fn(async () => [act({ percent: 30 })]) })
    render(<LaunchProvider><div /></LaunchProvider>)
    const card = await screen.findByRole('status', { name: /A instalar na Steam… Hades/ })
    expect(card.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('30')
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    await waitFor(() => expect(api.dismissActivity).toHaveBeenCalledWith(1))
  })

  it('instalado: botão Jogar arranca nessa loja', async () => {
    const api = installFakeApi({ getActivities: vi.fn(async () => [act({ phase: 'instalado', platform: 'epic' })]) })
    render(<LaunchProvider><div /></LaunchProvider>)
    fireEvent.click(await screen.findByRole('button', { name: 'Jogar' }))
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'epic'))
  })
})
