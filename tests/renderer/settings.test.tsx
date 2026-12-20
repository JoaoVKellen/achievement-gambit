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
})
