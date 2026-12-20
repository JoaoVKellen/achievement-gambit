// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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
