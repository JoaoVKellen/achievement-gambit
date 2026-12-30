// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { createRef, type MutableRefObject } from 'react'
import type { AccountView, SettingsView } from '../../src/shared/api'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { installFakeApi, profile, settings } from './fakeApi'

const ids = ['gog', 'epic', 'xbox', 'ubisoft', 'ea', 'rockstar', 'psn', 'nintendo'] as const
const off = (): AccountView[] => ids.map((id) => ({ id, status: 'desligado', userName: null, gameCount: null }))
const none: SettingsView = { ...settings, hasKey: false, steamName: null, steamFrom: null, steamStatus: 'sem-chave', accounts: off() }

function setup(s: SettingsView, over: Parameters<typeof installFakeApi>[0] = {}, theme: 'ourox' | 'bolso' = 'ourox') {
  const api = installFakeApi({
    getSettings: async () => ({ ...s, bigPicture: { ...s.bigPicture, theme } }),
    getHome: async () => ({ recentGames: [], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
    getLibrary: async () => [], ...over
  })
  const ref = createRef<((a: PadEvent) => void) | null>() as MutableRefObject<((a: PadEvent) => void) | null>
  ref.current = null
  render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} onExit={vi.fn()} /></LaunchProvider>)
  return { api, press: (...a: PadEvent[]) => a.forEach((x) => act(() => ref.current?.(x))) }
}
const current = (): string => document.querySelector('[role=dialog] [aria-current=true]')?.getAttribute('aria-label') ?? ''

describe('Ligar as lojas com o comando', () => {
  beforeEach(() => localStorage.clear())

  it.each(['ourox', 'bolso'] as const)('sem nada ligado, abre sozinho uma vez; Menu deixa para depois (%s)', async (theme) => {
    const { press } = setup(none, {}, theme)
    await screen.findByRole('dialog', { name: 'Liga as tuas lojas' })
    expect(screen.getByRole('button', { name: 'Steam: Falta a chave' })).toBeTruthy()
    press('menu')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(localStorage.getItem('ourox:bp-lojas')).toBe('visto')
  })

  it('com uma loja ligada, ou já visto, não aparece', async () => {
    setup({ ...none, accounts: off().map((a) => (a.id === 'gog' ? { ...a, status: 'ligado', userName: 'joao', gameCount: 3 } : a)) })
    await screen.findByTestId('big-picture')
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('escolhe a Epic, abre a página dentro da janela e diz como correu', async () => {
    let end: (r: { ok: boolean; name?: string }) => void = () => undefined
    const connectAccount = vi.fn(() => new Promise<{ ok: boolean; name?: string }>((r) => { end = r }))
    const { api, press } = setup(none, { connectAccount })
    await screen.findByRole('dialog', { name: 'Liga as tuas lojas' })
    press('right')
    expect(current()).toBe('Epic Games: Ligar')
    press('confirm')
    await screen.findByRole('dialog', { name: 'Ligar a Epic Games' })
    await waitFor(() => expect(connectAccount).toHaveBeenCalledWith('epic', expect.objectContaining({ width: expect.any(Number) })))
    press('confirm')
    expect(api.loginPad).toHaveBeenLastCalledWith({ kind: 'click' })
    press('back')
    expect(api.loginPad).toHaveBeenLastCalledWith({ kind: 'cancel' })
    await act(async () => end({ ok: true, name: 'joao' }))
    await screen.findByRole('dialog', { name: 'Liga as tuas lojas' })
    expect(screen.getByRole('status').textContent).toContain('Epic Games: ligado como joao')
  })

  it('a chave da Steam mostra os passos e guarda o que se escreve', async () => {
    const setSteamKey = vi.fn(async () => ({ ok: true, name: 'João' }))
    const { press } = setup(none, { setSteamKey })
    await screen.findByRole('dialog', { name: 'Liga as tuas lojas' })
    press('confirm')
    await screen.findByRole('dialog', { name: 'Chave da Steam' })
    const input = screen.getByLabelText('Chave da Steam', { selector: 'input' }) as HTMLInputElement
    const { fireEvent } = await import('@testing-library/react')
    fireEvent.change(input, { target: { value: 'A'.repeat(32) } })
    press('confirm')
    await waitFor(() => expect(setSteamKey).toHaveBeenCalledWith('A'.repeat(32)))
    await screen.findByRole('dialog', { name: 'Liga as tuas lojas' })
  })

  it('nas Definições, as contas expiradas vêm primeiro e abrem logo o login', async () => {
    const connectAccount = vi.fn(async () => ({ ok: false, error: 'cancelado' as const }))
    const { press } = setup({ ...none, hasKey: true, steamStatus: 'ok', steamName: 'João', accounts: off().map((a) => (a.id === 'xbox' ? { ...a, status: 'expirada' } : a.id === 'gog' ? { ...a, status: 'ligado', userName: 'joao', gameCount: 3 } : a)) }, { connectAccount })
    await screen.findByTestId('big-picture')
    press('nextTab', 'nextTab', 'nextTab', 'nextTab')
    await screen.findByRole('button', { name: 'Todas as lojas: 2 ligadas' })
    const rows = screen.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? '').filter((x) => /^(Steam|Xbox|GOG|Todas as lojas):/.test(x))
    expect(rows[0]).toBe('Xbox: Ligação expirada')
    act(() => screen.getByRole('button', { name: 'Xbox: Ligação expirada' }).click())
    await waitFor(() => expect(connectAccount).toHaveBeenCalledWith('xbox', expect.anything()))
  })
})
