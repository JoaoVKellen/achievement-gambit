// @vitest-environment jsdom
import type { SecretInfo } from '../../src/shared/api'
import { SCENES } from '../../src/shared/cosmetics'
import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef, type MutableRefObject } from 'react'
import { BigPicture, stageFor } from '../../src/renderer/src/bigpicture/BigPicture'
import { App } from '../../src/renderer/src/App'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { SkinContext } from '../../src/renderer/src/appStyle'
import type { PadEvent } from '../../src/renderer/src/gamepad'
import { MENUS } from '../../src/renderer/src/components/editor/menus'
import { card, game, installFakeApi, profile, settings } from './fakeApi'

const recent = [
  card({ id: 1, name: 'Dark Souls', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 300 }),
  card({ id: 2, name: 'Hades', lastPlayedAt: 200 }),
  card({ id: 3, name: 'Celeste', installed: true, installedPlatforms: ['steam'], lastPlayedAt: 100 })
]

function setup(over: Parameters<typeof installFakeApi>[0] = {}, padKind: 'xbox' | 'playstation' | 'switch' = 'xbox', connected = true, deck = false) {
  const api = installFakeApi({
    getHome: async () => ({ recentGames: recent, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
    getLibrary: async () => recent,
    ...over
  })
  const ref = createRef<((a: PadEvent) => void) | null>() as MutableRefObject<((a: PadEvent) => void) | null>
  ref.current = null
  const onExit = vi.fn()
  render(
    <LaunchProvider>
      <BigPicture actionRef={ref} padKind={padKind} padConnected={connected} switchConfirm="direita" solid={false} deck={deck} onExit={onExit} />
    </LaunchProvider>
  )
  const press = (a: PadEvent): void => { act(() => ref.current?.(a)) }
  return { api, press, onExit, ref }
}

describe('Big Picture', () => {
  it('sem comando ligado não mostra as teclas do comando', async () => {
    setup({}, 'xbox', false)
    expect(await screen.findByRole('button', { name: 'Sair do Big Picture' })).toBeTruthy()
    expect(screen.queryByTestId('bp-legend')).toBeNull()
    expect(screen.queryByText('Centro de controlo')).toBeNull()
  })

  it('o foco anda pela fila do Início e o destaque segue-o', async () => {
    const { press } = setup()
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Dark Souls')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hades' })).toBeTruthy())
    press('right')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hades')
    press('left')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dark Souls')
  })

  it('A abre a página do jogo, A outra vez joga pela loja do jogo e B volta', async () => {
    const { api, press } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    press('confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(1))
    await screen.findByRole('button', { name: /Jogar/ })
    press('confirm')
    await waitFor(() => expect(api.play).toHaveBeenCalledWith(1, 'steam'))
    press('back')
    expect(screen.queryByRole('button', { name: /Jogar/ })).toBeNull()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Dark Souls')
    expect(game.id).toBe(1)
  })

  it('A carregado no instante em que os jogos aparecem já abre o jogo', async () => {
    const { api, ref } = setup()
    // o observador corre logo a seguir ao desenho, antes dos efeitos que o React deixa para depois
    let pressed = false
    const seen = new MutationObserver(() => {
      if (pressed || !document.querySelector('button[aria-label="Hades"]')) return
      pressed = true
      ref.current?.('confirm')
    })
    seen.observe(document.body, { childList: true, subtree: true })
    try {
      await screen.findByRole('button', { name: 'Hades' })
      expect(pressed).toBe(true)
      await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(1))
    } finally {
      seen.disconnect()
    }
  })

  it('os ombros mudam de separador e o terceiro botão filtra os instalados', async () => {
    const { press } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    press('nextTab')
    expect(await screen.findByText('Biblioteca', { selector: 'span' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Hades' })).toBeTruthy()
    press('option')
    expect(screen.queryByRole('button', { name: 'Hades' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Celeste' })).toBeTruthy()
  })

  it('Definições: anda pelas linhas e muda valores só com o comando', async () => {
    const { api, press, onExit } = setup({ getSettings: async () => ({ ...settings, padCombo: ['view', 'menu'] }) })
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 4; i++) press('nextTab')
    await screen.findByRole('button', { name: 'Primeiro botão: View' })
    // antes do overlay estão o tema, o tamanho da letra, a Steam e "Todas as lojas"
    for (let i = 0; i < 4; i++) press('down')
    press('down')
    press('right')
    press('right')
    // salta o View, que já é o primeiro, e parte sempre do último valor
    expect(api.setPadCombo).toHaveBeenLastCalledWith(['view', 'r1'])
    expect(screen.queryByRole('button', { name: /Chat/ })).toBeNull()
    const focus = (name: RegExp): void => { for (let i = 0; i < 20 && !screen.getByRole('button', { name }).getAttribute('aria-current'); i++) press('down') }
    focus(/^Avisos de conquista/)
    press('confirm')
    expect(api.setNotifications).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }))
    focus(/^Procurar atualizações/)
    press('confirm')
    await waitFor(() => expect(api.checkForUpdates).toHaveBeenCalled())
    focus(/^Todas as definições/)
    press('confirm')
    expect(onExit).toHaveBeenCalled()
  })

  it('Definições no Windows: sem os botões da Steam Deck, com o chat', async () => {
    const { press } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 4; i++) press('nextTab')
    expect(await screen.findByRole('button', { name: /^Chat/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Primeiro botão/ })).toBeNull()
  })

  it('Perfil: edita-se só com o comando, com o resultado ao lado', async () => {
    const { api, press, onExit } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 3; i++) press('nextTab')
    await screen.findByRole('button', { name: 'Editar perfil' })
    press('confirm')
    expect(await screen.findByRole('img', { name: 'Como fica o teu perfil' })).toBeTruthy()
    const focus = (name: RegExp): void => { for (let i = 0; i < 60 && !screen.getByRole('button', { name }).getAttribute('aria-current'); i++) press('down') }
    // a moldura do nível 20 ainda está fechada no nível 12: a lista passa por cima dela
    focus(/^Moldura da foto/)
    press('right')
    expect(screen.getByRole('button', { name: 'Moldura da foto: Metal do nível' })).toBeTruthy()
    press('right')
    expect(screen.getByRole('button', { name: 'Moldura da foto: Chifres de ouro' })).toBeTruthy()
    for (let i = 0; i < 3; i++) press('left')
    expect(screen.getByRole('button', { name: 'Moldura da foto: Nenhuma' })).toBeTruthy()
    // as mudanças seguidas guardam-se uma vez só, com o último valor
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalledTimes(1))
    expect(api.setProfileCustom).toHaveBeenCalledWith(expect.objectContaining({ frame: 'nenhuma' }))
    focus(/^Cor do perfil/)
    press('right')
    press('right')
    expect(screen.getByRole('button', { name: 'Cor do perfil: Violeta' })).toBeTruthy()
    // os ombros saltam de menu: Moldura e efeitos, Disposição
    press('nextTab')
    press('nextTab')
    expect(screen.getByRole('button', { name: 'Montagem: Como agora' }).getAttribute('aria-current')).toBe('true')
    // por blocos e de volta: as secções continuam como estavam
    press('confirm')
    expect(screen.getByRole('button', { name: 'Montagem: Por blocos' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Números/ })).toBeNull()
    press('confirm')
    press('down')
    expect(screen.getByRole('button', { name: /^Números/ }).getAttribute('aria-current')).toBe('true')
    press('confirm')
    // fechar com mudanças por guardar guarda-as
    press('back')
    expect(api.setProfileCustom).toHaveBeenLastCalledWith(expect.objectContaining({ frame: 'nenhuma', accent: 'violeta', hidden: expect.arrayContaining(['numeros']) }))
    expect(await screen.findByRole('button', { name: 'Editar perfil' })).toBeTruthy()
    expect(onExit).not.toHaveBeenCalled()
    // por baixo do botão está a vitrine
    press('down')
    press('confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(1))
  })

  it('Perfil: os menus são os mesmos do modo normal, pela mesma ordem', async () => {
    const { press } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 3; i++) press('nextTab')
    await screen.findByRole('button', { name: 'Editar perfil' })
    press('confirm')
    await screen.findByRole('img', { name: 'Como fica o teu perfil' })
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['O teu estado', ...MENUS.map((m) => m.name), 'Mais'])
    for (const name of ['Forma do cabeçalho', 'Imagem do banner', 'Painéis', 'Cantos dos painéis', 'Abertura do perfil']) expect(screen.getByRole('button', { name: new RegExp(`^${name}: `) })).toBeTruthy()
  })

  it('Perfil: um tema muda tudo com um botão, e os abertos com código também aparecem', async () => {
    const veu = { set: { key: 'veu', name: 'O véu', colors: { acc: '#FF5148', ac2: '#5E0D12', cd: '#1A1114', fd: '#0C0709' }, look: { shape: 'escudo', nameFx: 'cortado', outline: 'x:veu' }, fx: null, frame: null }, art: {} } as SecretInfo
    const { api, press } = setup({
      listSecretSets: async () => [{ key: 'veu', name: 'O véu', blur: null, open: true }, { key: 'fechado', name: 'Fechado', blur: null, open: false }],
      getSecretSet: vi.fn(async () => veu)
    })
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 3; i++) press('nextTab')
    await screen.findByRole('button', { name: 'Editar perfil' })
    press('confirm')
    await screen.findByRole('img', { name: 'Como fica o teu perfil' })
    await waitFor(() => expect(api.getSecretSet).toHaveBeenCalledTimes(1))
    await act(async () => undefined)
    press('nextTab')
    expect(screen.getByRole('button', { name: /^Tema: Nenhum/ }).getAttribute('aria-current')).toBe('true')
    press('right')
    expect(screen.getByRole('button', { name: `Tema: ${SCENES[0].name}` })).toBeTruthy()
    press('left')
    press('left')
    expect(screen.getByRole('button', { name: 'Tema: O véu' })).toBeTruthy()
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenLastCalledWith(expect.objectContaining({ scene: 'x:veu', accent: '#FF5148', shape: 'escudo', nameFx: 'cortado', outline: 'x:veu' })))
    press('right')
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenLastCalledWith(expect.objectContaining({ scene: 'nenhum', accent: 'jogo', shape: 'circulo', outline: 'nenhuma' })))
  })

  it('Perfil: se não der para guardar, volta ao que estava e avisa', async () => {
    const { press } = setup({ setProfileStatus: async () => { throw new Error('x') } })
    await screen.findByRole('button', { name: 'Hades' })
    for (let i = 0; i < 3; i++) press('nextTab')
    await screen.findByRole('button', { name: 'Editar perfil' })
    press('confirm')
    press('right')
    expect(screen.getByRole('button', { name: 'Estado: Ocupado' })).toBeTruthy()
    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível guardar/)
    expect(screen.getByRole('button', { name: 'Estado: Automático' })).toBeTruthy()
  })

  it('o Menu abre o Centro de controlo e "Sair do Big Picture" sai', async () => {
    const { press, onExit } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    press('menu')
    expect(screen.getByRole('complementary', { name: 'Centro de controlo' })).toBeTruthy()
    press('down')
    press('down')
    press('confirm')
    expect(onExit).toHaveBeenCalled()
  })

  it('o botão Sair está sempre à vista e sai do Big Picture', async () => {
    const { press, onExit } = setup()
    await screen.findByRole('heading', { level: 1 })
    press('confirm') // entra na página de um jogo: o botão continua lá
    fireEvent.click(await screen.findByRole('button', { name: 'Sair do Big Picture' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('Esc sai do Big Picture; com o Centro de controlo aberto, fecha-o primeiro', async () => {
    const { press, onExit } = setup()
    await screen.findByRole('heading', { level: 1 })
    press('menu')
    expect(await screen.findByRole('complementary', { name: 'Centro de controlo' })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Centro de controlo' })).toBeNull())
    expect(onExit).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('sem comando, anda-se com as setas, Enter abre e Backspace volta', async () => {
    const { api, onExit } = setup({}, 'xbox', false)
    await screen.findByRole('button', { name: 'Hades' })
    const key = (...all: string[]): void => { for (const k of all) fireEvent.keyDown(document.activeElement ?? window, { key: k }) }
    key('ArrowRight')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hades')
    key('ArrowLeft', 'Enter')
    await screen.findByRole('button', { name: /Jogar/ })
    key('Enter')
    await waitFor(() => expect(api.play).toHaveBeenCalledTimes(1))
    key('Backspace')
    expect(screen.queryByRole('button', { name: /Jogar/ })).toBeNull()
    // para cima ficam os separadores; na procura, as teclas escrevem
    key('ArrowUp', 'ArrowRight')
    const search = await screen.findByRole('textbox', { name: 'Procurar na biblioteca' })
    search.focus()
    key('ArrowLeft', 'Backspace', 'Enter')
    expect(screen.getByRole('textbox', { name: 'Procurar na biblioteca' })).toBeTruthy()
    expect(onExit).not.toHaveBeenCalled()
  })

  it('com o rato, clicar em Voltar na página do jogo volta (não lança o jogo)', async () => {
    const { api, press } = setup()
    await screen.findByRole('button', { name: 'Hades' })
    press('confirm')
    await screen.findByRole('button', { name: /Jogar/ })
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(screen.queryByRole('button', { name: /Jogar/ })).toBeNull()
    expect(api.play).not.toHaveBeenCalled()
  })

  it('com o rato: clicar seleciona e o botão direito volta', async () => {
    const { api } = setup()
    const hades = await screen.findByRole('button', { name: 'Hades' })
    fireEvent.click(hades)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hades')
    fireEvent.click(hades)
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(2))
    fireEvent.contextMenu(screen.getByTestId('big-picture'))
    expect(screen.getByRole('button', { name: 'Hades' })).toBeTruthy()
  })

  it('mostra os botões do comando ligado (PlayStation: L1 e R1)', async () => {
    setup({}, 'playstation')
    await screen.findByRole('button', { name: 'Hades' })
    expect(screen.getByText('L1')).toBeTruthy()
    expect(screen.getByText('R1')).toBeTruthy()
  })
})

describe('Big Picture na Steam Deck', () => {
  const running = async () => ({ game: { id: 1, name: 'Dark Souls', steamAppId: null, coverUrl: null }, running: true, sessionStartedAt: 1, sessionUnlocks: 0, sessionXp: 0, tracker: { followed: [], suggestions: [], staleAt: null }, achievements: { total: 0, unlocked: 0 }, hotkey: '', padCombo: 'View + Menu' })

  it('o palco enche o ecrã 16:10 e continua inteiro numa TV e num ecrã largo', () => {
    expect(stageFor(1280, 800)).toEqual({ scale: 1280 / 1920, h: 1200 })
    expect(stageFor(3840, 2160)).toEqual({ scale: 2, h: 1080 })
    expect(stageFor(3440, 1440).h).toBe(1080)
  })

  it('com um jogo aberto por trás volta-se a ele, pelo botão ou pelo Centro de controlo', async () => {
    const { api, press } = setup({ getOverlay: running }, 'xbox', true, true)
    fireEvent.click(await screen.findByRole('button', { name: /Voltar a Dark Souls/ }))
    expect(api.returnToGame).toHaveBeenCalledTimes(1)
    press('menu')
    press('confirm')
    expect(api.returnToGame).toHaveBeenCalledTimes(2)
  })

  it('se não der para voltar, diz o que fazer', async () => {
    setup({ getOverlay: running, returnToGame: async () => false }, 'xbox', true, true)
    fireEvent.click(await screen.findByRole('button', { name: /Voltar a Dark Souls/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('botão STEAM')
  })

  it('fora da Deck não há botão de voltar ao jogo', async () => {
    const getOverlay = vi.fn(running)
    setup({ getOverlay })
    await screen.findByRole('button', { name: 'Hades' })
    await waitFor(() => expect(getOverlay).toHaveBeenCalled())
    expect(screen.queryByRole('button', { name: /Voltar a/ })).toBeNull()
  })

  it('o Esc não fecha a app; "Fechar o Ourox" fecha', async () => {
    const { onExit, press } = setup({}, 'xbox', true, true)
    await screen.findByRole('button', { name: 'Hades' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onExit).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Sair do Big Picture' })).toBeNull()
    press('menu')
    fireEvent.click(await screen.findByRole('button', { name: 'Fechar o Ourox' }))
    expect(onExit).toHaveBeenCalledTimes(1)
  })

  it('procura na biblioteca com o teclado da Steam, sem ligar a acentos', async () => {
    const { api, press } = setup({ getLibrary: async () => [...recent, card({ id: 9, name: 'Pokémon' })] }, 'xbox', true, true)
    await screen.findByRole('button', { name: 'Hades' })
    press('nextTab')
    press('search')
    const field = screen.getByRole('textbox', { name: 'Procurar na biblioteca' })
    expect(document.activeElement).toBe(field)
    expect(api.openSteamKeyboard).toHaveBeenCalled()
    fireEvent.change(field, { target: { value: 'pokemon' } })
    expect(screen.queryByRole('button', { name: 'Hades' })).toBeNull()
    press('confirm')
    expect(document.activeElement).not.toBe(field)
    press('confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(9))
    press('back')
    press('back')
    expect(screen.getByRole('button', { name: 'Hades' })).toBeTruthy()
  })

  it('L2 e R2 saltam várias linhas da biblioteca', async () => {
    const many = Array.from({ length: 30 }, (_, i) => card({ id: i + 1, name: `Jogo ${i + 1}`, lastPlayedAt: 100 - i }))
    const { api, press } = setup({ getLibrary: async () => many }, 'xbox', true, true)
    await screen.findByRole('button', { name: 'Hades' })
    press('nextTab')
    press('pageDown')
    press('confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(13))
  })
})

describe('ligar um comando no modo normal', () => {
  function fakePad(id: string) {
    const pad = { id, index: 0, connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
    return pad
  }
  const frames = async (n = 3): Promise<void> => {
    for (let i = 0; i < n; i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
  }

  it('pergunta se muda para o Big Picture; A aceita e põe em ecrã inteiro', async () => {
    const api = installFakeApi()
    const pad = fakePad('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')
    render(<App />)
    await screen.findByTestId('app-root')
    await frames()
    expect(await screen.findByText('Comando PlayStation ligado')).toBeTruthy()
    pad.buttons[0].pressed = true
    await frames()
    await waitFor(() => expect(api.setBigPicture).toHaveBeenCalledWith(true))
    expect(screen.getByTestId('big-picture')).toBeTruthy()
  })

  it('"Agora não" fecha o aviso e a app fica como estava', async () => {
    const api = installFakeApi()
    fakePad('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')
    render(<App />)
    await frames()
    fireEvent.click(await screen.findByRole('button', { name: /Agora não/ }))
    expect(screen.queryByText('Comando Xbox ligado')).toBeNull()
    expect(api.setBigPicture).not.toHaveBeenCalled()
  })

  it('com "Não fazer nada" não pergunta', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, bigPicture: { ...settings.bigPicture, onController: 'nunca' } }) })
    render(<App />)
    await screen.findByTestId('app-root')
    await frames()
    fakePad('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)')
    await frames()
    expect(screen.queryByText('Comando da Switch ligado')).toBeNull()
  })
})

describe('Big Picture com um tema de consola', () => {
  const themed = (k: 'torres' | 'onda' | 'encaixe', press: PadEvent[]) => async (): Promise<void> => {
    const { press: pad, api } = setupThemed(k)
    await screen.findByRole('region', { name: 'Últimos jogos' })
    for (const a of press) pad(a)
    pad('confirm')
    await waitFor(() => expect(api.getGame).toHaveBeenCalledWith(2))
  }
  const setupThemed = (k: 'torres' | 'onda' | 'encaixe'): { press: (a: PadEvent) => void; api: ReturnType<typeof installFakeApi> } => {
    const api = installFakeApi({
      getHome: async () => ({ recentGames: recent, recentUnlocks: [], badgesInProgress: [], closest: [], onThisDay: [], elsewhere: null, profile }),
      getLibrary: async () => recent
    })
    const ref = { current: null } as MutableRefObject<((a: PadEvent) => void) | null>
    render(
      <SkinContext.Provider value={k}>
        <LaunchProvider><BigPicture actionRef={ref} padKind="xbox" padConnected switchConfirm="direita" solid={false} onExit={() => undefined} /></LaunchProvider>
      </SkinContext.Provider>
    )
    return { api, press: (a) => { act(() => ref.current?.(a)) } }
  }
  it('Torres: anda para o lado', themed('torres', ['right']))
  it('Onda: anda para baixo, na lista', themed('onda', ['down']))
  it('Encaixe: anda para o lado, na fila', themed('encaixe', ['right']))
})
