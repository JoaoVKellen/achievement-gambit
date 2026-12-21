// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { PetBattleView, PetCardView, PetsView } from '../../src/shared/api'
import { PetSection } from '../../src/renderer/src/components/PetSection'
import { installFakeApi, petsEmpty } from './fakeApi'

function card(over: Partial<PetCardView> = {}): PetCardView {
  return {
    id: 'p1', speciesId: 'brasa', speciesName: 'Brasa', blurb: '', name: 'Brasa', nickname: null,
    element: 'fogo', elementName: 'Fogo', level: 12, phase: 'jovem', phaseName: 'Jovem', xp: 3000,
    xpLevelStart: 2880, xpNextLevel: 3380, rare: false, hatched: true,
    needs: { food: 70, water: 60, clean: 15, energy: 90 }, sleeping: false, mood: 'normal', home: 'ninho',
    stats: { hp: 40, atk: 25, def: 20, spd: 22 }, genes: { hp: 10, atk: 20, def: 5, spd: 31 },
    moves: [
      { name: 'Faísca', kind: 'basico', power: 55, accuracy: 100, pp: 25, maxPp: 25, description: 'Golpe de fogo.' },
      { name: 'Labareda', kind: 'forte', power: 90, accuracy: 90, pp: 5, maxPp: 5, description: 'Pode queimar.' },
      { name: 'Escudo de Brasas', kind: 'defesa', power: 0, accuracy: 100, pp: 5, maxPp: 5, description: 'Corta o dano a metade.' },
      { name: 'Aquecer', kind: 'apoio', power: 0, accuracy: 100, pp: 8, maxPp: 8, description: 'Sobe o ataque.' }
    ],
    wins: 2, losses: 1, breedReadyAt: null,
    ...over
  }
}

function started(pet: PetCardView, over: Partial<PetsView> = {}): PetsView {
  return { ...petsEmpty, started: true, pool: 120, active: pet, pets: [pet], ...over }
}

const battle: PetBattleView = {
  you: { name: 'Brasa', speciesId: 'brasa', element: 'fogo', level: 12, phase: 'jovem', hp: 40, maxHp: 40, status: null, shielded: false, rare: false },
  foe: { name: 'Musgo', speciesId: 'musgo', element: 'natureza', level: 11, phase: 'jovem', hp: 12, maxHp: 38, status: 'queimado', shielded: false, rare: false },
  opponentLabel: 'Treino',
  moves: card().moves,
  log: ['Brasa usou Labareda. É muito eficaz!'],
  turn: 3,
  winner: null,
  xpGained: null
}

const open = async (tab?: string): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir o painel do pet' }))
  await screen.findByRole('dialog')
  if (tab) fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${tab}`) }))
}

describe('Pet no perfil', () => {
  it('sem pet, oferece o ovo e mostra-o depois de o receber', async () => {
    const egg = card({ hatched: false, phase: 'ovo', phaseName: 'Ovo', level: 1, xp: 0 })
    installFakeApi({ receivePetEgg: async () => started(egg) })
    render(<PetSection />)
    expect(screen.queryByRole('button', { name: 'Abrir o painel do pet' })).toBeNull()
    fireEvent.click(await screen.findByRole('button', { name: 'Receber o ovo' }))
    expect(await screen.findByText('Ovo misterioso')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Chocar · 50 XP' })).toBeTruthy()
    // a espécie fica escondida até chocar
    expect(screen.queryByText(/Brasa/)).toBeNull()
  })

  it('o quadrado do perfil cuida dele: comida gasta da reserva, a água é de graça', async () => {
    const pet = card()
    const api = installFakeApi({
      getPets: async () => started(pet),
      feedPet: vi.fn(async () => started({ ...pet, needs: { ...pet.needs, food: 100 } }, { pool: 70 })),
      waterPet: vi.fn(async () => started({ ...pet, needs: { ...pet.needs, water: 100 } }, { pool: 70 }))
    })
    render(<PetSection />)
    expect(await screen.findByText('120 XP na reserva')).toBeTruthy()
    expect(screen.getByText('Jovem · Nv. 12')).toBeTruthy()
    // a higiene está baixa: o anel avisa no nome
    expect(screen.getByRole('button', { name: 'Dar banho. Banho a 15%' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Dar comida \(50 XP\)/ }))
    await waitFor(() => expect(api.feedPet).toHaveBeenCalledWith('p1'))
    expect(await screen.findByText('70 XP na reserva')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /^Dar água/ }))
    await waitFor(() => expect(api.waterPet).toHaveBeenCalledWith('p1'))
  })

  it('sem XP suficiente, não deixa dar comida; a dormir, só deixa acordar', async () => {
    installFakeApi({ getPets: async () => started(card({ sleeping: true }), { pool: 20 }) })
    render(<PetSection />)
    const food = await screen.findByRole('button', { name: /Comida a/ })
    expect((food as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: /Água a/ }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: /^Acordar/ }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('o botão do canto abre o painel completo, que fecha com Esc', async () => {
    const homes = [{ id: 'ninho', name: 'Ninho', level: 1, unlocked: true }, { id: 'vulcao', name: 'Vulcão', level: 25, unlocked: false }]
    installFakeApi({ getPets: async () => started(card(), { homes }) })
    render(<PetSection />)
    await open('Casinhas')
    const locked = screen.getByRole('button', { name: 'Vulcão: abre quando um pet chegar ao nível 25' })
    expect((locked as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('uma luta de treino no painel: golpes, registo e fim', async () => {
    const pet = card()
    const api = installFakeApi({
      getPets: async () => started(pet),
      startPetBattle: async () => battle,
      petBattleMove: vi.fn(async () => ({ ...battle, foe: { ...battle.foe, hp: 0 }, winner: 'you' as const, xpGained: 40, log: ['Musgo desmaiou.'] })),
      leavePetBattle: vi.fn(async () => started(pet))
    })
    render(<PetSection />)
    await open('Lutas')
    fireEvent.click(screen.getByRole('button', { name: 'Treinar com um pet selvagem' }))
    expect(await screen.findByText('Luta: Treino')).toBeTruthy()
    expect(screen.getByText('Brasa usou Labareda. É muito eficaz!')).toBeTruthy()
    expect(screen.getByText('Queimado')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Labareda/ }))
    await waitFor(() => expect(api.petBattleMove).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Ganhaste!')).toBeTruthy()
    expect(screen.getByText('O teu pet ganhou 40 XP.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(api.leavePetBattle).toHaveBeenCalled())
    expect(await screen.findByRole('tab', { name: 'Lutas' })).toBeTruthy()
  })
})
