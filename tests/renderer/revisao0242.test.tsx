// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { DEFAULT_PROFILE_CUSTOM, OPT_IN_SECTIONS, parseProfileCustom, type ProfileCustom } from '../../src/shared/profileCustom'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { ChatInput } from '../../src/renderer/src/components/OverlayWidgets'
import { OverlayView } from '../../src/renderer/src/Overlay'
import { PinnedView } from '../../src/renderer/src/Pinned'
import type { OverlayEvent } from '../../src/shared/api'
import { installFakeApi, profile } from './fakeApi'

const full = { hidden: [], optIn: [...OPT_IN_SECTIONS] }
it('os meus cinco: guardar um lugar não apaga o que se escreve no seguinte', async () => {
  let saved: ProfileCustom = { ...DEFAULT_PROFILE_CUSTOM, ...full } as ProfileCustom
  const subs = new Set<() => void>()
  installFakeApi({ getProfile: async () => ({ ...profile, level: 42, custom: saved }), onDataChanged: ((f: () => void) => { subs.add(f); return () => subs.delete(f) }) as any,
    setProfileCustom: vi.fn(async (c: ProfileCustom) => { saved = parseProfileCustom(JSON.stringify(c)) as any; subs.forEach((f) => f()) }) as any })
  render(<Profile />)
  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  const one = await screen.findByLabelText('Lugar 1'), two = screen.getByLabelText('Lugar 2')
  fireEvent.change(one, { target: { value: 'Hades' } }); fireEvent.blur(one)
  fireEvent.change(two, { target: { value: 'Cel' } })
  await act(async () => { await new Promise((r) => setTimeout(r, 700)) })
  expect(saved.topFive.items).toEqual(['Hades'])
  expect((screen.getByLabelText('Lugar 2') as HTMLInputElement).value).toBe('Cel')
})
it('Repor tudo deixa ficar os meus cinco, a música e a ordem da estante', async () => {
  const topFive = { title: 'x', items: ['Hades'] }
  const api = installFakeApi({ getProfile: async () => ({ ...profile, level: 42, custom: { ...DEFAULT_PROFILE_CUSTOM, ...full, topFive, shelf: [3] } as any }) })
  render(<Profile />)
  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  fireEvent.click(screen.getByRole('button', { name: 'Repor tudo' }))
  await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalled())
  expect(vi.mocked(api.setProfileCustom).mock.calls.at(-1)![0]).toMatchObject({ topFive, shelf: [3] })
})
it('chat do overlay: a mensagem que falhou não passa para outro amigo', async () => {
  let fail!: (v: string) => void
  const F = (): JSX.Element => { const [n, setN] = useState('A'); return <><button onClick={() => setN('A')}>A</button><button onClick={() => setN('B')}>B</button><ChatInput chat={{ discord: null, friend: { id: n, name: n } as any, pick() {}, msgs: [], reload() {}, send: () => new Promise((r) => { fail = r }) }} /></> }
  render(<F />)
  const box = (): HTMLInputElement => screen.getByLabelText('Mensagem') as HTMLInputElement
  fireEvent.change(box(), { target: { value: 'segredo para A' } }); fireEvent.submit(box().form!)
  await act(async () => undefined)
  fireEvent.click(screen.getByText('B'))
  await act(async () => { fail('falhou') })
  expect(box().placeholder).toContain('B'); expect(box().value).toBe('')
  // volta à conversa certa
  fireEvent.click(screen.getByText('A'))
  expect(box().value).toBe('segredo para A')
})
it('overlay: a conversa à vista fica dada como lida; escondido, não', async () => {
  const chat = async (): Promise<any> => [{ id: 'm1', mine: false, text: 'olá', at: 1 }]
  const api = installFakeApi({ getDiscordChat: chat })
  render(<OverlayView />)
  await waitFor(() => expect(api.markChatSeen).toHaveBeenCalledWith('222222222222'))
  const n = vi.mocked(api.markChatSeen).mock.calls.length
  const vis = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(api.markChatSeen).toHaveBeenCalledTimes(n)
  vis.mockRestore()
})
it('ilha: a mensagem lida no overlay não volta como nova, a de outro amigo sim', async () => {
  let emit!: (e: OverlayEvent) => void
  installFakeApi({ onOverlayEvent: (f) => { emit = f; return () => undefined }, getDiscordChat: async (id) => [{ id, mine: false, text: `texto de ${id}`, at: 1 }] })
  const { container } = render(<PinnedView />)
  await act(async () => { emit({ kind: 'message', friendId: '222222222222' }) })
  await waitFor(() => expect(container.textContent).toContain('texto de 222222222222'))
  await act(async () => { emit({ kind: 'message', friendId: '333333333333' }) })
  await act(async () => { emit({ kind: 'seen', friendId: '222222222222' }) })
  expect(container.textContent).not.toContain('texto de 222222222222')
  expect(container.textContent).toContain('texto de 333333333333')
})
