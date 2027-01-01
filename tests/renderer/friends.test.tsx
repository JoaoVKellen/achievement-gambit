// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { DiscordSection } from '../../src/renderer/src/screens/DiscordSettings'
import { discordView, installFakeApi } from './fakeApi'
import { cleanBlocks, factKey, type ProfileBlock } from '../../src/shared/profileBlocks'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { INVITE_TEXT } from '../../src/renderer/src/screens/FriendProfile'

describe('Amigos', () => {
  it('arruma os amigos em A jogar no Ourox, Online e Offline', async () => {
    installFakeApi()
    render(<Friends />)
    const playing = await screen.findByRole('region', { name: 'A jogar no Ourox' })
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

  const diogoProfile = (id: string) =>
    id === '222222222222'
      ? { discordId: id, discordName: 'Diogo', discordAvatarUrl: null, level: 9, title: 'Caçador', titleEffect: null, stats: { games: 12, hours: 300, achievements: 410, legendary: 2 }, favorite: { name: 'Peggle', steamAppId: 3480, hours: 50, pct: 90 }, showcase: [], playing: null, updatedAt: 0 }
      : null

  it('Ver perfil abre o perfil inteiro do amigo, com o aspeto dele', async () => {
    const page = cleanFriendPage({
      name: 'Dikatra', emblem: 'coroa', tags: ['bronze-folha'], xpIntoLevel: 770, xpForNext: 5500, linked: ['steam', 'epic'],
      custom: { accent: 'verde', background: 'liso', hidden: ['mapa'], optIn: ['cinco'], entrance: 'portal', material: 'metal', topFive: { title: '', items: ['Peggle'] }, stickers: [{ key: 'coroa', x: 50, y: 50 }] },
      page: { bio: 'Só jogos antigos', numbers: { games: 12, achievements: 410 }, favorite: { id: 1, name: 'Peggle', steamAppId: 3480 } }
    })
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)), getFriendPage: vi.fn(async () => page) })
    const { container } = render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    const prof = await screen.findByRole('region', { name: 'Perfil de Dikatra' })
    expect(within(prof).getByRole('heading', { name: 'Dikatra' })).toBeTruthy()
    expect(within(prof).getByText('Só jogos antigos')).toBeTruthy()
    expect(within(prof).getByText('Nível 9')).toBeTruthy()
    expect(within(prof).getByText(/770 \/ 5\.500 XP/)).toBeTruthy()
    expect(container.querySelector('[data-section="numeros"]')).toBeTruthy()
    expect(container.querySelector('[data-section="mapa"]')).toBeNull()
    // o que o amigo escolheu também se vê: entrada, material, autocolantes e secções novas
    expect(screen.getByTestId('entrada').dataset.kind).toBe('portal')
    expect(container.querySelector('[data-material=metal]')).toBeTruthy()
    expect(within(prof).getByRole('img', { name: 'Autocolante Coroa' })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Os meus cinco' })).getByText('Peggle')).toBeTruthy()
    // só para ver: nada de editar
    expect(screen.queryByRole('button', { name: 'Editar perfil' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '← Amigos' }))
    expect(await screen.findByRole('region', { name: 'Online' })).toBeTruthy()
  })

  it('um amigo com o perfil por blocos: a grelha dele, com os números que ele enviou e sem nada para editar', async () => {
    const mine = cleanBlocks([{ kind: 'horas', period: 'mes' }, { kind: 'jogo', form: 'frase', x: 3 }]) as ProfileBlock[]
    const page = cleanFriendPage({
      name: 'Dikatra', page: { bio: '' }, custom: { layout: 'blocos', blocks: mine },
      blocks: { [factKey(mine[0])]: { value: 31 }, [factKey(mine[1])]: { game: { id: 1, name: 'Peggle', hoursPlayed: 9 } } }
    })
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)), getFriendPage: vi.fn(async () => page) })
    const { container } = render(<Friends openId="222222222222" />)
    expect((await screen.findByRole('region', { name: 'Horas jogadas' })).textContent).toContain('31horas, nos últimos 30 dias')
    expect(screen.getByRole('region', { name: 'Um jogo' }).textContent).toContain('9 horas em Peggle')
    expect(container.querySelector('[data-section="numeros"]')).toBeNull()
    expect(container.querySelector('.bk-pull, .bk[tabindex]')).toBeNull()
  })

  it('um amigo com casa do pet: vê-se com os cenários dele, e posso chamar o pet', async () => {
    const mine = cleanBlocks([{ kind: 'casa', rooms: { dormir: 'vulcao' } }]) as ProfileBlock[]
    const page = cleanFriendPage({ name: 'Dikatra', page: { bio: '' }, custom: { layout: 'blocos', blocks: mine, pet: 'fenix', petAt: 'pagina' }, blocks: {} })
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)), getFriendPage: vi.fn(async () => page) })
    const { container } = render(<Friends openId="222222222222" />)
    expect(await screen.findByRole('button', { name: 'Fénix: tomar banho' })).toBeTruthy()
    expect(container.querySelector('.ph-room img')?.getAttribute('src')).toContain('vulcao')
    expect(screen.getByTestId('pet-pagina')).toBeTruthy()
  })

  it('com o perfil aberto, o que o amigo muda aparece no sítio, sem voltar a carregar', async () => {
    let changed: () => void = () => undefined
    let pageAt = 1
    const refreshFriends = vi.fn(async () => undefined)
    const getFriendPage = vi.fn(async () => cleanFriendPage({ name: pageAt === 1 ? 'Dikatra' : 'Dikatra Novo', page: {} }))
    installFakeApi({
      getFriendProfile: vi.fn(async (id: string) => ({ ...diogoProfile(id)!, pageAt })), getFriendPage, refreshFriends,
      onDataChanged: vi.fn((cb: () => void) => { const before = changed; changed = () => { before(); cb() }; return () => undefined })
    })
    render(<Friends openId="222222222222" />)
    await screen.findByRole('region', { name: 'Perfil de Dikatra' })
    expect(refreshFriends).toHaveBeenCalled()
    // um aviso que não é dele não volta a pedir a página
    await act(async () => changed())
    expect(getFriendPage).toHaveBeenCalledTimes(1)
    pageAt = 2
    act(() => changed())
    expect(screen.queryByText('A carregar o perfil…')).toBeNull()
    expect(await screen.findByRole('region', { name: 'Perfil de Dikatra Novo' })).toBeTruthy()
    expect(getFriendPage).toHaveBeenCalledTimes(2)
  })

  it('na app, o fundo e a cor do perfil são os do amigo, e saem ao voltar', async () => {
    const gif = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
    const page = cleanFriendPage({
      name: 'Dikatra', custom: { accent: '#FF0000', background: 'banner', blur: 7, frame: 'cor' }, banner: { kind: 'file', url: gif }, page: {}
    })
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)), getFriendPage: vi.fn(async () => page) })
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    fireEvent.click(within(nav).getByRole('button', { name: /Amigos/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    await screen.findByRole('region', { name: 'Perfil de Dikatra' })
    await waitFor(() => expect(screen.getByTestId('ambient-art').style.backgroundImage).toContain(gif))
    expect(screen.getByTestId('ambient-art').style.filter).toContain('7px')
    expect(screen.getByTestId('profile-banner').querySelector('img')?.src).toBe(gif)
    fireEvent.click(screen.getByRole('button', { name: '← Amigos' }))
    await waitFor(() => expect(screen.queryByTestId('ambient-art')?.style.backgroundImage ?? '').not.toContain(gif))
  })

  it('amigo com uma versão antiga: o resumo e o aviso', async () => {
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)) })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    expect(await screen.findByText('Nível 9 · Caçador')).toBeTruthy()
    expect(screen.getByText('410')).toBeTruthy()
    expect(screen.getByText(/versão antiga do Ourox/)).toBeTruthy()
  })

  it('sem resposta do servidor não mostra números nem o convite, e deixa tentar outra vez', async () => {
    const getFriendPage = vi.fn(async () => cleanFriendPage({ name: 'Dikatra', custom: { hidden: ['numeros'] }, page: {} }))
    getFriendPage.mockRejectedValueOnce(new Error('rede'))
    installFakeApi({ getFriendProfile: vi.fn(async (id: string) => diogoProfile(id)), getFriendPage })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    expect(await screen.findByText(/Não foi possível carregar o perfil de Diogo/)).toBeTruthy()
    expect(screen.queryByText('410')).toBeNull()
    expect(screen.queryByText(/versão antiga|Convidar/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(await screen.findByRole('region', { name: 'Perfil de Dikatra' })).toBeTruthy()
    expect(screen.queryByText('410')).toBeNull()
  })

  it('amigo sem o Ourox: Convidar abre a conversa com o convite escrito', async () => {
    installFakeApi()
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Rita' }))
    expect(await screen.findByText(/ainda não tem o Ourox/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Convidar para o Ourox' }))
    const box = (await screen.findByLabelText('Mensagem')) as HTMLInputElement
    expect(box.value).toBe(INVITE_TEXT)
  })
})

describe('Definições › Discord', () => {
  it('os interruptores guardam-se', async () => {
    const api = installFakeApi()
    render(<DiscordSection />)
    const box = await screen.findByRole('checkbox', { name: 'Partilhar o meu perfil Ourox com amigos' })
    expect((box as HTMLInputElement).checked).toBe(true)
    fireEvent.click(box)
    await waitFor(() => expect(api.setDiscordSettings).toHaveBeenCalledWith({ shareProfile: false }))
    expect(screen.getByText('Ligado como João')).toBeTruthy()
  })
})
