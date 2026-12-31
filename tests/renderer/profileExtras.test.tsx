// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PROFILE_CUSTOM, OPT_IN_SECTIONS, type ProfileCustom } from '../../src/shared/profileCustom'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { cardLook } from '../../src/renderer/src/components/PlayerCard'
import { EntranceFx, materialTheme } from '../../src/renderer/src/components/ProfileHead'
import { lifeText } from '../../src/renderer/src/components/ProfileExtras'
import { contrast } from '../../src/shared/ambient'
import { themes } from '../../src/renderer/src/theme'
import { installFakeApi, profile } from './fakeApi'

const withCustom = (c: Partial<ProfileCustom>, extra: Parameters<typeof installFakeApi>[0] = {}): ReturnType<typeof installFakeApi> =>
  installFakeApi({ getProfile: async () => ({ ...profile, level: 42, custom: { ...DEFAULT_PROFILE_CUSTOM, ...c } }), ...extra })
const all = { hidden: [], optIn: [...OPT_IN_SECTIONS] }
const edit = async (): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  fireEvent.click(screen.getByRole('tab', { name: 'Aspeto' }))
  return screen.getByRole('complementary', { name: 'Editor do perfil' })
}
const lastSaved = (api: ReturnType<typeof installFakeApi>): ProfileCustom => vi.mocked(api.setProfileCustom).mock.calls.at(-1)![0]

describe('personalização do perfil', () => {
  it('sem escolhas novas, nem material nem secções novas', async () => {
    withCustom({})
    const { container } = render(<Profile />)
    await screen.findByRole('heading', { name: 'Jogos a 100%' })
    expect(container.querySelector('[data-material]')).toBeNull()
    expect(container.querySelector('.pf-head')!.getAttribute('data-h')).toBe('classico')
    expect(screen.queryByRole('heading', { name: 'Estante de troféus' })).toBeNull()
  })

  it('cabeçalho, material e letra do nome guardam-se e mudam logo', async () => {
    const api = withCustom({})
    const { container } = render(<Profile />)
    const panel = await edit()
    fireEvent.click(within(panel).getByRole('radio', { name: 'Cartaz' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'Papel' }))
    fireEvent.click(within(panel).getByRole('tab', { name: 'Título' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'Brasão' }))
    expect(container.querySelector('.pf-head')!.getAttribute('data-h')).toBe('cartaz')
    expect(container.querySelector('[data-material=papel]')).toBeTruthy()
    expect(container.querySelector('.pf-name')!.getAttribute('data-font')).toBe('brasao')
    await waitFor(() => expect(lastSaved(api)).toMatchObject({ header: 'cartaz', material: 'papel', nameFont: 'brasao' }))
  })

  it('autocolantes: colam-se no editor, movem-se com as setas e tiram-se com Delete', async () => {
    const api = withCustom({})
    render(<Profile />)
    const panel = await edit()
    fireEvent.click(within(panel).getByRole('button', { name: 'Autocolante Troféu' }))
    const onBanner = screen.getByRole('button', { name: /^Autocolante Troféu: arrasta/ })
    const x = onBanner.style.left
    fireEvent.keyDown(onBanner, { key: 'ArrowRight' })
    expect(parseFloat(onBanner.style.left)).toBe(parseFloat(x) + 2)
    await waitFor(() => expect(lastSaved(api).stickers).toHaveLength(1))
    fireEvent.keyDown(onBanner, { key: 'Delete' })
    await waitFor(() => expect(lastSaved(api).stickers).toEqual([]))
  })

  it('arrastar um autocolante guarda o sítio novo e não mexe no enquadramento do banner', async () => {
    const api = withCustom({ stickers: [{ key: 'coroa', x: 50, y: 50, size: 84, turn: 0 }] })
    render(<Profile />)
    await edit()
    const s = screen.getByRole('button', { name: /^Autocolante Coroa: arrasta/ })
    // o jsdom não tem ponteiros a sério
    s.setPointerCapture = () => undefined
    s.parentElement!.getBoundingClientRect = () => ({ left: 0, top: 0, width: 1000, height: 200 }) as DOMRect
    fireEvent.pointerDown(s, { clientX: 500, clientY: 100 })
    fireEvent.pointerMove(s, { clientX: 700, clientY: 60 })
    fireEvent.pointerUp(s, { clientX: 700, clientY: 60 })
    await waitFor(() => expect(lastSaved(api)).toMatchObject({ stickers: [{ key: 'coroa', x: 70, y: 30, size: 84, turn: 0 }], bannerY: DEFAULT_PROFILE_CUSTOM.bannerY }))
  })

  it('secções novas: estante, cartão, linha da vida, música, ADN e cinco', async () => {
    const song = { title: 'Midnight Drive', artist: 'Neon Coast', cover: null, uri: null }
    const api = withCustom({ ...all, song, topFive: { title: 'finais', items: ['Celeste', '', 'Hades'] } })
    render(<Profile />)
    expect(await screen.findByRole('img', { name: 'Hades, a 100%' })).toBeTruthy()
    expect(screen.getByRole('img', { name: /^Cartão de prata de .*nível 42/ })).toBeTruthy()
    expect(screen.getByText('Primeiro jogo a 100%: Hades')).toBeTruthy()
    expect(screen.getByText('60%')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Os meus cinco: finais' })).getAllByRole('listitem').map((x) => x.textContent)).toEqual(['1Celeste', '3Hades'])
    // a música nunca toca sozinha
    expect(api.playProfileSong).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir Midnight Drive' }))
    expect(await screen.findByText('Aberta no Spotify, no navegador.')).toBeTruthy()
    expect(api.playProfileSong).toHaveBeenCalledWith(song)
  })

  it('a música que está a tocar passa a banda sonora', async () => {
    const api = withCustom(all)
    render(<Profile />)
    await edit()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar a que está a tocar' }))
    await waitFor(() => expect(lastSaved(api).song).toEqual({ title: 'Midnight Drive', artist: 'Neon Coast', cover: null, uri: null }))
  })
})

describe('entrada, cartão e materiais', () => {
  it('a entrada passa uma vez e desaparece', () => {
    vi.useFakeTimers()
    render(<EntranceFx kind="cortina" />)
    expect(screen.getByTestId('entrada').dataset.kind).toBe('cortina')
    act(() => { vi.advanceTimersByTime(1500) })
    expect(screen.queryByTestId('entrada')).toBeNull()
    vi.useRealTimers()
  })
  it('o material do cartão muda com o nível', () => {
    expect([1, 29, 30, 50, 99, 100].map((n) => cardLook(n).key)).toEqual(['bronze', 'bronze', 'prata', 'ouro', 'ouro', 'holograma'])
  })
  it('no papel e no metal o texto lê-se', () => {
    const papel = materialTheme(themes.escuro, 'papel')
    for (const c of [papel.text, papel.sub, papel.accentText]) expect(contrast(c, '#EFE6D3')).toBeGreaterThanOrEqual(4.5)
    const metal = materialTheme(themes.claro, 'metal')
    for (const c of [metal.text, metal.sub]) expect(contrast(c, '#464A53')).toBeGreaterThanOrEqual(4.5)
  })
  it('escreve os marcos da linha da vida', () => {
    expect(lifeText({ kind: 'count', at: 1, gameName: 'Hades', n: 1000 })).toMatch(/^Conquista número 1.?000, em Hades$/)
  })
})
