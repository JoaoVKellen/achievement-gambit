// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { installFakeApi, settings } from './fakeApi'

describe('aparência', () => {
  it('abre no escuro com vidro e blocos por defeito, com a barra de título própria', async () => {
    installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(root.getAttribute('data-look')).toBe('vidro')
    expect(root.getAttribute('data-layout')).toBe('blocos')
    expect(screen.getByTestId('title-bar')).toBeTruthy()
  })
  it('segue a escolha guardada (claro, sólido, contínuo)', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, appearance: { mode: 'claro', look: 'solido', layout: 'continuo' } }) })
    render(<App />)
    const root = await screen.findByTestId('app-root')
    await waitFor(() => expect(root.getAttribute('data-theme')).toBe('light'))
    expect(root.getAttribute('data-look')).toBe('solido')
    expect(root.getAttribute('data-layout')).toBe('continuo')
  })
  it('a lua/sol da barra de título troca o tema e guarda', async () => {
    const api = installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    await screen.findByText('Boa', { exact: false })
    fireEvent.click(screen.getByRole('button', { name: 'Mudar para o tema claro' }))
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(api.setAppearance).toHaveBeenCalledWith({ mode: 'claro', look: 'vidro', layout: 'blocos' })
  })
  it('a barra lateral já não repete o logótipo e o nome da app', async () => {
    installFakeApi()
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    expect(nav.textContent).not.toContain('Achievement Gambit')
  })
})
