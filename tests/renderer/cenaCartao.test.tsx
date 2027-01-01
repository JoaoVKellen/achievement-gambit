// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { CodeResult, SceneFiles } from '../../src/shared/api'
import { cleanFriendPage } from '../../src/shared/friendPage'
import { ArtOwner } from '../../src/renderer/src/components/Cosmetics'
import { CodeSection } from '../../src/renderer/src/components/CodeField'
import { ProfileCard } from '../../src/renderer/src/components/ProfileCard'
import { cover, shards } from '../../src/renderer/src/cartao/desenho'
import { forgetScenes } from '../../src/renderer/src/cartao/ficheiros'
import { ART_FRAMES, CARD_SCENES } from '../../src/shared/cosmetics'
import { OPEN_SCENES } from '../../src/renderer/src/cartao/cenas'
import { portraitArea } from '../../src/renderer/src/cartao/retrato'
import { cardArt, frameArt } from '../../src/renderer/src/cosmeticArt'
import { fitFrame } from '../../src/renderer/src/luz/molduras'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { installFakeApi, profile } from './fakeApi'

const FILES: SceneFiles = { video: new Uint8Array([1]), canto: new Uint8Array([2]) }
const who = { name: 'Diogo', avatarUrl: null, status: 'Online', dot: 'online' as const, hasOurox: true }
const card = (custom: object, owner: string | null = null): JSX.Element => (
  <ArtOwner.Provider value={owner}><ProfileCard who={who} profile={null} statsKnown page={cleanFriendPage({ name: 'Diogo', custom })} /></ArtOwner.Provider>
)
beforeEach(() => {
  forgetScenes()
  // o ambiente dos testes não lê os bytes de um Blob
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
})

describe('cena no cartão', () => {
  it('sem cena escolhida não se pede nada', () => {
    const api = installFakeApi()
    render(card({}))
    expect(api.getCardScene).not.toHaveBeenCalled()
    expect(screen.queryByTestId('cena-cartao')).toBeNull()
  })

  it('no cartão de um amigo pede a dele e só aparece com os ficheiros', async () => {
    const api = installFakeApi({ getCardScene: vi.fn(async () => FILES) })
    render(card({ cardScene: 'pesca' }, '222222222222'))
    expect((await screen.findByTestId('cena-cartao')).dataset.scene).toBe('pesca')
    expect(api.getCardScene).toHaveBeenCalledWith('pesca', '222222222222')
  })

  it('se o servidor não a der, o cartão fica como sempre', async () => {
    const api = installFakeApi({ getCardScene: vi.fn(async () => null) })
    render(card({ cardScene: 'tempestade' }))
    await waitFor(() => expect(api.getCardScene).toHaveBeenCalled())
    expect(screen.queryByTestId('cena-cartao')).toBeNull()
    expect(screen.getByText('Diogo')).toBeTruthy()
  })

  it('os ficheiros pedem-se uma vez, mesmo a abrir o cartão várias vezes', async () => {
    const api = installFakeApi({ getCardScene: vi.fn(async () => FILES) })
    render(card({ cardScene: 'pesca' })).unmount()
    render(card({ cardScene: 'pesca' }))
    await screen.findByTestId('cena-cartao')
    expect(api.getCardScene).toHaveBeenCalledTimes(1)
  })
})

describe('cenas de todos', () => {
  it('não pedem ficheiros ao servidor', () => {
    const api = installFakeApi()
    render(card({ cardScene: 'buraco' }, '222222222222'))
    expect(screen.getByTestId('cena-cartao').dataset.scene).toBe('buraco')
    expect(api.getCardScene).not.toHaveBeenCalled()
  })

  it('cada uma tem quem a desenhe e as imagens de que precisa', () => {
    for (const { key, code } of CARD_SCENES) if (key !== 'nenhuma' && !code) {
      expect(OPEN_SCENES[key], key).toBeTruthy()
      for (const name of OPEN_SCENES[key]?.pictures ?? []) expect(cardArt(name), name).toBeTruthy()
    }
  })

  it('a fotografia do cartão só se pede com ele todo à vista', () => {
    const view = { width: 1000, height: 700 }
    expect(portraitArea({ left: 100, top: 50, width: 320, height: 400 }, view)).toEqual({ x: 100, y: 50, width: 320, height: 400 })
    expect(portraitArea({ left: 100, top: 400, width: 320, height: 400 }, view)).toBeNull()
    expect(portraitArea({ left: -20, top: 50, width: 320, height: 400 }, view)).toBeNull()
    expect(portraitArea({ left: 0, top: 0, width: 0, height: 0 }, view)).toBeNull()
  })
})

describe('molduras que mexem', () => {
  it('a do cartão e a da foto são independentes', () => {
    installFakeApi()
    render(card({ frame: 'arte-gelo', cardFrame: 'dragao', shape: 'escudo' }))
    expect(screen.getByTestId('moldura-cartao').dataset.frame).toBe('dragao')
    expect(screen.getByTestId('moldura-foto').dataset.frame).toBe('gelo')
  })

  it('sem escolher nada não há nenhuma', () => {
    installFakeApi()
    render(card({}))
    expect(screen.queryByTestId('moldura-cartao')).toBeNull()
    expect(screen.queryByTestId('moldura-foto')).toBeNull()
  })

  it('têm todas imagem', () => {
    for (const { key } of ART_FRAMES) for (const kind of ['foto', 'cartao'] as const) expect(frameArt(kind, key), `${kind}-${key}`).toBeTruthy()
  })

  it('na foto a figura não estica, e no cartão o buraco dela começa e acaba com ele', () => {
    // a mesma conta que o shader faz: de um ponto da tela para um ponto da figura
    const altura = (f: ReturnType<typeof fitFrame>, y: number): number => {
      const [top, hole, c] = f.uniforms.alto, [, a, , b] = f.uniforms.oco as number[]
      const v = (y - top) / hole, l = b - a, out = hole / (l * (1 - c))
      return v < 0 ? a + (y - top) / out : v > 1 ? b + (y - top - hole) / out : a + l * (v - (c * Math.sin(2 * Math.PI * v)) / (2 * Math.PI))
    }
    for (const { key } of ART_FRAMES) {
      const photo = fitFrame(key, 100, 100, 'foto')
      for (const y of [90, 300, 640, 900]) expect(altura(photo, y), key).toBeCloseTo(y - 84, 5)
      const f = fitFrame(key, 320, 400), k = f.width / (f.uniforms.tela as number[])[0]
      expect(altura(f, (3 - f.top) / k), key).toBeCloseTo((f.uniforms.oco as number[])[1], 3)
      expect(altura(f, (397 - f.top) / k), key).toBeCloseTo((f.uniforms.oco as number[])[3], 3)
    }
  })

  it('num cartão mais baixo os cantos ficam quase iguais e os lados é que encolhem', () => {
    const same = fitFrame('dragao', 320, 320 * 1.55)
    const short = fitFrame('dragao', 320, 330)
    expect(short.width).toBeCloseTo(same.width, 1)
    // o que fica por cima do cartão encolhe pouco, embora o cartão perca um terço da altura
    expect(-short.top / -same.top).toBeGreaterThan(0.85)
    expect(short.uniforms.alto[2]).toBeGreaterThan(0)
  })
})

describe('código nas Definições', () => {
  const type = (code: string): void => {
    fireEvent.change(screen.getByRole('textbox', { name: 'Código' }), { target: { value: code } })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }))
  }

  it('abre a cena e põe-na logo no cartão com um toque', async () => {
    const useCode = vi.fn(async (): Promise<CodeResult> => ({ ok: true, key: 'tempestade', name: 'Tempestade', scene: true }))
    const api = installFakeApi({ useCode })
    render(<CodeSection />)
    type('uma palavra')
    expect((await screen.findByRole('status')).textContent).toContain('Abriste Tempestade')
    expect(api.setProfileCustom).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Pôr no meu cartão' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledWith({ ...profile.custom, cardScene: 'tempestade' }))
    expect((await screen.findByRole('status')).textContent).toContain('Já está no teu cartão')
  })

  it('um código errado a seguir não deixa a mensagem de que já está no cartão', async () => {
    let answer: CodeResult = { ok: true, key: 'tempestade', name: 'Tempestade', scene: true }
    installFakeApi({ useCode: vi.fn(async () => answer) })
    render(<CodeSection />)
    type('uma palavra')
    fireEvent.click(await screen.findByRole('button', { name: 'Pôr no meu cartão' }))
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Já está no teu cartão'))
    answer = { ok: false, error: 'invalido' }
    type('outra')
    await screen.findByRole('alert')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('um tema da app usa-se logo com um toque', async () => {
    const api = installFakeApi({ useCode: vi.fn(async (): Promise<CodeResult> => ({ ok: true, key: 'urso', name: 'Dia de pesca', theme: true })) })
    render(<CodeSection />)
    type('uma palavra')
    expect((await screen.findByRole('status')).textContent).toContain('um tema para a app')
    expect(screen.queryByRole('button', { name: 'Pôr no meu cartão' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Usar este tema' }))
    await waitFor(() => expect(api.setAppearance).toHaveBeenCalledWith(expect.objectContaining({ custom: expect.objectContaining({ palette: 'urso' }) })))
  })

  it('um conjunto diz onde se escolhe, e um código errado diz porquê', async () => {
    let answer: CodeResult = { ok: false, error: 'espera' }
    installFakeApi({ useCode: vi.fn(async () => answer) })
    render(<CodeSection />)
    type('x')
    expect((await screen.findByRole('alert')).textContent).toBeTruthy()
    answer = { ok: true, key: 'veu', name: 'O véu' }
    type('y')
    expect((await screen.findByRole('status')).textContent).toContain('Abriste O véu')
    expect(screen.queryByRole('button', { name: 'Pôr no meu cartão' })).toBeNull()
  })
})

describe('escolher a cena no editor', () => {
  const openCard = async (): Promise<HTMLElement> => {
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const panel = screen.getByRole('complementary', { name: 'Editor do perfil' })
    fireEvent.click(within(panel).getByRole('tab', { name: 'Cartão' }))
    return panel
  }

  const names = (panel: HTMLElement): (string | null)[] => within(within(panel).getByRole('radiogroup', { name: 'Efeitos do cartão' })).getAllByRole('radio').map((b) => b.getAttribute('aria-label'))

  it('os efeitos de todos estão à vista, e nada denuncia os que abrem com código', async () => {
    const api = installFakeApi()
    render(<Profile />)
    const panel = await openCard()
    await waitFor(() => expect(api.listCardScenes).toHaveBeenCalled())
    expect(names(panel)).toEqual(CARD_SCENES.filter((s) => !s.code).map((s) => s.name))
    expect(names(panel)).toHaveLength(10)
  })

  it('os que se abriram com código juntam-se aos outros', async () => {
    const api = installFakeApi({ listCardScenes: vi.fn(async () => [{ key: 'pesca', name: 'Dia de pesca' }]) })
    render(<Profile />)
    const panel = await openCard()
    fireEvent.click(await within(panel).findByRole('radio', { name: 'Dia de pesca' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledWith(expect.objectContaining({ cardScene: 'pesca' })))
    expect(names(panel)).not.toContain('Tempestade')
  })

  it('a moldura do cartão escolhe-se com um toque e aparece logo', async () => {
    const api = installFakeApi()
    render(<Profile />)
    const panel = await openCard()
    fireEvent.click(within(within(panel).getByRole('radiogroup', { name: 'Moldura do cartão' })).getByRole('radio', { name: 'Ramos' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledWith(expect.objectContaining({ cardFrame: 'ramos' })))
  })
})

describe('enquadrar a cena', () => {
  // o vídeo tem 298 por 438; o cartão muda de altura com o que lá está
  it.each([[320, 470], [320, 330], [320, 620]])('%i por %i: enche o cartão sem esticar nem sair do vídeo', (W, H) => {
    for (const down of [0, 0.5, 1]) {
      const v = cover(W, H, down)
      expect(v.w / v.h).toBeCloseTo(W / H, 5)
      expect(v.k).toBeCloseTo(W / v.w, 5)
      expect(v.x).toBeGreaterThanOrEqual(0)
      expect(v.y).toBeGreaterThanOrEqual(0)
      expect(v.x + v.w).toBeLessThanOrEqual(298.001)
      expect(v.y + v.h).toBeLessThanOrEqual(438.001)
    }
  })

  it('as lâminas cobrem o cartão todo, sem buracos nem sobras', () => {
    const area = (p: [number, number][]): number => Math.abs(p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y }, 0)) / 2
    const pieces = shards(300, 440, [[150, 220, 0.1], [90, 100, 1.2], [200, 300, -0.7]])
    expect(pieces.length).toBeGreaterThanOrEqual(5)
    expect(pieces.reduce((a, p) => a + area(p), 0)).toBeCloseTo(300 * 440, 3)
  })
})
