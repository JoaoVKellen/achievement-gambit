// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { installFakeApi, mockSystemDark, settings } from './fakeApi'

describe('tema', () => {
  it('segue o sistema quando a definição é "sistema"', async () => {
    mockSystemDark(true)
    installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    expect(root.getAttribute('data-theme')).toBe('dark')
  })
  it('segue a escolha guardada quando é "claro"', async () => {
    mockSystemDark(true)
    installFakeApi({ getSettings: async () => ({ ...settings, theme: 'claro' }) })
    render(<App />)
    const root = await screen.findByTestId('app-root')
    await screen.findByText('Boa', { exact: false })
    expect(root.getAttribute('data-theme')).toBe('light')
  })
})
