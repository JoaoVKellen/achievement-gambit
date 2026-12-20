// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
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
})
