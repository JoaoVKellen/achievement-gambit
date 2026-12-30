// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { SKIN_CSS } from '../../src/renderer/src/skins'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { applyTheme, themeCode } from '../../src/shared/appStyle'
import { cleanFriendPage } from '../../src/shared/friendPage'
import type { FriendProfile } from '../../src/shared/api'
import { settings, installFakeApi } from './fakeApi'

const profile = { level: 30, title: 'Guardião', titleEffect: null, stats: { games: 10, hours: 20, achievements: 30, legendary: 1 }, favorite: null, showcase: [], playing: null, discordAvatarUrl: null } as unknown as FriendProfile
const open = async (theme?: string): Promise<{ root: HTMLElement; friend: HTMLElement }> => {
  installFakeApi({
    getSettings: vi.fn(async () => ({ ...settings, appearance: applyTheme(DEFAULT_APPEARANCE, 'grimorio') })),
    getFriendProfile: vi.fn(async () => profile),
    getFriendPage: vi.fn(async () => cleanFriendPage({ name: 'Dikatra', custom: { accent: 'verde' }, theme }))
  })
  render(<App />)
  fireEvent.click(within(await screen.findByTestId('skin-menu')).getByRole('button', { name: 'Amigos' }))
  fireEvent.click((await screen.findAllByRole('button', { name: /Ver perfil de/ }))[0])
  return { friend: await screen.findByTestId('friend-look'), root: screen.getByTestId('app-root') }
}

describe('perfil de um amigo com o tema dele', () => {
  it('só o perfil muda de tema; o menu e a janela ficam com o de quem vê', async () => {
    const { root, friend } = await open(themeCode(applyTheme(DEFAULT_APPEARANCE, 'cassete')))
    expect(friend.dataset).toMatchObject({ skin: 'cassete', border: 'cassete', font: 'video', theme: 'dark' })
    expect(root.dataset).toMatchObject({ skin: 'grimorio', border: 'nenhuma', font: 'gotica', theme: 'light' })
    expect(friend.contains(screen.getByTestId('skin-menu'))).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: '← Amigos' }))
    await waitFor(() => expect(screen.queryByTestId('friend-look')).toBeNull())
    expect(root.dataset.skin).toBe('grimorio')
  })

  it('sem código (versão anterior) usa o aspeto de origem e não o de quem vê', async () => {
    const { friend } = await open()
    expect(friend.dataset).toMatchObject({ border: 'nenhuma', font: 'atual', theme: 'dark' })
    expect(friend.dataset.skin).toBeUndefined()
  })

  it('o CSS dos temas não passa de uma raiz para a que está dentro dela', () => {
    expect(SKIN_CSS.startsWith('@scope (.ag-root) to (.ag-root){')).toBe(true)
    expect(SKIN_CSS.slice(32)).not.toContain('.ag-root')
  })
})
