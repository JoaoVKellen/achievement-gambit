// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { GameCard } from '../../src/renderer/src/components/GameCard'
import { EmulationSection } from '../../src/renderer/src/screens/EmulationSettings'
import { LaunchProvider, useLauncher, actionLabel } from '../../src/renderer/src/launch'
import { installFakeApi } from './fakeApi'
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
    games: { ps1: 12 }
  }

  it('lista os emuladores e as pastas, e muda o emulador de um sistema', async () => {
    const api = installFakeApi({ getEmulation: vi.fn(async () => view) })
    render(<EmulationSection />)
    expect(await screen.findByText('C:\\Program Files\\PCSX2\\pcsx2-qt.exe')).toBeTruthy()
    expect(screen.getByText('12 jogos')).toBeTruthy()
    // só o juntado à mão se pode tirar
    expect(screen.getByRole('button', { name: 'Tirar DuckStation' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Tirar PCSX2' })).toBeNull()
    fireEvent.change(screen.getByRole('combobox', { name: 'Emulador para PlayStation' }), { target: { value: 'duckstation' } })
    await waitFor(() => expect(api.setSystemEmulator).toHaveBeenCalledWith('ps1', 'duckstation'))
    // sugere o primeiro sistema com emulador e ainda sem pasta (o RetroArch tem o núcleo da SNES)
    expect((screen.getByLabelText('Consola') as HTMLSelectElement).value).toBe('snes')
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
