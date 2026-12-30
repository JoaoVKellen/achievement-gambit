// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import type { PlatformLabelChoice } from '../../src/shared/api'
import { PLATFORM_ICON_PATHS, PlatformLabel, PlatformLabelContext } from '../../src/renderer/src/components/PlatformLabel'
import { Library } from '../../src/renderer/src/screens/Library'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { installFakeApi } from './fakeApi'

const only = (mode: PlatformLabelChoice) => ({ children }: { children: ReactNode }) => (
  <PlatformLabelContext.Provider value={mode}>{children}</PlatformLabelContext.Provider>
)
const withMode = (mode: PlatformLabelChoice) => ({ children }: { children: ReactNode }) => (
  <PlatformLabelContext.Provider value={mode}><LaunchProvider>{children}</LaunchProvider></PlatformLabelContext.Provider>
)

describe('lojas com nome, ícone e nome, ou só ícone', () => {
  it('todas as lojas têm ícone', () => {
    for (const d of Object.values(PLATFORM_ICON_PATHS)) expect(d).toMatch(/^M[\d.]/)
  })

  it('Nome: só o texto, sem ícone', () => {
    const { container } = render(<PlatformLabel p="epic" />, { wrapper: only('nome') })
    expect(container.textContent).toBe('Epic Games')
    expect(container.querySelector('svg')).toBeNull()
  })

  it('Ícone e nome: ícone decorativo ao lado do nome', () => {
    const { container } = render(<PlatformLabel p="gog" short prefix="+ " />, { wrapper: only('ambos') })
    expect(container.textContent).toBe('+ GOG')
    expect(container.querySelector('svg[data-platform-icon="gog"]')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('Só ícone: o nome fica para leitores de ecrã e como dica', () => {
    render(<PlatformLabel p="steam" />, { wrapper: only('icone') })
    const img = screen.getByRole('img', { name: 'Steam' })
    expect(img.getAttribute('data-platform-icon')).toBe('steam')
    expect(img.closest('[title]')?.getAttribute('title')).toBe('Steam')
  })

  it('os filtros da biblioteca seguem a escolha e continuam a ter o nome', async () => {
    const { card } = await import('./fakeApi')
    installFakeApi({ getLibrary: vi.fn(async () => [card({ id: 1, name: 'Portal', platforms: ['steam'] })]) })
    render(<Library onOpenGame={() => undefined} />, { wrapper: withMode('icone') })
    const group = await screen.findByRole('group', { name: 'Filtrar por loja' })
    const steam = within(group).getByRole('button', { name: 'Steam' })
    expect(steam.querySelector('svg[data-platform-icon="steam"]')).not.toBeNull()
    expect(within(group).getByRole('button', { name: 'Todas' }).textContent).toBe('Todas')
    fireEvent.click(steam)
    expect(steam.getAttribute('aria-pressed')).toBe('true')
  })

  it('Definições › Aparência guarda a escolha e mostra o exemplo', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="aparencia" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Início e Biblioteca' }))
    expect(screen.getByTestId('platform-label-preview').querySelector('svg')).toBeNull()
    fireEvent.click(screen.getByRole('combobox', { name: 'Lojas' }))
    fireEvent.click(screen.getByRole('option', { name: 'Só ícone' }))
    await waitFor(() => expect(api.setAppearance).toHaveBeenCalledWith(expect.objectContaining({ platformLabels: 'icone' })))
  })
})
