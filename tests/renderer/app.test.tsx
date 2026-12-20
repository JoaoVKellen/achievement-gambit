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
    installFakeApi({ getSettings: async () => ({ ...settings, appearance: { mode: 'claro', look: 'solido', layout: 'continuo', darkTone: 'grafite', lightTone: 'nevoa' } }) })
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
    expect(api.setAppearance).toHaveBeenCalledWith({ mode: 'claro', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa' })
  })
  it('a barra lateral já não repete o logótipo e o nome da app', async () => {
    installFakeApi()
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    expect(nav.textContent).not.toContain('Achievement Gambit')
  })
  it('em Definições escolhe-se o tom do escuro e do claro; o claro passa a ativo', async () => {
    const api = installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    const dark = await screen.findByRole('radiogroup', { name: 'Tons do escuro' })
    expect(dark.querySelectorAll('[role=radio]').length).toBe(5)
    expect(screen.getByRole('radio', { name: 'Tons do escuro: Grafite' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Tons do escuro: Ardósia' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith({ mode: 'escuro', look: 'vidro', layout: 'blocos', darkTone: 'ardosia', lightTone: 'nevoa' })
    fireEvent.click(screen.getByRole('radio', { name: 'Tons do claro: Pedra' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith({ mode: 'claro', look: 'vidro', layout: 'blocos', darkTone: 'ardosia', lightTone: 'pedra' })
    expect(root.getAttribute('data-theme')).toBe('light')
  })
  it('Ctrl+K põe o cursor na pesquisa da barra de título', async () => {
    installFakeApi()
    render(<App />)
    const box = await screen.findByRole('searchbox', { name: 'Procurar jogos' })
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(document.activeElement).toBe(box)
  })
})
