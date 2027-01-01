// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { installFakeApi, settings } from './fakeApi'
import { applyTheme } from '../../src/shared/appStyle'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'

describe('aparência', () => {
  it('abre no escuro com vidro e blocos por defeito, com a barra de título própria', async () => {
    installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(root.getAttribute('data-look')).toBe('vidro')
    expect(root.getAttribute('data-layout')).toBe('blocos')
    expect(screen.getByTestId('title-bar')).toBeTruthy()
  })
  it('segue a escolha guardada (claro, sólido, contínuo)', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, appearance: { mode: 'claro', colors: 'jogo', look: 'solido', layout: 'continuo', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' } }) })
    render(<App />)
    const root = await screen.findByTestId('app-root')
    await waitFor(() => expect(root.getAttribute('data-theme')).toBe('light'))
    expect(root.getAttribute('data-look')).toBe('solido')
    expect(root.getAttribute('data-layout')).toBe('continuo')
  })
  it('os temas radicais trocam o menu, as bordas e a disposição, e continua a dar para navegar', async () => {
    for (const k of ['fanzine', 'secretaria', 'grimorio', 'cassete', 'neon', 'terminal', 'bd', 'novela', 'aero'] as const) {
      installFakeApi({ getSettings: async () => ({ ...settings, appearance: applyTheme(DEFAULT_APPEARANCE, k) }) })
      const { unmount } = render(<App />)
      const root = await screen.findByTestId('app-root')
      await waitFor(() => expect(root.getAttribute('data-skin')).toBe(k))
      expect(root.getAttribute('data-border')).toBe(k === 'cassete' ? 'cassete' : 'nenhuma')
      expect(screen.queryByTestId('taskbar') !== null).toBe(k === 'secretaria')
      const nav = screen.getByRole('navigation', { name: 'Navegação principal' })
      for (const name of ['Início', 'Biblioteca', 'Conquistas', 'Loja', 'Amigos', 'Perfil', 'Definições']) expect(within(nav).getByRole('button', { name }), `${k}: ${name}`).toBeTruthy()
      fireEvent.click(within(nav).getByRole('button', { name: 'Biblioteca' }))
      await waitFor(() => expect(within(nav).getByRole('button', { name: 'Biblioteca' }).getAttribute('aria-current')).toBe('page'))
      fireEvent.click(screen.getByRole('button', { name: /Mudar para o tema/ }))
      expect(root.getAttribute('data-skin')).toBeNull()
      unmount()
    }
  }, 20_000) // abre a app nove vezes
  it('a lua/sol da barra de título troca o tema e guarda', async () => {
    const api = installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    await screen.findByRole('button', { name: 'Ver biblioteca' })
    fireEvent.click(screen.getByRole('button', { name: 'Mudar para o tema claro' }))
    expect(root.getAttribute('data-theme')).toBe('light')
    expect(api.setAppearance).toHaveBeenCalledWith({ mode: 'claro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'grafite', lightTone: 'nevoa', platformLabels: 'nome' })
  })
  it('a barra lateral já não repete o logótipo e o nome da app', async () => {
    installFakeApi()
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    expect(nav.textContent).not.toContain('Ourox')
  })
  it('em Definições escolhe-se o tom do escuro e do claro; o claro passa a ativo', async () => {
    const api = installFakeApi()
    render(<App />)
    const root = await screen.findByTestId('app-root')
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    expect(screen.queryByRole('radiogroup', { name: 'Tom' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Mudar as peças' }))
    const dark = await screen.findByRole('radiogroup', { name: 'Tom' })
    expect(dark.querySelectorAll('[role=radio]').length).toBe(6)
    expect(screen.getByRole('radio', { name: 'Tom: Grafite' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Tom: Ardósia' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith({ mode: 'escuro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'ardosia', lightTone: 'nevoa', platformLabels: 'nome' })
    // o mesmo botão mostra os tons do claro e passa a app para ele
    expect(screen.queryByRole('radio', { name: 'Tom: Pedra' })).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Claro' })).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Claro' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Tom: Pedra' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith({ mode: 'claro', colors: 'jogo', look: 'vidro', layout: 'blocos', darkTone: 'ardosia', lightTone: 'pedra', platformLabels: 'nome' })
    expect(root.getAttribute('data-theme')).toBe('light')
  })
  it('os tons só aparecem no tema Ourox, e o escolhido fica guardado ao passar por outro tema', async () => {
    const { applyTheme } = await import('../../src/shared/appStyle')
    installFakeApi({ getSettings: async () => ({ ...settings, appearance: applyTheme({ ...settings.appearance, darkTone: 'ardosia' }, 'neon') }) })
    render(<App />)
    // o tema muda o menu quando as definições chegam: só depois se carrega nele
    await waitFor(() => expect(screen.getByTestId('app-root').getAttribute('data-palette')).toBe('neon'))
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    // a Aparência abre na última parte usada
    fireEvent.click(await screen.findByRole('button', { name: 'À tua medida' }))
    await screen.findByRole('radiogroup', { name: 'Cor da app' })
    expect(screen.queryByRole('radiogroup', { name: 'Tom' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Temas' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Tema Ourox' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mudar as peças' }))
    expect((await screen.findByRole('radio', { name: 'Tom: Ardósia' })).getAttribute('aria-checked')).toBe('true')
  })
  it('a barra de cima já não tem pesquisa e os Distintivos saíram da barra lateral', async () => {
    installFakeApi()
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    expect(nav.textContent).not.toContain('Distintivos')
    expect(screen.getByTestId('title-bar').querySelector('input')).toBeNull()
  })
  it('o Início abre com o banner de destaque: último jogo e notícia da Steam', async () => {
    const { game } = await import('./fakeApi')
    const api = installFakeApi({
      getHome: async () => ({ recentGames: [{ ...game, lastPlayedAt: 1_766_000_000 }], recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile: (await import('./fakeApi')).profile }),
      getNews: async () => [{ id: '42', gameId: 1, gameName: 'Dark Souls', steamAppId: 570, title: 'Patch 1.2', excerpt: 'Correções', date: 1_766_000_000 }]
    })
    render(<App />)
    const hero = await screen.findByRole('region', { name: 'Destaques' })
    expect(hero.textContent).toContain('Dark Souls')
    expect(hero.textContent).toContain('ÚLTIMO JOGADO')
    fireEvent.click(screen.getByRole('button', { name: 'Destaque seguinte' }))
    expect(hero.textContent).toContain('Patch 1.2')
    fireEvent.click(screen.getByRole('button', { name: 'Ler notícia' }))
    expect(api.openNews).toHaveBeenCalledWith(570, '42')
    expect(await screen.findByRole('button', { name: 'Dark Souls: Patch 1.2' })).toBeTruthy()
  })
})

describe('Biblioteca: voltar de um jogo', () => {
  it('mantém a loja, o estado e a pesquisa, e o botão de voltar diz de onde se veio', async () => {
    const { card: makeCard } = await import('./fakeApi')
    const getLibrary = vi.fn(async () => [makeCard({ id: 7, name: 'Zelda', platforms: ['nintendo', 'epic'], preferredPlatform: 'epic' })])
    installFakeApi({ getLibrary })
    render(<App />)
    const nav = await screen.findByRole('navigation', { name: 'Navegação principal' })
    fireEvent.click(within(nav).getByRole('button', { name: 'Biblioteca' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Switch' }))
    fireEvent.click(screen.getByRole('button', { name: 'Não instalados' }))
    fireEvent.change(screen.getByRole('searchbox', { name: 'Procurar jogos' }), { target: { value: 'zel' } })
    // com o filtro Switch, o cartão mostra a Nintendo Switch primeiro e a outra loja a seguir
    expect(await screen.findByText('Nintendo Switch')).toBeTruthy()
    expect(screen.getByText('+ Epic')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir Zelda' }))
    const content = screen.getByTestId('content')
    fireEvent.click(await within(content).findByRole('button', { name: 'Biblioteca' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Switch' }).getAttribute('aria-pressed')).toBe('true'))
    expect(screen.getByRole('button', { name: 'Não instalados' }).getAttribute('aria-pressed')).toBe('true')
    expect((screen.getByRole('searchbox', { name: 'Procurar jogos' }) as HTMLInputElement).value).toBe('zel')
    expect(getLibrary).toHaveBeenCalledWith({ search: 'zel', platform: 'nintendo', installedOnly: undefined, notInstalledOnly: true })
  })
})
