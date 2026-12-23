// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { GameCard } from '../../src/renderer/src/components/GameCard'
import { EmulationSection, RetroSection } from '../../src/renderer/src/screens/EmulationSettings'
import { LaunchProvider, useLauncher, actionLabel } from '../../src/renderer/src/launch'
import { game, installFakeApi } from './fakeApi'
import { EmulationOptions } from '../../src/renderer/src/components/EmulationOptions'
import type { EmulationView, GameCard as GameCardData } from '../../src/shared/api'

const okami: GameCardData = {
  id: 7, name: 'Okami', coverUrl: 'https://thumbnails.libretro.com/Sony%20-%20PlayStation%202/Named_Boxarts/Okami%20(USA).png', steamAppId: null,
  platforms: ['emulacao'], preferredPlatform: 'emulacao', chosenPlatform: null, installedPlatforms: ['emulacao'], installed: true,
  hoursPlayed: 0, lastPlayedAt: null, achievementsUnlocked: 0, achievementsTotal: 0, hoursSource: 'app', accountLost: false, subscription: false, family: false,
  emulation: { system: 'ps2', systemShort: 'PS2', emulator: 'PCSX2', path: 'D:\\ROMs\\Okami (USA).iso' }
}

function PlayButton({ game }: { game: GameCardData }): JSX.Element {
  const l = useLauncher()
  return <button type="button" onClick={() => void l.start(game)}>Jogar já</button>
}

describe('Emulação no cartão', () => {
  it('mostra "PS2 · PCSX2" e a capa da caixa inteira', () => {
    render(<GameCard game={okami} onOpen={() => undefined} />)
    expect(screen.getByText('PS2 · PCSX2')).toBeTruthy()
    const art = screen.getByRole('button', { name: 'Abrir Okami' }) as HTMLButtonElement
    expect(art.style.background).toContain('Named_Boxarts')
    expect(art.style.background).toContain('no-repeat')
  })

  it('um jogo de emulação sem o ficheiro continua a dizer Jogar', () => {
    expect(actionLabel({ ...okami, installed: false, installedPlatforms: [] })).toBe('Jogar')
  })
})

describe('Jogar com vários emuladores', () => {
  it('pergunta o emulador e lembra a escolha para o sistema', async () => {
    const api = installFakeApi({
      play: vi.fn(async () => ({ ok: false, error: 'escolher-emulador' as const, system: 'ps1' as const, emulators: [{ id: 'duckstation' as const, name: 'DuckStation' }, { id: 'retroarch' as const, name: 'RetroArch' }] })),
      playEmulated: vi.fn(async () => ({ ok: true }))
    })
    render(<PlayButton game={{ ...okami, emulation: { ...okami.emulation!, system: 'ps1', systemShort: 'PS1', emulator: null } }} />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'Jogar já' }))
    const dialog = await screen.findByRole('dialog', { name: 'Escolher o emulador para jogar Okami' })
    expect(dialog.textContent).toContain('Tens 2 emuladores para PlayStation.')
    expect(api.play).toHaveBeenCalledWith(7, 'emulacao')
    fireEvent.click(screen.getByRole('button', { name: /DuckStation/ }))
    await waitFor(() => expect(api.playEmulated).toHaveBeenCalledWith(7, 'duckstation', true))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sem emulador, explica onde juntar um', async () => {
    installFakeApi({ play: vi.fn(async () => ({ ok: false, error: 'sem-emulador' as const, system: 'ps2' as const })) })
    render(<PlayButton game={okami} />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'Jogar já' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Definições › Emulação')
  })
})

describe('Definições › Emulação', () => {
  const view: EmulationView = {
    emulators: [
      { id: 'pcsx2', name: 'PCSX2', exePath: 'C:\\Program Files\\PCSX2\\pcsx2-qt.exe', systems: ['ps2'], manual: false },
      { id: 'duckstation', name: 'DuckStation', exePath: 'D:\\Emus\\duckstation-qt.exe', systems: ['ps1'], manual: true },
      { id: 'retroarch', name: 'RetroArch', exePath: 'D:\\RetroArch\\retroarch.exe', systems: ['ps1', 'snes'], manual: false }
    ],
    folders: [{ system: 'ps1', path: 'D:\\ROMs\\PS1' }],
    choices: {},
    games: { ps1: 12 },
    retro: { status: 'desligado', user: null, games: null, withFile: null, lastSync: null }
  }

  it('lista os emuladores e as pastas, e muda o emulador de um sistema', async () => {
    const api = installFakeApi({ getEmulation: vi.fn(async () => view) })
    render(<EmulationSection />)
    expect(await screen.findByText('C:\\Program Files\\PCSX2\\pcsx2-qt.exe')).toBeTruthy()
    expect(screen.getByText('12 jogos')).toBeTruthy()
    // só o juntado à mão se pode tirar
    expect(screen.getByRole('button', { name: 'Tirar DuckStation' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Tirar PCSX2' })).toBeNull()
    fireEvent.click(screen.getByRole('combobox', { name: 'Emulador para PlayStation' }))
    fireEvent.click(screen.getByRole('option', { name: 'DuckStation' }))
    await waitFor(() => expect(api.setSystemEmulator).toHaveBeenCalledWith('ps1', 'duckstation'))
    // sugere o primeiro sistema com emulador e ainda sem pasta (o RetroArch tem o núcleo da SNES)
    expect(screen.getByRole('combobox', { name: 'Consola' }).textContent).toBe('Super Nintendo')
  })

  it('explica porque não junta uma pasta de BIOS', async () => {
    installFakeApi({ getEmulation: vi.fn(async () => view), addRomFolder: vi.fn(async () => ({ ok: false as const, error: 'bloqueada' as const })) })
    render(<EmulationSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher a pasta dos jogos' }))
    expect((await screen.findByRole('status')).textContent).toContain('BIOS, firmware ou chaves')
  })

  it('explica que só conhece certos emuladores', async () => {
    installFakeApi({ getEmulation: vi.fn(async () => view), addEmulator: vi.fn(async () => ({ ok: false as const, error: 'desconhecido' as const })) })
    render(<EmulationSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Juntar emulador' }))
    expect((await screen.findByRole('status')).textContent).toContain('RetroArch, Dolphin, PCSX2')
  })
})

describe('Definições › Emulação › RetroAchievements', () => {
  const off = { status: 'desligado' as const, user: null, games: null, withFile: null, lastSync: null }

  it('liga com utilizador e chave e limpa a chave do ecrã', async () => {
    const api = installFakeApi()
    const onChange = vi.fn()
    render(<RetroSection view={off} onChange={onChange} />)
    const ligar = screen.getByRole('button', { name: 'Ligar' }) as HTMLButtonElement
    expect(ligar.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Utilizador do RetroAchievements'), { target: { value: 'Dikatra' } })
    fireEvent.change(screen.getByLabelText('Chave da Web API'), { target: { value: 'abc123' } })
    fireEvent.click(ligar)
    await waitFor(() => expect(api.connectRetro).toHaveBeenCalledWith('Dikatra', 'abc123'))
    await waitFor(() => expect(onChange).toHaveBeenCalled())
    expect((screen.getByLabelText('Chave da Web API') as HTMLInputElement).value).toBe('')
  })

  it('explica uma chave recusada', async () => {
    installFakeApi({ connectRetro: vi.fn(async () => ({ ok: false as const, error: 'recusada' as const })) })
    render(<RetroSection view={off} onChange={() => undefined} />)
    fireEvent.change(screen.getByLabelText('Utilizador do RetroAchievements'), { target: { value: 'Dikatra' } })
    fireEvent.change(screen.getByLabelText('Chave da Web API'), { target: { value: 'abc123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }))
    expect(await screen.findByText(/recusou a chave/)).toBeTruthy()
  })

  it('ligado: mostra a conta, os jogos e o botão Desligar', async () => {
    const api = installFakeApi()
    render(<RetroSection view={{ status: 'ligado', user: 'Dikatra', games: 14, withFile: 3, lastSync: 1 }} onChange={() => undefined} />)
    expect(screen.getByText('Ligado como Dikatra')).toBeTruthy()
    expect(screen.getByText(/14 jogos com conquistas, 3 com o ficheiro/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar' }))
    await waitFor(() => expect(api.disconnectRetro).toHaveBeenCalled())
  })
})

describe('Opções do jogo: jogo do RetroAchievements sem ficheiro', () => {
  it('diz que falta o ficheiro e guarda o que o jogador escolhe', async () => {
    const api = installFakeApi({ chooseRomFile: vi.fn(async () => ({ ok: true as const, path: 'E:\\Crash.cue' })) })
    const crash = { ...game, id: 5, name: 'Crash', platforms: ['emulacao' as const], emulation: { system: 'ps1' as const, systemShort: 'PS1', emulator: null, path: 'ra:11' } }
    render(<EmulationOptions game={crash} />)
    expect(screen.getByTestId('emu-file').textContent).toContain('Ainda sem ficheiro')
    fireEvent.click(screen.getByRole('button', { name: 'Escolher ficheiro' }))
    await waitFor(() => expect(api.chooseRomFile).toHaveBeenCalledWith(5))
    expect(await screen.findByText('Ficheiro guardado. Já podes jogar.')).toBeTruthy()
  })
})
