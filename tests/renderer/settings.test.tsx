// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { installFakeApi, settings } from './fakeApi'

describe('Settings', () => {
  it('perfil privado mostra o passo para tornar os detalhes de jogo públicos', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, steamStatus: 'perfil-privado' }) })
    render(<Settings />)
    expect(
      await screen.findByText(/Perfil Steam › Editar perfil › Privacidade › Detalhes de jogo: Público/)
    ).toBeTruthy()
  })

  it('Atualizar chama refresh, fica desativado com texto de espera e volta ao fim', async () => {
    let done!: () => void
    const refresh = vi.fn(() => new Promise<void>((r) => (done = r)))
    installFakeApi({ refresh })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    const busy = (await screen.findByRole('button', { name: 'A atualizar…' })) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    fireEvent.click(busy)
    expect(refresh).toHaveBeenCalledTimes(1)
    done()
    await waitFor(() => expect((screen.getByRole('button', { name: 'Atualizar' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('Procurar atualizações: diz quando já está na versão mais recente', async () => {
    const checkForUpdates = vi.fn(async () => ({ status: 'latest' as const }))
    installFakeApi({ checkForUpdates })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    expect(await screen.findByText('Já tens a versão mais recente.')).toBeTruthy()
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
  })

  it('Procurar atualizações: com versão nova avisa que descarrega e instala sozinha', async () => {
    let done!: (v: { status: 'downloading'; version: string }) => void
    const checkForUpdates = vi.fn(() => new Promise<{ status: 'downloading'; version: string }>((r) => (done = r)))
    installFakeApi({ checkForUpdates })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    const busy = (await screen.findByRole('button', { name: 'A procurar…' })) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    done({ status: 'downloading', version: '0.6.0' })
    expect(await screen.findByText(/Encontrei a versão 0\.6\.0\. Está a descarregar/)).toBeTruthy()
  })

  it('Procurar atualizações na versão Portátil aponta para a página de transferências', async () => {
    installFakeApi({ checkForUpdates: async () => ({ status: 'unavailable' as const, reason: 'portable' as const }) })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    const link = (await screen.findByRole('link', { name: 'github.com › Releases' })) as HTMLAnchorElement
    expect(link.href).toBe('https://github.com/JoaoVKellen/achievement-gambit/releases/latest')
  })

  it('Battle.net mostra a deteção automática e "Procurar agora" pede uma recolha', async () => {
    const refresh = vi.fn(async () => undefined)
    installFakeApi({
      refresh,
      getSettings: async () => ({ ...settings, autoDetected: [{ platform: 'battlenet', installed: 2 }] })
    })
    render(<Settings />)
    expect(await screen.findByText('Deteção automática: 2 jogos instalados')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Procurar agora' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })
  it('Pastas de jogos: mostra as encontradas sozinhas, junta e tira pastas', async () => {
    const addGameFolder = vi.fn(async () => 'E:\\Jogos antigos')
    const removeGameFolder = vi.fn(async () => undefined)
    installFakeApi({
      addGameFolder,
      removeGameFolder,
      getSettings: async () => ({ ...settings, gameFolders: { auto: ['D:\\Games'], custom: ['E:\\Jogos antigos'] } })
    })
    render(<Settings />)
    const list = await screen.findByRole('list', { name: 'Pastas de jogos' })
    expect(list.textContent).toContain('D:\\Games')
    expect(list.textContent).toContain('Encontrada sozinha')
    expect(screen.queryByRole('button', { name: 'Tirar D:\\Games' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar E:\\Jogos antigos' }))
    expect(removeGameFolder).toHaveBeenCalledWith('E:\\Jogos antigos')
    fireEvent.click(screen.getByRole('button', { name: 'Juntar pasta' }))
    await waitFor(() => expect(addGameFolder).toHaveBeenCalledTimes(1))
  })
})

describe('Notificações', () => {
  it('liga/desliga, escolhe a posição e envia a notificação de teste', async () => {
    const api = installFakeApi()
    render(<Settings />)
    const box = await screen.findByRole('checkbox', { name: /pop-up quando desbloqueio/ })
    expect((box as HTMLInputElement).checked).toBe(true)
    expect(screen.getByRole('radio', { name: 'Em baixo, à direita' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Em cima, ao centro' }))
    await waitFor(() => expect(api.setNotifications).toHaveBeenCalledWith({ enabled: true, position: 'superior-centro' }))
    expect(screen.getByText('Em cima, ao centro', { selector: 'strong' })).toBeTruthy()
    fireEvent.click(box)
    await waitFor(() => expect(api.setNotifications).toHaveBeenLastCalledWith({ enabled: false, position: 'superior-centro' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar notificação de teste' }))
    expect(api.testNotification).toHaveBeenCalled()
    expect(screen.getByText('Enviada. Olha para o canto escolhido.')).toBeTruthy()
  })
})
