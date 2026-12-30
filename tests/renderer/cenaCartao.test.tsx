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

  it('sem nenhuma aberta, nada denuncia que existem', async () => {
    const api = installFakeApi()
    render(<Profile />)
    const panel = await openCard()
    await waitFor(() => expect(api.listCardScenes).toHaveBeenCalled())
    expect(within(panel).queryByRole('radiogroup', { name: 'Cena do cartão' })).toBeNull()
  })

  it('mostra só as que já se abriram', async () => {
    const api = installFakeApi({ listCardScenes: vi.fn(async () => [{ key: 'pesca', name: 'Dia de pesca' }]) })
    render(<Profile />)
    const panel = await openCard()
    const group = await within(panel).findByRole('radiogroup', { name: 'Cena do cartão' })
    expect(within(group).getAllByRole('radio').map((b) => b.textContent)).toEqual(['Nenhuma', 'Dia de pesca'])
    fireEvent.click(within(group).getByRole('radio', { name: 'Dia de pesca' }))
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledWith(expect.objectContaining({ cardScene: 'pesca' })))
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
