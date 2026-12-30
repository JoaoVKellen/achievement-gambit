// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Game } from '../../src/renderer/src/screens/Game'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { installFakeApi, game } from './fakeApi'

describe('Game', () => {
  it('as conquistas Ourox vêm primeiro e ficam inteiras; o filtro é o das oficiais', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByText('Conquistas oficiais', { selector: 'h2' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Conquistas Ourox', 'Conquistas oficiais'])
    const names = (): string[] => ['Primeira sessão', 'Fim da saga', 'Lenda nórdica'].filter((n) => screen.queryByText(n))
    const choose = (label: string): void => {
      fireEvent.click(screen.getByRole('combobox', { name: 'Filtrar conquistas oficiais' }))
      fireEvent.click(screen.getByRole('option', { name: label }))
    }
    expect(names()).toEqual(['Primeira sessão', 'Fim da saga', 'Lenda nórdica'])
    choose('Desbloqueadas')
    expect(names()).toEqual(['Primeira sessão', 'Fim da saga'])
    choose('Por fazer')
    expect(names()).toEqual(['Primeira sessão', 'Lenda nórdica'])
    choose('Todas')
    expect(names()).toEqual(['Primeira sessão', 'Fim da saga', 'Lenda nórdica'])
  })

  it('sem conquistas oficiais diz-se, e não há filtro', async () => {
    installFakeApi({ getGame: vi.fn(async () => ({ ...game, official: [] })) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    expect(await screen.findByText('Este jogo não tem conquistas oficiais.')).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Filtrar conquistas oficiais' })).toBeNull()
  })

  it('mostra uma mensagem em português quando jogar falha', async () => {
    const api = installFakeApi()
    ;(api.play as ReturnType<typeof import('vitest').vi.fn>).mockResolvedValue({ ok: false, error: 'sem-executavel' })
    render(<Game id={game.id} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: /Jogar/ }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Este jogo não tem executável. Na página do jogo, usa Escolher executável.'))
  })
})

describe('Game SteamDB', () => {
  it('jogo Steam tem a ligação "Ver no SteamDB" que abre noutro separador', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    const link = await screen.findByRole('link', { name: 'Ver no SteamDB' })
    expect(link.getAttribute('href')).toBe('https://steamdb.info/app/570/')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noreferrer')
  })

  it('jogo sem imagem da Steam: Mudar imagem escolhe um ficheiro, e Imagem automática aparece depois', async () => {
    const wow = { ...game, steamAppId: null, coverUrl: null, platforms: ['battlenet' as const], preferredPlatform: 'battlenet' as const }
    const api = installFakeApi({
      getGame: vi.fn(async () => wow),
      setGameCover: vi.fn(async () => ({ ok: false as const, error: 'formato' as const }))
    })
    const { unmount } = render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Mudar imagem' }))
    await waitFor(() => expect(api.setGameCover).toHaveBeenCalledWith(wow.id, 'escolher'))
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Só dá para usar PNG, JPG, WebP ou GIF.')
    expect(screen.queryByRole('button', { name: 'Imagem automática' })).toBeNull()
    unmount()
    installFakeApi({ getGame: vi.fn(async () => ({ ...wow, coverUrl: `ourox-capa://jogo/${wow.id}?v=1` })) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    expect(await screen.findByRole('button', { name: 'Imagem automática' })).toBeTruthy()
    expect((screen.getByTestId('game-banner') as HTMLImageElement).getAttribute('src')).toBe(`ourox-capa://jogo/${wow.id}?v=1`)
  })

  it('jogo da Steam não mostra Mudar imagem', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByRole('link', { name: 'Ver no SteamDB' })
    expect(screen.queryByRole('button', { name: 'Mudar imagem' })).toBeNull()
  })

  it('jogo sem appid Steam não mostra a ligação', async () => {
    installFakeApi({ getGame: async () => ({ ...game, steamAppId: null, platforms: ['epic'], preferredPlatform: 'epic' }) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByRole('button', { name: /Jogar/ })
    expect(screen.queryByRole('link', { name: 'Ver no SteamDB' })).toBeNull()
  })
})

describe('Game banner', () => {
  it('tenta library_hero, depois header, depois cor sólida', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    let img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/library_hero.jpg')
    fireEvent.error(img)
    img = await screen.findByTestId('game-banner')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg')
    fireEvent.error(img)
    await waitFor(() => expect(screen.queryByTestId('game-banner')).toBeNull())
  })
})

describe('Game sem loja', () => {
  const nativeGame = {
    ...game, id: 5, name: 'Jogo Antigo', steamAppId: null, platforms: ['native' as const], preferredPlatform: 'native' as const,
    installedPlatforms: [], installed: false, official: [],
    native: { exePath: null, exeManual: false, launchArgs: null, folder: 'D:\\Velho\\Jogo Antigo' }
  }

  it('sem executável mostra Escolher executável, que abre a janela de escolha', async () => {
    const api = installFakeApi({ getGame: vi.fn(async () => nativeGame) })
    render(<Game id={5} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher executável' }))
    await waitFor(() => expect(api.chooseGameExe).toHaveBeenCalledWith(5))
  })

  it('Opções: muda o nome, guarda argumentos e tira da biblioteca depois de confirmar', async () => {
    const back = vi.fn()
    const api = installFakeApi({ getGame: vi.fn(async () => ({ ...nativeGame, installed: true, native: { ...nativeGame.native, exePath: 'D:\\Velho\\Jogo Antigo\\jogo.exe', exeManual: true } })) })
    render(<Game id={5} onBack={back} />, { wrapper: LaunchProvider })
    const opts = await screen.findByRole('button', { name: 'Opções' })
    expect(screen.queryByText('Opções do jogo')).toBeNull()
    fireEvent.click(opts)
    expect(opts.getAttribute('aria-expanded')).toBe('true')
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Jogo Bonito' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar nome' }))
    await waitFor(() => expect(api.renameGame).toHaveBeenCalledWith(5, 'Jogo Bonito'))
    fireEvent.change(screen.getByLabelText('Argumentos de arranque'), { target: { value: ' -windowed ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar argumentos' }))
    await waitFor(() => expect(api.setGameLaunchArgs).toHaveBeenCalledWith(5, '-windowed'))
    fireEvent.click(screen.getByRole('button', { name: 'Abrir pasta do jogo' }))
    await waitFor(() => expect(api.openGameFolder).toHaveBeenCalledWith(5))
    fireEvent.click(screen.getByRole('button', { name: 'Remover da biblioteca' }))
    expect(api.removeNativeGame).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar da biblioteca' }))
    await waitFor(() => expect(back).toHaveBeenCalled())
    expect(api.removeNativeGame).toHaveBeenCalledWith(5)
  })

  it('jogos de loja não têm Opções', async () => {
    installFakeApi()
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByRole('button', { name: /Jogar/ })
    expect(screen.queryByRole('button', { name: 'Opções' })).toBeNull()
  })
})

describe('Jogo de loja que a app não vê instalado', () => {
  it('Já instalado? Escolher .exe aponta o executável', async () => {
    const api = installFakeApi({ getGame: vi.fn(async () => ({ ...game, platforms: ['ea' as const], preferredPlatform: 'ea' as const, installedPlatforms: [], installed: false, steamAppId: null })) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Já instalado? Escolher .exe' }))
    await waitFor(() => expect(api.chooseGameExe).toHaveBeenCalledWith(1))
  })
})
