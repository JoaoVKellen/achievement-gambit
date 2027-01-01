// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { DEFAULT_PROFILE_CUSTOM } from '../../src/shared/profileCustom'
import { installFakeApi, profile } from './fakeApi'

describe('pet no perfil', () => {
  it('sem pet escolhido não há nada; na página só se escolhido para lá', async () => {
    installFakeApi()
    const { unmount } = render(<Profile />)
    await screen.findByRole('button', { name: 'Editar perfil' })
    expect(screen.queryByTestId('pet-pagina')).toBeNull()
    unmount()
    installFakeApi({ getProfile: vi.fn(async () => ({ ...profile, custom: { ...DEFAULT_PROFILE_CUSTOM, pet: 'kitsu' as const, petAt: 'cartao' as const } })) })
    const two = render(<Profile />)
    await screen.findByRole('button', { name: 'Editar perfil' })
    expect(screen.queryByTestId('pet-pagina')).toBeNull()
    two.unmount()
    installFakeApi({ getProfile: vi.fn(async () => ({ ...profile, custom: { ...DEFAULT_PROFILE_CUSTOM, pet: 'kitsu' as const } })) })
    render(<Profile />)
    expect(await screen.findByTestId('pet-pagina')).toBeTruthy()
  })
  it('no editor, um fechado diz o que falta e não se escolhe', async () => {
    const api = installFakeApi({ getProfile: vi.fn(async () => ({ ...profile, pets: profile.pets.map((u) => (u.pet === 'gelatina' ? { ...u, open: false, goals: [{ text: '10 conquistas no mesmo dia', now: 3, target: 10 }] } : u)) })) })
    render(<Profile />)
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Aspeto' }))
    const group = await screen.findByRole('radiogroup', { name: 'Pet do perfil' })
    expect((within(group).getByRole('radio', { name: 'Gelatina: 10 conquistas no mesmo dia: 3 de 10' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(within(group).getByRole('radio', { name: 'Ouro' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledWith(expect.objectContaining({ pet: 'ouro', petAt: 'pagina' })))
  })
})
