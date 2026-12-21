// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { DiscordSection } from '../../src/renderer/src/screens/Settings'
import { discordView, installFakeApi } from './fakeApi'

describe('Amigos', () => {
  it('arruma os amigos em A jogar no Gambit, Online e Offline', async () => {
    installFakeApi()
    render(<Friends />)
    const playing = await screen.findByRole('region', { name: 'A jogar no Gambit' })
    expect(within(playing).getByText('Diogo')).toBeTruthy()
    expect(within(playing).getByText(/A jogar Peggle/)).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Online' })).getByText('Rita')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Offline' })).getByText('Tiago')).toBeTruthy()
  })

  it('os estados dos amigos atualizam-se sozinhos de 30 em 30 s', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const allOffline = discordView.friends.map((f) => ({ ...f, status: 'offline' as const, playing: null }))
      const getDiscord = vi.fn(async (): Promise<typeof discordView> => ({ ...discordView, friends: allOffline }))
      installFakeApi({ getDiscord })
      render(<Friends />)
      await screen.findByRole('region', { name: 'Offline' })
      expect(screen.queryByRole('region', { name: 'Online' })).toBeNull()
      getDiscord.mockImplementation(async () => discordView)
      await vi.advanceTimersByTimeAsync(30_000)
      const online = await screen.findByRole('region', { name: 'Online' })
      expect(within(online).getByText('Rita')).toBeTruthy()
    } finally {
      vi.useRealTimers()
    }
  })

  it('foto que não carrega mostra a inicial do nome, não o ícone partido', async () => {
    const friends = discordView.friends.map((f) => ({ ...f, avatarUrl: `https://cdn.discordapp.com/avatars/${f.id}/${'a'.repeat(32)}.png?size=128` }))
    installFakeApi({ getDiscord: vi.fn(async () => ({ ...discordView, friends })) })
    const { container } = render(<Friends />)
    const offline = await screen.findByRole('region', { name: 'Offline' })
    const img = offline.querySelector('img') as HTMLImageElement
    expect(img).toBeTruthy()
    fireEvent.error(img)
    await waitFor(() => expect(offline.querySelector('img')).toBeNull())
    expect(within(offline).getByText('T')).toBeTruthy()
    expect(container).toBeTruthy()
  })

  it('sem sessão mostra Entrar com o Discord; indisponível diz Em breve', async () => {
    const api = installFakeApi({ getDiscord: vi.fn(async () => ({ ...discordView, status: 'desligado' as const, me: null, friends: [] })) })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Entrar com o Discord' }))
    await waitFor(() => expect(api.discordConnect).toHaveBeenCalled())
  })

  it('indisponível diz Em breve e a razão', async () => {
    installFakeApi({ getDiscord: vi.fn(async () => ({ ...discordView, status: 'indisponivel' as const, detail: 'Falta a biblioteca do Discord nesta instalação.', me: null, friends: [] })) })
    render(<Friends />)
    expect(await screen.findByText(/Em breve\. Falta a biblioteca/)).toBeTruthy()
  })

  it('Conversar abre o chat e envia; erros vêm em português', async () => {
    const sendDiscordMessage = vi.fn()
      .mockResolvedValueOnce({ ok: true as const })
      .mockResolvedValueOnce({ ok: false as const, error: 'limite' as const })
    const api = installFakeApi({
      sendDiscordMessage,
      getDiscordChat: vi.fn(async () => [{ id: 'm1', mine: false, text: 'jogas?', at: 1 }])
    })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Conversar com Diogo' }))
    expect(await screen.findByText('jogas?')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Mensagem'), { target: { value: 'bora' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(sendDiscordMessage).toHaveBeenCalledWith('222222222222', 'bora'))
    await waitFor(() => expect((screen.getByLabelText('Mensagem') as HTMLInputElement).value).toBe(''))
    fireEvent.change(screen.getByLabelText('Mensagem'), { target: { value: 'outra' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect((await screen.findByRole('status')).textContent).toContain('limita')
    expect(api.getDiscordChat).toHaveBeenCalledWith('222222222222')
  })

  it('Ver perfil mostra o perfil Gambit, ou que ainda não tem o Gambit', async () => {
    installFakeApi({
      getFriendProfile: vi.fn(async (id: string) =>
        id === '222222222222'
          ? { discordId: id, discordName: 'Diogo', discordAvatarUrl: null, level: 9, title: 'Caçador', titleEffect: null, stats: { games: 12, hours: 300, achievements: 410, legendary: 2 }, favorite: { name: 'Peggle', steamAppId: 3480, hours: 50, pct: 90 }, showcase: [], playing: null, updatedAt: 0 }
          : null
      )
    })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    expect(await screen.findByText('Nível 9 · Caçador')).toBeTruthy()
    expect(screen.getByText('410')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ver perfil de Rita' }))
    expect(await screen.findByText(/Ainda não tem o Gambit/)).toBeTruthy()
  })
})

describe('Definições › Discord', () => {
  it('os interruptores guardam-se', async () => {
    const api = installFakeApi()
    render(<DiscordSection />)
    const box = await screen.findByRole('checkbox', { name: 'Partilhar o meu perfil Gambit com amigos' })
    expect((box as HTMLInputElement).checked).toBe(true)
    fireEvent.click(box)
    await waitFor(() => expect(api.setDiscordSettings).toHaveBeenCalledWith({ shareProfile: false }))
    expect(screen.getByText('Ligado como João')).toBeTruthy()
  })
})
