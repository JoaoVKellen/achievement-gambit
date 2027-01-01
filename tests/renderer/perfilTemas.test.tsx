// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ProfileView } from '../../src/shared/api'
import { OUTLINES } from '../../src/shared/cosmetics'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { EMBLEMS, STICKER_ART } from '../../src/shared/profileLook'
import { stickerSrc, softSrc } from '../../src/renderer/src/cosmeticArt'
import { emblemSrc, TitleText } from '../../src/renderer/src/look'
import { Material } from '../../src/renderer/src/components/ProfileHead'
import { ThemeContext, themes } from '../../src/renderer/src/theme'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { openGroup, openMenu } from './editor'
import { installFakeApi, profile } from './fakeApi'

const mine = (custom: Partial<ProfileCustom> = {}, more: Partial<ProfileView> = {}): ReturnType<typeof installFakeApi> =>
  installFakeApi({ getProfile: vi.fn(async (): Promise<ProfileView> => ({ ...profile, ...more, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom } })) })
const saved = (api: ReturnType<typeof installFakeApi>): ProfileCustom => vi.mocked(api.setProfileCustom).mock.calls.at(-1)?.[0] as ProfileCustom
const head = (): HTMLElement => screen.getByRole('region', { name: 'Cabeçalho do perfil' })
const slide = (panel: HTMLElement, name: string | RegExp, value: number): void => { fireEvent.change(within(panel).getByRole('slider', { name }), { target: { value: String(value) } }) }

describe('temas, partículas e cabeçalhos do perfil', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('cada emblema, autocolante e moldura suave tem a sua imagem', () => {
    for (const e of EMBLEMS) expect(emblemSrc(e.key), e.key).toBeTruthy()
    for (const s of [...STICKER_ART, ...EMBLEMS]) expect(stickerSrc(s.key), s.key).toBeTruthy()
    for (const o of OUTLINES.filter((x) => x.soft)) expect(softSrc(o.key), o.key).toBeTruthy()
  })

  it('um tema muda o perfil todo, e tirá-lo volta ao de origem', async () => {
    const api = mine({ stickers: [{ key: 'coroa', x: 50, y: 50, size: 84, turn: 0 }] })
    const { container } = render(<Profile />)
    const panel = await openMenu('Temas')
    expect(within(panel).queryByText(/conjunto/i)).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Natureza' }))
    fireEvent.click(within(within(panel).getByRole('radiogroup', { name: 'Tema' })).getByRole('radio', { name: 'Vulcão' }))
    expect(screen.getByTestId('moldura').dataset.outline).toBe('chamas')
    expect(container.querySelector('[data-material=obsidiana]')).toBeTruthy()
    expect(head().querySelector('[data-testid=particulas]')?.getAttribute('data-kind')).toBe('brasas')
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'vulcao', outline: 'chamas', material: 'obsidiana', bannerEdge: 'rasgado', particles: 'brasas', cardScene: 'dragao' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Tirar o tema' }))
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'nenhum', outline: 'nenhuma', material: 'atual', bannerEdge: 'reto', particles: 'nenhuma', cardScene: 'nenhuma', accent: 'jogo' }))
    expect(saved(api).stickers).toHaveLength(1)
  })

  it('partículas: escolhem-se com lugar, cor, quantidade e velocidade', async () => {
    const api = mine()
    render(<Profile />)
    const panel = await openMenu('Moldura e efeitos', 'Partículas')
    expect(screen.queryByTestId('particulas')).toBeNull()
    fireEvent.click(within(panel).getByRole('radio', { name: 'Nevão' }))
    expect(head().querySelector('[data-testid=particulas]')?.getAttribute('data-kind')).toBe('neve')
    fireEvent.click(within(panel).getByRole('radio', { name: 'No cartão' }))
    expect(head().querySelector('[data-testid=particulas]')).toBeNull()
    fireEvent.click(within(panel).getByRole('radio', { name: 'A do perfil' }))
    slide(panel, /^Quantidade/, 150)
    slide(panel, /^Velocidade/, 60)
    await waitFor(() => expect(saved(api)).toMatchObject({ particles: 'neve', particlesAt: 'cartao', particlesTint: 'tema', particlesAmount: 150, particlesSpeed: 60 }))
    // e estão no cartão grande, que se vê a editar o cartão
    await openMenu('Cartão')
    expect(screen.getAllByTestId('particulas').map((x) => x.dataset.kind)).toEqual(['neve'])
  })

  it('com "reduzir movimento" não há partículas', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener: () => {}, removeEventListener: () => {} }))
    mine({ particles: 'neve' })
    render(<Profile />)
    await screen.findByRole('region', { name: 'Cabeçalho do perfil' })
    expect(screen.queryByTestId('particulas')).toBeNull()
  })

  it('ficha de personagem: barras com os números, só no cabeçalho dela', async () => {
    mine({ header: 'ficha' })
    render(<Profile />)
    const sheet = await screen.findByRole('group', { name: 'Ficha de personagem' })
    expect(within(sheet).getAllByRole('meter').map((m) => m.getAttribute('aria-label'))).toEqual(['Dedicação', 'Raridade', 'Variedade', 'Ritmo', 'Coleção'])
    const panel = await openMenu('Banner e cabeçalho', 'Forma do cabeçalho')
    fireEvent.click(within(panel).getByRole('radio', { name: 'Cinema' }))
    expect(screen.queryByRole('group', { name: 'Ficha de personagem' })).toBeNull()
  })

  it('banner com outra altura e outro fim, cartões com outros cantos, e medalhas que se escondem', async () => {
    const api = mine({}, { level: 42 })
    const { container } = render(<Profile />)
    const panel = await openMenu('Banner e cabeçalho', 'Forma do cabeçalho')
    expect(screen.getByRole('group', { name: 'Medalhas de nível' })).toBeTruthy()
    slide(panel, /^Altura/, 260)
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Medalhas de nível' }))
    openGroup('Como o banner acaba')
    fireEvent.click(within(panel).getByRole('radio', { name: 'Onda' }))
    await openMenu('Cores e fundo', 'Painéis')
    fireEvent.click(within(panel).getByRole('radio', { name: 'Mármore' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'Bilhete' }))
    expect(container.querySelector('.pf-head')!.getAttribute('data-b')).toBe('onda')
    expect(screen.getByTestId('profile-banner').style.minHeight).toBe('260px')
    expect(screen.queryByRole('group', { name: 'Medalhas de nível' })).toBeNull()
    expect(container.querySelector('[data-material=marmore][data-corner=bilhete]')).toBeTruthy()
    await waitFor(() => expect(saved(api)).toMatchObject({ bannerEdge: 'onda', bannerHeight: 260, medals: false, material: 'marmore', corner: 'bilhete' }))
  })

  it('moldura que se desfaz: escolhe-se e tem força', async () => {
    const api = mine()
    render(<Profile />)
    const panel = await openMenu('Moldura e efeitos', 'Moldura do perfil')
    const list = within(panel).getByRole('radiogroup', { name: 'Moldura do perfil' })
    fireEvent.click(within(list).getByRole('radio', { name: 'Galáxia' }))
    slide(panel, /^Força/, 50)
    const frame = screen.getByTestId('moldura')
    expect(frame.dataset.outline).toBe('galaxia')
    expect((frame.querySelector('.cx-soft') as HTMLElement).style.opacity).toBe('0.5')
    await waitFor(() => expect(saved(api)).toMatchObject({ outline: 'galaxia', outlineForce: 50 }))
    // as antigas continuam, sem força
    fireEvent.click(within(list).getByRole('radio', { name: 'Hera' }))
    expect(within(panel).queryByRole('slider', { name: /^Força/ })).toBeNull()
  })

  it('autocolantes: o escolhido muda de tamanho e roda', async () => {
    const api = mine()
    render(<Profile />)
    const panel = await openMenu('Banner e cabeçalho', 'Autocolantes')
    fireEvent.click(within(panel).getByRole('button', { name: 'Autocolante Gato rei' }))
    expect(screen.getByRole('button', { name: /^Autocolante Gato rei: arrasta/ }).getAttribute('aria-pressed')).toBe('true')
    slide(panel, /^Tamanho/, 120)
    slide(panel, /^Rotação/, -30)
    await waitFor(() => expect(saved(api).stickers).toEqual([expect.objectContaining({ key: 'st-gato', size: 120, turn: -30 })]))
    fireEvent.click(within(panel).getByRole('button', { name: 'Tirar este' }))
    await waitFor(() => expect(saved(api).stickers).toEqual([]))
    expect(within(panel).queryByRole('slider', { name: /^Tamanho/ })).toBeNull()
  })

  it('autocolantes: tocar num colado escolhe-o; com doze, não se cola mais nenhum', async () => {
    const full = STICKER_ART.slice(0, 12).map((s, i) => ({ key: s.key, x: 10 + i * 6, y: 50, size: 84, turn: 0 }))
    mine({ stickers: full })
    render(<Profile />)
    const panel = await openMenu('Banner e cabeçalho', 'Autocolantes')
    expect((within(panel).getByRole('button', { name: `Autocolante ${STICKER_ART[12].name}` }) as HTMLButtonElement).disabled).toBe(true)
    const second = screen.getByRole('button', { name: new RegExp(`^Autocolante ${STICKER_ART[1].name}: arrasta`) })
    second.setPointerCapture = () => undefined
    fireEvent.pointerDown(second, { clientX: 5, clientY: 5 })
    fireEvent.pointerUp(second, { clientX: 5, clientY: 5 })
    expect(second.getAttribute('aria-pressed')).toBe('true')
    expect(within(panel).getByRole('slider', { name: /^Tamanho/ })).toBeTruthy()
  })

  it('sugestões de título: um toque guarda-o como meu', async () => {
    const api = mine()
    render(<Profile />)
    const panel = await openMenu('Nome e título', 'Sugestões de título')
    fireEvent.click(within(panel).getByRole('button', { name: 'Épicos' }))
    fireEvent.click(within(panel).getByRole('button', { name: 'Usar o título Sombra Errante' }))
    expect(api.setTitle).toHaveBeenCalledWith('Sombra Errante', true)
  })

  it('cada etiqueta tem o seu efeito, e os fechados dizem com que abrem', async () => {
    const api = mine({}, { tags: ['bronze-folha'], earnedTags: ['coruja'] })
    render(<Profile />)
    const panel = await openMenu('Etiquetas', 'Efeito de cada etiqueta')
    const list = within(panel).getByRole('radiogroup', { name: /^Efeito da etiqueta/ })
    expect((within(list).getByRole('radio', { name: 'Galáxia' }) as HTMLButtonElement).disabled).toBe(false)
    expect((within(list).getByRole('radio', { name: /^Fogo: abre com Etiqueta/ }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(within(list).getByRole('radio', { name: 'Néon' }))
    expect(head().querySelector('[data-tag=bronze-folha]')?.getAttribute('data-e')).toBe('neon')
    await waitFor(() => expect(saved(api).tagFx).toEqual({ 'bronze-folha': 'neon' }))
    fireEvent.click(within(list).getByRole('radio', { name: 'Lisa' }))
    await waitFor(() => expect(saved(api).tagFx).toEqual({}))
  })

  it('o amigo vê a ficha, as partículas e os autocolantes de quem os escolheu', async () => {
    const page = cleanFriendPage({
      name: 'Dikatra', tags: ['bronze-folha'], custom: { header: 'ficha', particles: 'petalas', hidden: ['mapa'], tagFx: { 'bronze-folha': 'gelo' }, stickers: [{ key: 'st-sapo', x: 40, y: 40, size: 90, turn: 12 }] },
      page: { numbers: { games: 12, hours: 300, achievements: 410 } }
    })
    installFakeApi({
      getFriendProfile: vi.fn(async (id: string) => (id === '222222222222' ? { discordId: id, discordName: 'Diogo', discordAvatarUrl: null, level: 9, title: 'Caçador', titleEffect: null, stats: { games: 12, hours: 300, achievements: 410, legendary: 2 }, favorite: null, showcase: [], playing: null, updatedAt: 0 } : null)),
      getFriendPage: vi.fn(async () => page)
    })
    render(<Friends />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver perfil de Diogo' }))
    const prof = await screen.findByRole('region', { name: 'Perfil de Dikatra' })
    expect(within(prof).getAllByRole('meter').map((m) => m.getAttribute('aria-label'))).toEqual(['Dedicação', 'Raridade', 'Variedade', 'Coleção'])
    expect(within(prof).getByTestId('particulas').dataset.kind).toBe('petalas')
    expect(within(prof).getByRole('img', { name: 'Autocolante Sapo cavaleiro' })).toBeTruthy()
    expect(prof.querySelector('[data-tag=bronze-folha]')?.getAttribute('data-e')).toBe('gelo')
  })
})

describe('título e etiquetas num cartão claro ou escuro', () => {
  const tone = (material: 'papel' | 'obsidiana', page: 'claro' | 'escuro'): string | null => {
    const { unmount } = render(
      <ThemeContext.Provider value={themes[page]}><Material kind={material}><TitleText text="Veterano" effect="ouro" /></Material></ThemeContext.Provider>
    )
    const out = screen.getByText('Veterano').getAttribute('data-tone')
    unmount()
    return out
  }
  it('o título segue o cartão onde está, e não o tema da app', () => {
    expect(tone('papel', 'escuro')).toBe('claro')
    expect(tone('obsidiana', 'claro')).toBe('escuro')
  })
})
