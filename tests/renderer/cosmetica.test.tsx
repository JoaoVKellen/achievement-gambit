// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ProfileView, SecretInfo } from '../../src/shared/api'
import { CARD_OVER, OPENINGS, OUTLINES, SCENES, SHAPES, cleanSecretSet } from '../../src/shared/cosmetics'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { fxSrc, forgetSecrets, openingSrc, outlineSrc, overSrc, sceneSrc } from '../../src/renderer/src/cosmeticArt'
import { ProfileCard } from '../../src/renderer/src/components/ProfileCard'
import { PAINT } from '../../src/renderer/src/openings'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { discordView, installFakeApi, profile } from './fakeApi'

const mine = (custom: Partial<ProfileCustom> = {}, more: Parameters<typeof installFakeApi>[0] = {}): ReturnType<typeof installFakeApi> =>
  installFakeApi({ getProfile: vi.fn(async (): Promise<ProfileView> => ({ ...profile, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom } })), ...more })
const saved = (api: ReturnType<typeof installFakeApi>): ProfileCustom => vi.mocked(api.setProfileCustom).mock.calls.at(-1)?.[0] as ProfileCustom
async function editor(tab = 'Arte'): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
  const panel = screen.getByRole('complementary', { name: 'Editor do perfil' })
  fireEvent.click(within(panel).getByRole('tab', { name: tab }))
  return panel
}
const secret: SecretInfo = {
  set: cleanSecretSet({ key: 'segredo', name: 'Segredo', colors: { acc: '#FF3344', ac2: '#330000', cd: '#111111', fd: '#000000' }, look: { shape: 'escudo', nameFx: 'cortado', outline: 'x:segredo' }, frame: { slice: '10', width: '20px', inset: 10, repeat: 'round', crest: 50 } })!,
  art: { parado: 'data:image/webp;base64,AAAA', mini: 'data:image/webp;base64,BBBB', moldura: 'data:image/webp;base64,CCCC', enfeite: 'data:image/webp;base64,DDDD', efeito: 'data:image/webp;base64,EEEE' }
}

describe('cosmética do perfil', () => {
  afterEach(() => forgetSecrets())

  it('todas as escolhas têm imagem', () => {
    for (const s of SCENES) for (const k of ['a', 'b', 't'] as const) expect(sceneSrc(s.key, k), `${k}-${s.key}`).toBeTruthy()
    for (const o of OUTLINES.slice(1)) expect(outlineSrc(o.key), o.key).toBeTruthy()
    for (const o of CARD_OVER.slice(1)) for (const k of o.key === 'maos' ? ['maos-cav', 'maos-esq', 'maos-dir'] : [o.key]) {
      expect(overSrc(k), k).toBeTruthy()
      expect(overSrc(`${k}-fundo`), `${k}-fundo`).toBeTruthy()
    }
    for (const k of ['trevas', 'portao', 'circulo', 'gelo', 'buraco']) expect(openingSrc(k), k).toBeTruthy()
    for (const k of ['coracao', 'raio', 'moeda', 'fantasma', 'caveira', 'morcego']) expect(fxSrc(k), k).toBeTruthy()
    for (const o of OPENINGS) expect(PAINT[o.key], o.key).toBeTypeOf('function')
  })

  it('O véu é de todos, com a moldura gótica e o enfeite dela', async () => {
    expect(fxSrc('rosa')).toBeTruthy()
    const api = mine()
    const { container } = render(<Profile />)
    const panel = await editor()
    fireEvent.click(within(panel).getByRole('button', { name: 'Sombrio' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'O véu' }))
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'veu', outline: 'gotica', shape: 'escudo' }))
    expect(container.ownerDocument.querySelector('.cx-crest')?.getAttribute('src')).toBe(outlineSrc('gotica-topo'))
  })

  it('sem mexer em nada, o perfil não tem nada disto', async () => {
    mine()
    render(<Profile />)
    await screen.findByRole('region', { name: 'Cabeçalho do perfil' })
    expect(screen.queryByTestId('cena')).toBeNull()
    expect(screen.queryByTestId('moldura')).toBeNull()
  })

  it('um conjunto muda banner, cor, foto, nome e moldura de uma vez', async () => {
    const api = mine()
    render(<Profile />)
    const panel = await editor()
    fireEvent.click(within(panel).getByRole('button', { name: 'Sombrio' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'Trono de ossos' }))
    expect(screen.getAllByTestId('cena')[0].dataset.scene).toBe('trono')
    expect(screen.getByTestId('moldura').dataset.outline).toBe('caveiras')
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'trono', accent: '#F0D9B0', shape: 'hexagono', nameFx: 'cromado', outline: 'caveiras' }))
    fireEvent.click(within(panel).getByRole('radio', { name: 'Roxo' }))
    expect(screen.getAllByTestId('cena')[0].style.filter).toContain('hue-rotate')
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'trono', tint: 'roxo', accent: '#C79BFF' }))
    fireEvent.click(within(panel).getByRole('checkbox', { name: 'Banner a mexer' }))
    expect(screen.getAllByTestId('cena')[0].dataset.moves).toBe('0')
  })

  it('escolher um banner dos antigos tira o desenhado', async () => {
    const api = mine({ scene: 'trono' })
    render(<Profile />)
    const panel = await editor('Aspeto')
    fireEvent.click(within(panel).getByRole('button', { name: 'Ardósia' }))
    expect(api.setBannerPreset).toHaveBeenCalledWith('ardosia')
    await waitFor(() => expect(saved(api).scene).toBe('nenhum'))
  })

  it('formas da foto: cada uma tem o seu recorte', async () => {
    mine({ shape: 'explosao' })
    render(<Profile />)
    const head = await screen.findByRole('region', { name: 'Cabeçalho do perfil' })
    expect(head.querySelector('[data-testid=avatar-frame] [style*="clip-path"]')).toBeTruthy()
    expect(SHAPES).toHaveLength(5)
  })

  it('código: o conjunto fechado aparece desfocado e, com o código, escolhe-se', async () => {
    let open = false
    const api = mine({}, {
      listSecretSets: vi.fn(async () => [{ key: 'segredo', name: 'Segredo', blur: 'data:image/webp;base64,AAAA', open }]),
      useCode: vi.fn(async (c: string) => { open = c === 'CERTO'; return open ? { ok: true as const, key: 'segredo', name: 'Segredo' } : { ok: false as const, error: 'invalido' as const } }),
      getSecretSet: vi.fn(async () => secret)
    })
    render(<Profile />)
    const panel = await editor()
    fireEvent.click(within(panel).getByRole('button', { name: 'Sombrio' }))
    expect((await within(panel).findByRole('radio', { name: 'Segredo: só com código' }) as HTMLButtonElement).disabled).toBe(true)
    const field = within(panel).getByRole('textbox', { name: 'Código' })
    fireEvent.change(field, { target: { value: 'errado' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Abrir' }))
    expect((await within(panel).findByRole('alert')).textContent).toContain('não existe')
    fireEvent.change(field, { target: { value: 'certo' } })
    fireEvent.click(within(panel).getByRole('button', { name: 'Abrir' }))
    await waitFor(() => expect((within(panel).getByRole('radiogroup', { name: 'Conjunto' }).querySelector('[aria-label=Segredo] img') as HTMLImageElement)?.src).toBe(secret.art.mini))
    fireEvent.click(within(within(panel).getByRole('radiogroup', { name: 'Conjunto' })).getByRole('radio', { name: 'Segredo' }))
    await waitFor(() => expect(saved(api)).toMatchObject({ scene: 'x:segredo', outline: 'x:segredo', shape: 'escudo', accent: '#FF3344' }))
  })

  it('cartão: frase, efeitos, vitrine no verso só com o que não está escondido', () => {
    installFakeApi()
    const page = (custom: object): NonNullable<ReturnType<typeof cleanFriendPage>> => cleanFriendPage({
      name: 'Dikatra', custom, page: { showcase: [{ kind: 'game', game: { id: 1, name: 'Peggle', hoursPlayed: 50 } }] }
    })!
    const who = { name: 'Diogo', avatarUrl: null, status: 'Online', dot: 'online' as const, hasOurox: true }
    const react = vi.fn(async () => 'Enviado.')
    const { rerender } = render(<ProfileCard who={who} profile={null} statsKnown page={page({ scene: 'eclipse', cardOver: 'maos', cardFx: 'corvo', cardPhrase: 'Boa noite' })} onReact={react} />)
    expect(screen.getByText(/Boa noite/)).toBeTruthy()
    expect(screen.getByTestId('vidro').dataset.over).toBe('maos')
    expect(screen.getByTestId('chuva').dataset.fx).toBe('corvo')
    fireEvent.click(screen.getByRole('button', { name: 'Virar' }))
    expect(screen.getByTestId('friend-card-back').getAttribute('aria-hidden')).toBe('false')
    expect(within(screen.getByTestId('friend-card-back')).getByText('Peggle')).toBeTruthy()
    rerender(<ProfileCard who={who} profile={null} statsKnown page={page({ hidden: ['vitrine'] })} onReact={react} />)
    expect(screen.queryByTestId('friend-card-back')).toBeNull()
    expect(screen.queryByTestId('vidro')).toBeNull()
  })

  it('placa e forma da foto na lista de amigos', async () => {
    const friends = discordView.friends.map((f, i) => (i === 0 ? { ...f, look: { plate: 'cena' as const, scene: 'trono', shape: 'escudo' as const, tint: 'original' as const } } : f))
    installFakeApi({ getDiscord: vi.fn(async () => ({ ...discordView, friends })) })
    render(<Friends />)
    expect((await screen.findByTestId('placa')).dataset.plate).toBe('cena')
    expect(screen.getAllByTestId('placa')).toHaveLength(1)
  })
})
