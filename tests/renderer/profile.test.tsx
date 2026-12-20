// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { installFakeApi, profile } from './fakeApi'

describe('Profile', () => {
  it('só deixa destacar distintivos com grau e grava a escolha e o título', async () => {
    const api = installFakeApi({
      getProfile: async () => ({
        ...profile,
        availableTitles: ['Completista', 'Caçador'],
        badges: [
          { id: 'a', name: 'Completista', tier: 2, progress: { current: 5, next: 10 } },
          { id: 'b', name: 'Explorador', tier: 0, progress: { current: 0, next: 1 } }
        ]
      })
    })
    render(<Profile />)
    expect(await screen.findByRole('checkbox', { name: 'Completista' })).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Explorador' })).toBeNull()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Completista' }))
    expect(api.setFeaturedBadges).toHaveBeenCalledWith(['a'])
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Caçador' } })
    expect(api.setTitle).toHaveBeenCalledWith('Caçador')
  })
})

describe('Profile com refresco', () => {
  it('depois de escolher o título, o cabeçalho e a barra lateral mostram-no', async () => {
    const { App } = await import('../../src/renderer/src/App')
    const { mockSystemDark } = await import('./fakeApi')
    mockSystemDark(false)
    let title: string | null = 'Completista'
    let emit: () => void = () => undefined
    installFakeApi({
      getProfile: async () => ({ ...profile, title, availableTitles: ['Completista', 'Caçador'] }),
      setTitle: async (t) => { title = t; emit() },
      onDataChanged: (cb) => { const prev = emit; emit = () => { prev(); cb() }; return () => undefined }
    })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir perfil' }))
    const select = await screen.findByLabelText('Título')
    fireEvent.change(select, { target: { value: 'Caçador' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir perfil' }).textContent).toContain('Nível 12 · Caçador'))
    expect(screen.getByRole('heading', { level: 1 }).parentElement?.textContent).toContain('Caçador · Nível 12')
  })

  it('se guardar falhar, reverte a escolha e mostra mensagem', async () => {
    installFakeApi({
      getProfile: async () => ({ ...profile, availableTitles: ['Completista', 'Caçador'] }),
      setTitle: async () => { throw new Error('x') }
    })
    render(<Profile />)
    const select = (await screen.findByLabelText('Título')) as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'Caçador' } })
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Não foi possível guardar o título.'))
    expect(select.value).toBe('Completista')
  })
})
