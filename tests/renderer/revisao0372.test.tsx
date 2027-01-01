// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react'
import type { MutableRefObject } from 'react'
import { App } from '../../src/renderer/src/App'
import { AmbientArtContext, useAmbientArt } from '../../src/renderer/src/ambient'
import { BigPicture } from '../../src/renderer/src/bigpicture/BigPicture'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { useBannerStrip } from '../../src/renderer/src/placas/faixa'
import { cutImage } from '../../src/renderer/src/placas/corta'
import { BigPictureSection } from '../../src/renderer/src/screens/Settings'
import { LookLayers, LookProvider, useLook } from '../../src/renderer/src/themeArea'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { applyTheme } from '../../src/shared/appStyle'
import { BP_THEMES, type Appearance, type BpTheme, type OverlayEvent } from '../../src/shared/api'
import { DEFAULT_PET } from '../../src/shared/pet/settings'
import { card, installFakeApi, profile, settings } from './fakeApi'

vi.mock('../../src/renderer/src/placas/corta', async (real) => ({
  ...(await real<typeof import('../../src/renderer/src/placas/corta')>()),
  cutImage: vi.fn(), sizeOf: async () => ({ w: 1920, h: 480 }), blobOf: () => new Blob(), base64Of: async (b: Blob) => String(b.size)
}))

beforeEach(() => localStorage.clear())
afterEach(() => { cleanup(); vi.useRealTimers() })

const games = [1, 2, 3].map((id) => card({ id, name: `Jogo ${id}`, installed: id !== 2, installedPlatforms: id !== 2 ? ['steam'] : [], lastPlayedAt: 400 - id }))
function bigPicture(theme: BpTheme, over: Parameters<typeof installFakeApi>[0] = {}): { press: (...a: PadEvent[]) => void; exit: ReturnType<typeof vi.fn> } {
  installFakeApi({
    getSettings: async () => ({ ...settings, bigPicture: { ...settings.bigPicture, theme, sounds: false } }), getLibrary: async () => games,
    getHome: async () => ({ recentGames: games, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }), ...over
  })
  const ref = { current: null } as MutableRefObject<((a: PadEvent) => void) | null>
  const exit = vi.fn()
  render(<LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} onExit={exit} /></LaunchProvider>)
  return { exit, press: (...all) => { for (const a of all) act(() => ref.current?.(a)) } }
}

describe('Big Picture', () => {
  it('as Definições da janela têm todos os temas', () => {
    installFakeApi()
    render(<BigPictureSection value={{ ...settings.bigPicture, theme: 'cinema' }} />)
    const box = screen.getByRole('combobox', { name: 'Tema do Big Picture' })
    expect(box.textContent).toContain('Cinema')
    fireEvent.click(box)
    expect(screen.getAllByRole('option')).toHaveLength(BP_THEMES.length)
  })

  it('no Bolso, o Esc fecha o editor do perfil', async () => {
    const { press } = bigPicture('bolso')
    await screen.findByRole('button', { name: 'Jogo 1' })
    for (let i = 0; i < 6 && document.querySelector('.bo-i.on')?.getAttribute('aria-label') !== profile.name; i++) press('right')
    for (let i = 0; i < 6 && document.querySelector('.bo-i.on')?.getAttribute('aria-label') !== profile.name; i++) press('left')
    press('confirm')
    const open = (): boolean => screen.queryAllByText(/Editar perfil|O teu perfil/).length > 0 || document.querySelector('[role=tablist]') !== null
    await waitFor(() => expect(open()).toBe(true))
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(open()).toBe(false))
  })

  it('A em Perfil antes de ele chegar não deixa o ecrã vazio', async () => {
    const { press } = bigPicture('ourox', { getHome: () => new Promise(() => undefined) })
    await screen.findAllByText('Jogo 1')
    press('nextTab', 'nextTab', 'nextTab', 'confirm')
    press('prevTab')
    expect(await screen.findByText('Desbloqueadas recentemente')).toBeTruthy()
  })

  it('carregar num separador com o teclado aberto fecha-o', async () => {
    const { press } = bigPicture('cinema')
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Início' })).queryAllByRole('button').length).toBeGreaterThan(0))
    press('search')
    await screen.findByRole('group', { name: 'Teclado' })
    fireEvent.click(screen.getByRole('button', { name: 'Conquistas' }))
    await screen.findByText('Desbloqueadas recentemente')
    fireEvent.click(screen.getByRole('button', { name: 'Biblioteca' }))
    await screen.findByRole('group', { name: 'Jogos' })
    expect(screen.queryByRole('group', { name: 'Teclado' })).toBeNull()
  })

  it('no Cinema, passar o rato não faz a fila fugir; o clique escolhe', async () => {
    bigPicture('cinema')
    const row = await screen.findByRole('group', { name: 'Início' })
    const third = await within(row).findByRole('button', { name: 'Jogo 3' })
    fireEvent.mouseMove(third, { screenX: 5 })
    fireEvent.mouseEnter(third, { screenX: 9 })
    expect(third.getAttribute('aria-current')).toBeNull()
    fireEvent.click(third)
    expect(third.getAttribute('aria-current')).toBe('true')
  })
})

describe('aparência', () => {
  function Window({ a, scene }: { a: Appearance; scene: Parameters<typeof useLook>[1] }): JSX.Element {
    const look = useLook(a, scene)
    return <LookProvider look={look} setScene={() => undefined}><LookLayers look={look} /></LookProvider>
  }
  it('Cinema em pausa no modo claro não põe o cenário escuro por trás', () => {
    installFakeApi()
    const a = applyTheme(DEFAULT_APPEARANCE, 'cinema')
    const { rerender } = render(<Window a={a} scene={null} />)
    expect(screen.queryByTestId('palco-fundo')).toBeTruthy()
    rerender(<Window a={{ ...a, mode: 'claro' }} scene={null} />)
    expect(screen.queryByTestId('palco-fundo')).toBeNull()
  })
  it('o fundo escolhido para o perfil passa à frente do fundo HD', () => {
    installFakeApi()
    const t = applyTheme(DEFAULT_APPEARANCE, 'cinema')
    const a = { ...t, custom: { ...t.custom!, backdrop: 'aurora' as const } }
    const { rerender } = render(<Window a={a} scene={{ art: 'x.png' }} />)
    expect(screen.queryByTestId('wallpaper')).toBeTruthy()
    rerender(<Window a={a} scene={{ art: 'x.png', own: true }} />)
    expect(screen.queryByTestId('wallpaper')).toBeNull()
    expect(screen.getByTestId('ambient-art').style.backgroundImage).toContain('x.png')
  })
  it('um jogo sem imagem tira a arte do anterior; enquanto carrega, fica', () => {
    const set = vi.fn()
    const { rerender } = renderHook(({ url }: { url: string | null | undefined }) => useAmbientArt(url), {
      initialProps: { url: undefined as string | null | undefined }, wrapper: ({ children }) => <AmbientArtContext.Provider value={set}>{children}</AmbientArtContext.Provider>
    })
    expect(set).not.toHaveBeenCalled()
    rerender({ url: null })
    expect(set).toHaveBeenCalledWith(null)
  })
  it('o corte demorado de um GIF antigo não passa por cima do novo', async () => {
    vi.useFakeTimers()
    const api = installFakeApi()
    const done: ((b: Blob) => void)[] = []
    vi.mocked(cutImage).mockImplementation(() => new Promise((r) => { done.push(r) }))
    const custom = { plate: 'cena', scene: 'nenhum', bannerY: 50 } as never
    const { rerender } = renderHook(({ url }) => useBannerStrip({ banner: { kind: 'file', url }, hasStrip: false } as never, custom), { initialProps: { url: 'velho' } })
    await act(() => vi.advanceTimersByTimeAsync(1000))
    rerender({ url: 'novo' })
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(done).toHaveLength(2)
    done[1](new Blob(['22']))
    await act(() => vi.advanceTimersByTimeAsync(10))
    done[0](new Blob(['1']))
    await act(() => vi.advanceTimersByTimeAsync(10))
    expect(vi.mocked(api.setProfileMedia).mock.calls).toEqual([['faixa', { base64: '2' }]])
  })
})

it('pedir as opções do pet uma segunda vez volta ao separador certo e limpa a pesquisa', async () => {
  let tell: (e: OverlayEvent) => void = () => undefined
  installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, pet: DEFAULT_PET })), onOverlayEvent: vi.fn((cb: (e: OverlayEvent) => void) => { tell = cb; return () => undefined }) })
  render(<LaunchProvider><App /></LaunchProvider>)
  act(() => tell({ kind: 'open-pet' }))
  await screen.findByText('Pet no ecrã')
  fireEvent.click(screen.getByRole('tab', { name: 'Geral' }))
  await waitFor(() => expect(screen.queryByText('Pet no ecrã')).toBeNull())
  fireEvent.change(screen.getByPlaceholderText('Procurar nas definições'), { target: { value: 'som' } })
  act(() => tell({ kind: 'open-pet' }))
  expect(await screen.findByText('Pet no ecrã')).toBeTruthy()
  expect((screen.getByPlaceholderText('Procurar nas definições') as HTMLInputElement).value).toBe('')
})
