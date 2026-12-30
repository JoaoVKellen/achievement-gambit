// @vitest-environment jsdom
import { DEFAULT_WINDOWS } from '../../src/shared/windows'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { SETTINGS_INDEX, findSettings, revealSetting } from '../../src/renderer/src/settingsIndex'
import type { GamePricesView, SettingsView } from '../../src/shared/api'
import { card, installFakeApi, settings } from './fakeApi'

/** tudo o que pode aparecer nas Definições, para a lista da pesquisa se confirmar inteira */
const FULL: SettingsView = {
  ...settings, openAtLogin: false, padCombo: ['view', 'menu'], windows: { ...DEFAULT_WINDOWS }
}
const PRICES: GamePricesView = {
  status: 'ok', fetchedAt: 1_700_000_000, keys: { ggdeals: false }, cheapest: null, cheapestOfficial: null, official: [], keyshop: null, keyshops: [],
  allkeyshopUrl: null, ggdealsUrl: null, historyLow: null, historyLowKeys: null, owned: [], problems: []
}
const search = (q: string): void => { fireEvent.change(screen.getByRole('searchbox', { name: 'Procurar nas definições' }), { target: { value: q } }) }
const results = (): string[] => within(screen.getByRole('list', { name: 'Definições encontradas' })).getAllByRole('button').map((b) => b.textContent ?? '')

beforeEach(() => { Element.prototype.scrollIntoView = vi.fn() })

describe('Notificações num só separador', () => {
  it('tem os avisos de conquista, a ilha e os avisos do Discord, que saíram dos outros separadores', async () => {
    const onAppearanceChange = vi.fn()
    const api = installFakeApi()
    render(<Settings initialTab="avisos" onAppearanceChange={onAppearanceChange} />)
    expect(await screen.findByRole('checkbox', { name: /pop-up quando desbloqueio/ })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Ilha no jogo' })).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'Mostrar mensagens novas por cima do jogo' })).toBeTruthy()
    fireEvent.click(screen.getByRole('combobox', { name: 'Aviso de conquista' }))
    fireEvent.click(screen.getByRole('option', { name: 'Cartucho' }))
    expect(onAppearanceChange).toHaveBeenCalledWith(expect.objectContaining({ custom: expect.objectContaining({ toast: 'cartucho' }) }))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Mostrar as reações dos amigos' }))
    await waitFor(() => expect(api.setDiscordSettings).toHaveBeenCalledWith({ reactions: false }))
    fireEvent.click(screen.getByRole('tab', { name: 'Música e Discord' }))
    expect(await screen.findByRole('checkbox', { name: 'Partilhar o meu perfil Ourox com amigos' })).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Avisar quando chega uma mensagem' })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'No jogo' }))
    expect(screen.queryByRole('checkbox', { name: 'Ilha no jogo' })).toBeNull()
  })
})

describe('Procurar nas definições', () => {
  it('encontra sem acentos e por palavras parecidas, com o título à frente', () => {
    expect(findSettings('notificacoes som', FULL)[0].title).toBe('Som')
    expect(findSettings('ggdeals', FULL).map((e) => e.title)).toContain('Chave do GG.deals')
    expect(findSettings('barulho', FULL).map((e) => e.title)).toContain('Som')
    expect(findSettings('volume', FULL)[0].title).toBe('Volume')
    expect(findSettings('   ', FULL)).toEqual([])
  })

  it('não mostra o que este aparelho não tem', () => {
    expect(findSettings('iniciar com o windows', { ...FULL, openAtLogin: null })).toEqual([])
    expect(findSettings('modo de jogo', { ...FULL, padCombo: undefined }).map((e) => e.title)).not.toContain('Abrir no Modo de Jogo')
  })

  it('escolher um resultado abre o separador, abre o grupo fechado e vai até à linha', async () => {
    installFakeApi({ getSettings: async () => FULL })
    render(<Settings initialTab="geral" />, { wrapper: LaunchProvider })
    await screen.findByRole('tab', { name: 'Geral' })
    search('opacidade')
    expect(screen.queryByRole('tablist')).toBeNull()
    expect(results()[0]).toContain('Opacidade dos fixos')
    expect(results()[0]).toContain('No jogo')
    fireEvent.click(screen.getByRole('button', { name: /Opacidade dos fixos/ }))
    expect(screen.getByRole('tab', { name: 'No jogo' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('slider', { name: 'Opacidade dos widgets fixos' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement?.getAttribute('data-setting')).toBe('Opacidade dos fixos'))
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('')
  })

  it('Enter abre o primeiro, Esc limpa sem sair do ecrã, e diz quando não há nada', async () => {
    installFakeApi({ getSettings: async () => FULL })
    render(<Settings initialTab="geral" />, { wrapper: LaunchProvider })
    await screen.findByRole('tab', { name: 'Geral' })
    search('xyzzy')
    expect(screen.getByText(/Nada encontrado para "xyzzy"/)).toBeTruthy()
    const box = screen.getByRole('searchbox')
    expect(fireEvent.keyDown(box, { key: 'Escape' })).toBe(false)
    expect(screen.getByRole('tab', { name: 'Geral' })).toBeTruthy()
    search('bordas')
    fireEvent.submit(screen.getByRole('search'))
    expect(screen.getByRole('tab', { name: 'Aparência' }).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(document.activeElement?.getAttribute('data-setting')).toBe('Bordas'))
  })

  it.each([['com os botões da Steam Deck', FULL], ['num PC', { ...FULL, padCombo: undefined }]])('cada entrada da lista leva mesmo a uma linha que existe: %s', async (_, view) => {
    installFakeApi({ getSettings: async () => view })
    render(<Settings initialTab="geral" />, { wrapper: LaunchProvider })
    await screen.findByRole('tab', { name: 'Geral' })
    const lost: string[] = []
    for (const e of SETTINGS_INDEX.filter((x) => !x.when || x.when(view))) {
      search(e.title)
      const hit = within(screen.getByRole('list', { name: 'Definições encontradas' })).getAllByRole('button').find((b) => b.getAttribute('data-entry') === `${e.tab}/${e.title}`)
      if (!hit) { lost.push(`${e.title} (não aparece na pesquisa)`); continue }
      fireEvent.click(hit)
      await waitFor(() => expect(document.activeElement?.getAttribute('data-setting')).toBe(e.at ?? e.title), { timeout: 1500 }).catch(() => lost.push(e.title))
    }
    expect(lost).toEqual([])
  }, 60_000)
})

describe('ir até à linha', () => {
  afterEach(() => { vi.useRealTimers() })
  const missing = { tab: 'geral' as const, title: 'Uma linha que não está neste separador' }

  it('sair das Definições deixa de a procurar', async () => {
    installFakeApi({ getSettings: async () => FULL })
    const { unmount } = render(<Settings initialTab="geral" />, { wrapper: LaunchProvider })
    await screen.findByRole('tab', { name: 'Geral' })
    vi.useFakeTimers()
    revealSetting(missing)
    vi.advanceTimersByTime(200)
    unmount()
    const look = vi.spyOn(document, 'querySelectorAll')
    vi.advanceTimersByTime(3000)
    expect(look).not.toHaveBeenCalled()
    look.mockRestore()
  })

  it('escolher outra deixa de procurar a primeira', () => {
    vi.useFakeTimers()
    document.body.innerHTML = '<div id="settings-panel"><div data-setting="Som"></div></div>'
    revealSetting(missing)
    revealSetting({ tab: 'avisos', title: 'Som' })
    vi.advanceTimersByTime(100)
    expect(document.activeElement?.getAttribute('data-setting')).toBe('Som')
    const late = document.createElement('div')
    late.dataset.setting = missing.title
    document.getElementById('settings-panel')!.append(late)
    vi.advanceTimersByTime(3000)
    expect(document.activeElement?.getAttribute('data-setting')).toBe('Som')
    document.body.innerHTML = ''
  })
})

describe('Chaves', () => {
  it('estão as três em Lojas e contas, cada uma no seu grupo', async () => {
    installFakeApi({ getSettings: async () => FULL })
    render(<Settings initialTab="lojas" />)
    expect(await screen.findByRole('heading', { name: 'Chaves' })).toBeTruthy()
    for (const name of ['Chave da Steam', 'Chave do GG.deals', 'Chave da SteamGridDB']) expect(screen.getByRole('button', { name })).toBeTruthy()
    // os grupos lembram-se de abertos enquanto a app está aberta
    const fold = screen.getByRole('button', { name: 'Chave da SteamGridDB' })
    if (fold.getAttribute('aria-expanded') === 'false') fireEvent.click(fold)
    expect(screen.getByLabelText('Chave da SteamGridDB', { selector: 'input' })).toBeTruthy()
  })

  it('o separador Comprar de um jogo leva até à do GG.deals, já aberta', async () => {
    installFakeApi({ getSettings: async () => FULL, getGamePrices: vi.fn(async () => PRICES), getLibrary: vi.fn(async () => [card({ id: 1, name: 'Zelda' })]) })
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Biblioteca' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Zelda' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Comprar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Definições › Lojas e contas' }))
    expect((await screen.findByRole('tab', { name: 'Lojas e contas' })).getAttribute('aria-selected')).toBe('true')
    expect(await screen.findByLabelText('Chave do GG.deals', { selector: 'input' })).toBeTruthy()
  })
})
