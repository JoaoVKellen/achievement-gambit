// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Friends } from '../../src/renderer/src/screens/Friends'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { cutImage, fitCrop, webpAnimation } from '../../src/renderer/src/placas/corta'
import type { FriendLook, ProfileView } from '../../src/shared/api'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { discordView, installFakeApi, profile } from './fakeApi'

vi.mock('../../src/renderer/src/placas/corta', async (real) => ({ ...(await real<typeof import('../../src/renderer/src/placas/corta')>()), cutImage: vi.fn() }))

const look = (l: Partial<FriendLook>): FriendLook => ({ plate: 'nenhuma', scene: 'nenhum', shape: 'circulo', tint: 'original', ...l })
const png = (size = 10): File => new File([new Uint8Array(size)], 'eu.png', { type: 'image/png' })

beforeEach(() => {
  vi.mocked(cutImage).mockReset().mockResolvedValue(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' }))
  // o jsdom não abre imagens: esta tem 1920 × 480
  vi.stubGlobal('Image', class { naturalWidth = 1920; naturalHeight = 480; src = ''; decode = async (): Promise<void> => undefined })
})
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

describe('corte para 960 × 120', () => {
  it('fica sempre com 8 para 1 e dentro da imagem', () => {
    // imagem à justa: a largura toda, e a altura ao meio
    expect(fitCrop({ w: 1920, h: 480 }, 1, { x: 0.5, y: 0.5 })).toEqual({ x: 0, y: 120, w: 1920, h: 240 })
    // muito larga: manda a altura
    expect(fitCrop({ w: 4000, h: 120 }, 1, { x: 1, y: 0 })).toEqual({ x: 3040, y: 0, w: 960, h: 120 })
    // aproximar encolhe a parte que fica, e o centro não sai da imagem
    expect(fitCrop({ w: 1920, h: 480 }, 2, { x: 0, y: 2 })).toEqual({ x: 0, y: 360, w: 960, h: 120 })
  })

  it('junta as imagens num WebP animado com os tempos certos', () => {
    const chunk = (name: string, n: number): Uint8Array => {
      const b = new Uint8Array(8 + n)
      b.set([...name].map((c) => c.charCodeAt(0)))
      b[4] = n
      return b
    }
    const still = (n: number): Uint8Array => new Uint8Array([...new TextEncoder().encode('RIFF'), 0, 0, 0, 0, ...new TextEncoder().encode('WEBP'), ...chunk('VP8 ', n)])
    const out = webpAnimation([{ still: still(10), ms: 50 }, { still: still(4), ms: 120 }])
    const v = new DataView(out.buffer, out.byteOffset, out.byteLength)
    const name = (p: number): string => String.fromCharCode(...out.subarray(p, p + 4))
    expect([name(0), v.getUint32(4, true), name(8)]).toEqual(['RIFF', out.length - 8, 'WEBP'])
    const chunks: [string, number][] = []
    for (let p = 12; p < out.length; p += 8 + v.getUint32(p + 4, true)) chunks.push([name(p), p + 8])
    expect(chunks.map((c) => c[0])).toEqual(['VP8X', 'ANIM', 'ANMF', 'ANMF'])
    expect(chunks.slice(2).map(([, p]) => v.getUint16(p + 12, true))).toEqual([50, 120])
  })
})

describe('banner na lista de amigos', () => {
  const list = (looks: FriendLook[], more = {}): ReturnType<typeof installFakeApi> =>
    installFakeApi({ getDiscord: vi.fn(async () => ({ ...discordView, friends: discordView.friends.map((f, i) => ({ ...f, look: looks[i] ?? null })) })), ...more })

  it('os que se mexem desenham-se na app; a imagem de um amigo pede-se ao servidor', async () => {
    const getFriendPlate = vi.fn(async () => 'data:image/webp;base64,AAAA')
    const v = 'a'.repeat(32)
    list([look({ plate: 'aurora' }), look({ plate: 'minha', plateImage: v })], { getFriendPlate })
    render(<Friends />)
    // a do amigo só aparece quando a imagem dele chega
    await waitFor(() => expect(screen.getAllByTestId('placa')).toHaveLength(2))
    const plates = screen.getAllByTestId('placa')
    expect(plates.find((p) => p.dataset.plate === 'aurora')!.querySelector('canvas')).toBeTruthy()
    const mine = plates.find((p) => p.dataset.plate === 'minha')!
    expect(mine.querySelector('img')?.getAttribute('src')).toBe('data:image/webp;base64,AAAA')
    expect(getFriendPlate).toHaveBeenCalledTimes(1)
  })

  it('"O teu banner" sem tema mostra o banner pré-definido do amigo', async () => {
    const getFriendPlate = vi.fn(async () => null)
    list([look({ plate: 'cena', banner: 'montanhas' }), look({ plate: 'cena', banner: 'brasa' })], { getFriendPlate })
    render(<Friends />)
    const plates = await screen.findAllByTestId('placa')
    // um com imagem, o outro é um degradê
    expect(plates.map((p) => p.querySelector('img')?.getAttribute('src') ?? null).filter(Boolean)).toEqual([expect.stringContaining('montanhas')])
    expect(plates).toHaveLength(2)
    expect(getFriendPlate).not.toHaveBeenCalled()
  })
})

describe('banner na lista de amigos: editor', () => {
  const open = async (over: Partial<ProfileView>, custom: Partial<ProfileCustom> = {}): Promise<{ api: ReturnType<typeof installFakeApi>; group: HTMLElement }> => {
    const api = installFakeApi({ getProfile: vi.fn(async () => ({ ...profile, ...over, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom } })) })
    render(<Profile onOpenGame={() => undefined} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    return { api, group: await screen.findByRole('radiogroup', { name: 'Fundo na lista de amigos' }) }
  }

  it('tem os 14 que se mexem, o banner do perfil e a imagem própria com a medida', async () => {
    const { api, group } = await open({})
    const names = within(group).getAllByRole('radio').map((r) => r.getAttribute('aria-label'))
    expect(names).toHaveLength(17)
    expect(names.slice(0, 3)).toEqual(['Nenhuma', 'O teu banner', 'A tua imagem ou GIF (960 × 120 px)'])
    // já não é preciso um tema para usar o banner do perfil
    fireEvent.click(within(group).getByRole('radio', { name: 'O teu banner' }))
    await waitFor(() => expect(vi.mocked(api.setProfileCustom).mock.lastCall?.[0]).toMatchObject({ plate: 'cena' }))
  })

  it('imagem própria: escolhe-se a parte que fica e guarda-se já cortada', async () => {
    const { api } = await open({})
    fireEvent.change(screen.getByLabelText('Escolher imagem ou GIF para a lista de amigos'), { target: { files: [png()] } })
    const box = await screen.findByRole('dialog', { name: 'Cortar a imagem' })
    expect(await within(box).findByText(/1920 × 480 px/)).toBeTruthy()
    fireEvent.click(within(box).getByRole('button', { name: 'Usar no banner' }))
    await waitFor(() => expect(api.setProfileMedia).toHaveBeenCalledWith('placa', { base64: 'AQID' }))
    expect(vi.mocked(cutImage).mock.calls[0][1]).toEqual({ x: 0, y: 120, w: 1920, h: 240 })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cortar a imagem' })).toBeNull())
  })

  it('aproximar mantém o meio, as setas movem e o Escape só fecha esta janela', async () => {
    const behind = vi.fn()
    window.addEventListener('keydown', behind)
    const { api } = await open({})
    fireEvent.change(screen.getByLabelText('Escolher imagem ou GIF para a lista de amigos'), { target: { files: [png()] } })
    const box = await screen.findByRole('dialog', { name: 'Cortar a imagem' })
    await within(box).findByText(/1920 × 480 px/)
    fireEvent.change(within(box).getByLabelText('Aproximar'), { target: { value: '2' } })
    fireEvent.keyDown(within(box).getByRole('group', { name: /Parte da imagem/ }), { key: 'ArrowRight' })
    behind.mockClear()
    fireEvent.click(within(box).getByRole('button', { name: 'Usar no banner' }))
    await waitFor(() => expect(cutImage).toHaveBeenCalled())
    const cut = vi.mocked(cutImage).mock.calls[0][1]
    expect([cut.x, cut.y, cut.w, cut.h].map(Math.round)).toEqual([499, 180, 960, 120])
    await waitFor(() => expect(api.setProfileMedia).toHaveBeenCalled())

    fireEvent.change(screen.getByLabelText('Escolher imagem ou GIF para a lista de amigos'), { target: { files: [png()] } })
    await screen.findByRole('dialog', { name: 'Cortar a imagem' })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Cortar a imagem' })).toBeNull()
    expect(behind).not.toHaveBeenCalled()
    window.removeEventListener('keydown', behind)
  })

  it('um ficheiro com mais de 8 MB não se abre', async () => {
    const { api } = await open({})
    fireEvent.change(screen.getByLabelText('Escolher imagem ou GIF para a lista de amigos'), { target: { files: [png(8 * 1024 * 1024 + 1)] } })
    expect((await screen.findByRole('alert')).textContent).toContain('8 MB')
    expect(api.setProfileMedia).not.toHaveBeenCalled()
  })

  it('com um ficheiro no banner do perfil, corta sozinho a faixa que os amigos veem', async () => {
    const banner = { kind: 'file' as const, url: 'data:image/png;base64,AAAA' }
    const { api, group } = await open({ banner, hasStrip: true }, { plate: 'nenhuma', bannerY: 100 })
    fireEvent.click(within(group).getByRole('radio', { name: 'O teu banner' }))
    await waitFor(() => expect(api.setProfileMedia).toHaveBeenCalledWith('faixa', { base64: 'AQID' }), { timeout: 3000 })
    expect(vi.mocked(cutImage).mock.calls[0][1]).toEqual({ x: 0, y: 240, w: 1920, h: 240 })
  })

  it('a faixa que já existe não se volta a cortar só por abrir o perfil', async () => {
    const banner = { kind: 'file' as const, url: 'data:image/png;base64,AAAA' }
    await open({ banner, hasStrip: true }, { plate: 'cena' })
    await new Promise((r) => setTimeout(r, 1300))
    expect(cutImage).not.toHaveBeenCalled()
  })
})
