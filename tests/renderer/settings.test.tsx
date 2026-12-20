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

  it('Battle.net e Rockstar mostram a deteção automática e "Procurar agora" pede uma recolha', async () => {
    const refresh = vi.fn(async () => undefined)
    installFakeApi({
      refresh,
      getSettings: async () => ({ ...settings, autoDetected: [{ platform: 'battlenet', installed: 2 }, { platform: 'rockstar', installed: 0 }] })
    })
    render(<Settings />)
    expect(await screen.findByText('Deteção automática: 2 jogos instalados')).toBeTruthy()
    expect(screen.getByText('Deteção automática: nenhum jogo instalado encontrado')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: 'Procurar agora' })[0])
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
