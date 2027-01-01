// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { OuroxApi } from '../../src/shared/api'
import { cleanCardFree, type CardFree } from '../../src/shared/cardFree'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { ArtOwner } from '../../src/renderer/src/components/Cosmetics'
import { ProfileCard } from '../../src/renderer/src/components/ProfileCard'
import { forgetCardImages } from '../../src/renderer/src/cartao/livre/imagens'
import { STARTERS, fromClassic } from '../../src/renderer/src/cartao/livre/modelos'
import { centerOf, realign } from '../../src/renderer/src/cartao/livre/FreeCard'
import { shrink } from '../../src/renderer/src/cartao/livre/encolhe'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { installFakeApi, profile } from './fakeApi'

vi.mock('../../src/renderer/src/cartao/livre/encolhe', () => ({ shrink: vi.fn(async () => 'data:image/webp;base64,QUJD') }))

const V = 'a'.repeat(32)
const FRIEND = '222222222222'
const make = (pieces: object[], back: object[] = []): CardFree => cleanCardFree({ front: { scene: 'dragao', pieces }, back: { scene: 'dragao', pieces: back } }) as CardFree
const who = { name: 'Diogo', avatarUrl: null, status: 'A jogar Hades', dot: 'online' as const, hasOurox: true }
const stats = { level: 42, title: 'Veterano', titleEffect: null, discordAvatarUrl: null, stats: { games: 148, hours: 564, achievements: 1904, legendary: 1 } }
const show = (cardFree: CardFree, page: object = {}, custom: object = {}): ReturnType<typeof render> => render(
  <ArtOwner.Provider value={FRIEND}>
    <ProfileCard who={who} profile={stats} statsKnown page={cleanFriendPage({ name: 'Diogo', custom: { ...DEFAULT_PROFILE_CUSTOM, cardStyle: 'nova', cardFree, ...custom }, ...page })} />
  </ArtOwner.Provider>
)
beforeEach(() => { forgetCardImages(); vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:cav') })
afterEach(() => vi.restoreAllMocks())

describe('cartão Novo de um amigo', () => {
  it('mostra as peças com os dados do perfil, e as vazias não aparecem', () => {
    installFakeApi()
    show(make([{ t: 'nome' }, { t: 'nivel' }, { t: 'estado' }, { t: 'nums' }, { t: 'tags' }, { t: 'platina' }, { t: 'texto', text: '<b>olá</b>' }]))
    for (const x of ['Diogo', 'Nível 42', 'A jogar Hades', '148', '<b>olá</b>']) expect(screen.getByText(x)).toBeTruthy()
    expect(document.querySelector('[data-kind=platina]')).toBeNull()
    expect(document.querySelector('[data-kind=tags]')).toBeNull()
  })

  it('o que está escondido no perfil não aparece', () => {
    installFakeApi()
    show(make([{ t: 'nums' }, { t: 'jogo' }, { t: 'nome' }]), { card: { game: { name: 'Hades', hours: 3 } } }, { hidden: ['numeros', 'destaque'] })
    expect(screen.queryByText('148')).toBeNull()
    expect(screen.queryByText('Hades')).toBeNull()
  })

  it('vira, mostra a platina e o jogo, e o segredo começa tapado', () => {
    installFakeApi()
    show(make([{ t: 'nome' }], [{ t: 'platina' }, { t: 'jogo' }, { t: 'segredo', text: 'shiu' }]), { card: { platinum: { name: 'Hades', achievement: 'Sem um arranhão', rarityPct: 1.8 }, game: { name: 'Celeste', hours: 212 } } })
    expect(screen.queryByText('Sem um arranhão')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Virar' }))
    expect(screen.getByText('Sem um arranhão')).toBeTruthy()
    expect(screen.getByText('Só 1,8% a têm')).toBeTruthy()
    expect(screen.getByText('212 horas')).toBeTruthy()
    expect(screen.getByText('shiu').getAttribute('aria-hidden')).toBe('true')
    fireEvent.keyDown(screen.getByRole('button', { name: 'Raspa para veres o segredo' }), { key: 'Enter' })
    expect(screen.getByText('shiu').getAttribute('aria-hidden')).toBe('false')
    // ao virar outra vez volta a estar tapado
    fireEvent.click(screen.getByRole('button', { name: 'Voltar à frente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Virar' }))
    expect(screen.getByText('shiu').getAttribute('aria-hidden')).toBe('true')
  })

  it('as imagens próprias pedem-se em nome do amigo, na versão da página', async () => {
    const api = installFakeApi({ getCardImage: vi.fn(async () => 'data:image/webp;base64,AAAA'), getCardFigure: vi.fn(async () => new Uint8Array([1])) })
    show(make([{ t: 'st', img: 'carta2' }, { t: 'per', img: 'cav-salto' }]), { images: { carta2: V } })
    await waitFor(() => expect(document.querySelector('[data-kind=st] img')?.getAttribute('src')).toBe('data:image/webp;base64,AAAA'))
    await waitFor(() => expect(document.querySelector('[data-kind=per] img')?.getAttribute('src')).toBe('blob:cav'))
    expect(api.getCardImage).toHaveBeenCalledWith('carta2', FRIEND, V)
    expect(api.getCardFigure).toHaveBeenCalledWith('cav-salto', FRIEND)
  })

  it('com a Clássica escolhida fica o cartão de sempre', () => {
    installFakeApi()
    show(make([{ t: 'texto', text: 'novo' }]), {}, { cardStyle: 'classica' })
    expect(screen.queryByTestId('cartao-novo')).toBeNull()
    expect(screen.queryByText('novo')).toBeNull()
    expect(screen.getByText('Diogo')).toBeTruthy()
  })

  it('trocar para a Clássica com o cartão virado mostra a frente dela', () => {
    installFakeApi()
    const card = (cardStyle: string): JSX.Element => (
      <ProfileCard who={who} profile={stats} statsKnown page={cleanFriendPage({ name: 'Diogo', custom: { ...DEFAULT_PROFILE_CUSTOM, cardStyle, cardFree: make([{ t: 'nome' }]) } })} />
    )
    const { container, rerender } = render(card('nova'))
    fireEvent.click(screen.getByRole('button', { name: 'Virar' }))
    rerender(card('classica'))
    expect(container.querySelector('.fc-side')?.getAttribute('aria-hidden')).toBe('false')
    expect(container.querySelector('.fc-flip')?.hasAttribute('data-back')).toBe(false)
  })
})

describe('pontos de partida', () => {
  it('passam todos inteiros pela limpeza, e só os do cavaleiro pedem código', () => {
    for (const s of STARTERS) {
      const c = s.make()
      expect(cleanCardFree(JSON.parse(JSON.stringify(c)))).toEqual(c)
      expect(JSON.stringify(c).includes('cav-')).toBe(!!s.knight)
      for (const f of [c.front, c.back]) for (const p of f.pieces.filter((x) => !x.hide && x.t !== 'per')) { expect(p.y).toBeGreaterThan(10); expect(p.y).toBeLessThan(450) }
    }
  })
  it('o de agora leva a frase e as partículas do Clássico', () => {
    const c = fromClassic({ ...DEFAULT_PROFILE_CUSTOM, cardPhrase: 'olá', particles: 'neve' })
    expect(c.front).toMatchObject({ scene: 'banner', full: false, air: 'neve' })
    expect(c.front.pieces.find((p) => p.t === 'texto')?.text).toBe('“olá”')
  })
  it('mudar o alinhamento não tira a peça do sítio', () => {
    const p = { ...make([{ t: 'nome', x: 24, al: 'l', s: 1.7 }]).front.pieces[0] }
    expect(centerOf(realign(p, 'r', 90), 90)).toBeCloseTo(centerOf(p, 90))
  })
})

describe('editar', () => {
  const open = async (custom: Partial<ProfileCustom> = {}, over: Partial<OuroxApi> = {}): Promise<OuroxApi> => {
    const api = installFakeApi({ getProfile: vi.fn(async () => ({ ...profile, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom } })), ...over })
    render(<Profile />)
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Cartão' }))
    return api
  }
  const mine = make([{ t: 'nome', id: 'a', x: 100, y: 100 }])
  const saved = (api: OuroxApi): ProfileCustom => vi.mocked(api.setProfileCustom).mock.calls.at(-1)?.[0] as ProfileCustom
  const studio = (): ReturnType<typeof within> => within(screen.getByTestId('cartao-editor'))

  it('a escolha está no cimo, e da primeira vez a Nova abre o editor com os pontos de partida', async () => {
    const api = await open()
    const style = screen.getByRole('radiogroup', { name: 'Versão do cartão' })
    expect(within(style).getByRole('radio', { name: 'Clássica' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(style).getByRole('radio', { name: 'Nova' }))
    expect(studio().getByText('O cartão de agora')).toBeTruthy()
    expect(studio().queryByText('Fim do mundo')).toBeNull()
    // sair sem mexer não muda nada
    fireEvent.click(studio().getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByTestId('cartao-editor')).toBeNull()
    expect(api.setProfileCustom).not.toHaveBeenCalled()
  })

  it('quem abriu a cena do cavaleiro tem os dele', async () => {
    await open({}, { listCardScenes: vi.fn(async () => [{ key: 'tempestade', name: 'Tempestade' }]) })
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Tempestade' })).toBeTruthy())
    fireEvent.click(screen.getByRole('radio', { name: 'Nova' }))
    expect(studio().getByText('Fim do mundo')).toBeTruthy()
  })

  it('trocar de versão guarda a escolha e não perde a outra', async () => {
    const api = await open({ cardStyle: 'nova', cardFree: mine })
    fireEvent.click(screen.getByRole('radio', { name: 'Clássica' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalled())
    expect(saved(api)).toMatchObject({ cardStyle: 'classica', cardFree: mine })
  })

  it('um ponto de partida com moldura não mexe na moldura da Clássica', async () => {
    const api = await open({ cardFrame: 'gelo' })
    fireEvent.click(screen.getByRole('radio', { name: 'Nova' }))
    fireEvent.click(studio().getByText('Ninho do dragão'))
    fireEvent.click(studio().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalled())
    expect(saved(api)).toMatchObject({ cardStyle: 'nova', cardFrame: 'gelo', cardFree: { frame: 'dragao' } })
    // e a escolha de molduras do separador é a da versão que se está a usar
    await waitFor(() => expect(screen.queryByTestId('cartao-editor')).toBeNull())
    const frames = within(screen.getByRole('radiogroup', { name: 'Moldura do cartão' }))
    fireEvent.click(frames.getByRole('radio', { name: 'Nenhuma' }))
    await waitFor(() => expect(saved(api).cardFree?.frame).toBe('nenhuma'))
    expect(saved(api).cardFrame).toBe('gelo')
  })

  it('mexe com as setas, desfaz, refaz e guarda', async () => {
    const api = await open({ cardStyle: 'nova', cardFree: mine })
    fireEvent.click(screen.getByRole('button', { name: 'Editar o cartão' }))
    fireEvent.click(studio().getByRole('button', { name: 'Nome' }))
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    fireEvent.keyDown(window, { key: 'ArrowDown', shiftKey: true })
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    fireEvent.click(studio().getByRole('button', { name: 'Refazer' }))
    expect(api.setProfileCustom).not.toHaveBeenCalled()
    fireEvent.click(studio().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByTestId('cartao-editor')).toBeNull())
    expect(saved(api)).toMatchObject({ cardStyle: 'nova', cardFree: { front: { pieces: [{ x: 101, y: 110 }] } } })
  })

  it('com mudanças por guardar, pergunta antes de sair', async () => {
    await open({ cardStyle: 'nova', cardFree: mine })
    fireEvent.click(screen.getByRole('button', { name: 'Editar o cartão' }))
    fireEvent.click(studio().getByRole('button', { name: 'Texto' }))
    fireEvent.click(studio().getByRole('button', { name: 'Cancelar' }))
    expect(studio().getByText('Sair sem guardar?')).toBeTruthy()
    fireEvent.click(studio().getByRole('button', { name: 'Sair sem guardar' }))
    expect(screen.queryByTestId('cartao-editor')).toBeNull()
  })

  it('uma imagem nova vai para um lugar livre, antes do cartão, e só ao guardar', async () => {
    const api = await open({ cardStyle: 'nova', cardFree: make([{ t: 'st', img: 'carta1' }]) })
    fireEvent.click(screen.getByRole('button', { name: 'Editar o cartão' }))
    fireEvent.change(studio().getByLabelText('Imagem minha'), { target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] } })
    await waitFor(() => expect(studio().getAllByText('Autocolante').length).toBeGreaterThan(1))
    expect(shrink).toHaveBeenCalled()
    expect(api.setProfileMedia).not.toHaveBeenCalled()
    fireEvent.click(studio().getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalled())
    expect(api.setProfileMedia).toHaveBeenCalledWith('carta2', { base64: 'QUJD' })
    expect(saved(api).cardFree?.front.pieces.map((p) => p.img)).toEqual(['carta1', 'carta2'])
  })

  it('se guardar falhar, diz porquê e fica tudo no sítio', async () => {
    await open({ cardStyle: 'nova', cardFree: mine }, { setProfileCustom: vi.fn(async () => { throw new Error('Sem espaço') }) })
    fireEvent.click(screen.getByRole('button', { name: 'Editar o cartão' }))
    fireEvent.click(studio().getByRole('button', { name: 'Guardar' }))
    expect((await studio().findByRole('alert')).textContent).toContain('Sem espaço')
  })
})
