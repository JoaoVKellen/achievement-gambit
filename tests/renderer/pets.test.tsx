// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { App } from '../../src/renderer/src/App'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { petPage } from '../../src/renderer/src/pet/PetWindow'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { findSettings } from '../../src/renderer/src/settingsIndex'
import type { OverlayEvent } from '../../src/shared/api'
import type { PetUnlock, PieceUnlock } from '../../src/shared/pet/unlocks'
import { PIECES } from '../../src/shared/pet/outfits'
import { DEFAULT_PET, MISCHIEF_TEXT, PET_IDS, type PetSettings } from '../../src/shared/pet/settings'
import { installFakeApi, settings } from './fakeApi'

const PIECES_ALL: PieceUnlock[] = PIECES.map((piece) => ({ piece, open: true, goals: [] }))
const ALL: PetUnlock[] = PET_IDS.map((pet) => ({ pet, open: true, goals: [] }))
const setup = (p: Partial<PetSettings> = {}) => {
  const api = installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, pet: { ...DEFAULT_PET, ...p }, petUnlocks: ALL, pieceUnlocks: PIECES_ALL })), getPetApps: vi.fn(async () => [{ exe: 'spotify.exe', title: 'Spotify' }]) })
  render(<Settings initialTab="jogo" />)
  return api
}
describe('Definições › No jogo › Pet', () => {
  it('na Steam Deck não existe', async () => {
    installFakeApi()
    render(<Settings initialTab="jogo" />)
    await screen.findByText('Overlay')
    expect(screen.queryByText('Pet no ecrã')).toBeNull()
    expect(findSettings('kitsu', settings)).toEqual([])
  })
  it('escolher um calmo não pede nada', async () => {
    const api = setup()
    fireEvent.click(await screen.findByRole('button', { name: /Kitsu/ }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ pet: 'kitsu' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  it('um traquina pede permissão antes, e dizer que não também fica guardado', async () => {
    const api = setup()
    fireEvent.click(await screen.findByRole('button', { name: /Gelatina/ }))
    await screen.findByRole('alertdialog', { name: 'A Gelatina quer aspirar janelas' })
    fireEvent.click(screen.getByRole('button', { name: 'Agora não' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ allowed: [], asked: ['minimizar'] }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
  it('deixar liga só a traquinice desse pet', async () => {
    const api = setup({ pet: 'grifo' })
    fireEvent.click(await screen.findByRole('button', { name: 'Deixar' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ allowed: ['levar'], asked: ['levar'] }))
  })
  it('cada permissão liga e desliga, e há apps protegidas', async () => {
    const api = setup({ pet: 'kitsu', allowed: ['congelar'], asked: ['congelar'] })
    fireEvent.click(await screen.findByRole('button', { name: /Permissões dos pets/ }))
    for (const m of Object.values(MISCHIEF_TEXT)) expect(screen.getByRole('checkbox', { name: m.title })).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Congelar janelas' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ allowed: [], asked: ['congelar'] }))
    fireEvent.click(screen.getByRole('combobox', { name: 'Juntar uma app' }))
    fireEvent.click(screen.getByRole('option', { name: 'spotify.exe' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ safeApps: ['spotify.exe'] }))
  })
  it('vestir um pet guarda a peça sem mexer nos outros', async () => {
    const api = setup({ pet: 'kitsu', wear: { kitsu: { hat: 'coroa' }, sombra: { hat: 'oculos' } } })
    fireEvent.click(await screen.findByRole('button', { name: 'Vestir o pet' }))
    fireEvent.click(screen.getByRole('button', { name: 'Samurai' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ wear: { kitsu: { hat: 'coroa', outfit: 'kitsu-samurai' }, sombra: { hat: 'oculos' } } }))
    fireEvent.click(screen.getByRole('button', { name: 'Nada' }))
    await waitFor(() => expect(api.setPet).toHaveBeenLastCalledWith({ wear: { kitsu: { hat: null, outfit: 'kitsu-samurai' }, sombra: { hat: 'oculos' } } }))
  })
  it('um pet fechado mostra o que falta e não se escolhe', async () => {
    const petUnlocks = ALL.map((u) => (u.pet === 'ouro' ? { ...u, open: false, goals: [{ text: '10 jogos a 100%', now: 4, target: 10 }] } : u.pet === 'grifo' ? { ...u, open: false } : u))
    const api = installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, pet: DEFAULT_PET, petUnlocks })) })
    render(<Settings initialTab="jogo" />)
    const ouro = (await screen.findAllByRole('button', { name: /Ouro/ })).find((b) => b.className === 'ag-btn') as HTMLButtonElement
    expect(ouro.disabled).toBe(true)
    fireEvent.click(ouro)
    expect(api.setPet).not.toHaveBeenCalled()
    expect(screen.getByRole('progressbar', { name: 'Ouro: 10 jogos a 100%' }).getAttribute('aria-valuenow')).toBe('4')
    expect(screen.getByText(/Abre com um código/)).toBeTruthy()
    expect(api.refreshItems).toHaveBeenCalled()
  })
  it('uma roupa fechada diz o que falta e não se veste', async () => {
    const pieceUnlocks = PIECES_ALL.map((u) => (u.piece === 'kitsu-samurai' ? { ...u, open: false, goals: [{ text: '7 dias seguidos a jogar', now: 3, target: 7 }] } : u))
    installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, pet: { ...DEFAULT_PET, pet: 'kitsu' as const }, petUnlocks: ALL, pieceUnlocks })) })
    render(<Settings initialTab="jogo" />)
    await screen.findByText('Pet no ecrã')
    if (!screen.queryByRole('button', { name: 'Samurai' })) fireEvent.click(screen.getByRole('button', { name: 'Vestir o pet' }))
    expect((screen.getByRole('button', { name: 'Samurai' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/7 dias seguidos a jogar: 3 de 7/)).toBeTruthy()
  })
  it('o menu do pet abre as opções dele', async () => {
    let tell: (e: OverlayEvent) => void = () => undefined
    installFakeApi({ getSettings: vi.fn(async () => ({ ...settings, pet: DEFAULT_PET })), onOverlayEvent: vi.fn((cb: (e: OverlayEvent) => void) => { tell = cb; return () => undefined }) })
    render(<LaunchProvider><App /></LaunchProvider>)
    await waitFor(() => expect(tell).toBeTypeOf('function'))
    act(() => tell({ kind: 'open-pet' }))
    expect(await screen.findByText('Pet no ecrã')).toBeTruthy()
  })
  it('as janelas do pet reconhecem-se pelo endereço', () => {
    expect([petPage('?pet=pet'), petPage('?pet=efeitos'), petPage('?pet=1'), petPage('')]).toEqual(['pet', 'efeitos', null, null])
  })
})
