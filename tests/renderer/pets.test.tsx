// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { PetBattleView, PetCardView, PetLearnView, PetMoveView, PetsView } from '../../src/shared/api'
import { PetSection } from '../../src/renderer/src/components/PetSection'
import { installFakeApi, petsEmpty } from './fakeApi'

const mv = (kind: PetMoveView['kind'], kindName: string, name: string, power: number, over: Partial<PetMoveView> = {}): PetMoveView => ({
  kind, kindName, name, element: 'fogo', elementName: 'Fogo', power, accuracy: 100, priority: 0, pp: 10, maxPp: 10, description: `${kindName}.`, ...over
})
const MOVES: PetMoveView[] = [
  mv('basico', 'Básico', 'Garra Ardente', 55, { pp: 20, maxPp: 20 }),
  mv('forte', 'Forte', 'Labareda', 90, { accuracy: 90, pp: 5, maxPp: 5 }),
  mv('rapido', 'Rápido', 'Chama Veloz', 35, { priority: 1 }),
  mv('apoio', 'Apoio', 'Fervura', 0, { pp: 5, maxPp: 5 })
]
const learn = (m: PetMoveView, equipped: boolean, learned = true, learnPhaseName = 'Cria'): PetLearnView => ({ ...m, equipped, learned, learnPhaseName })
const LEARNSET: PetLearnView[] = [
  learn(MOVES[0], true),
  learn(MOVES[1], true),
  learn(MOVES[2], true, true, 'Jovem'),
  learn(mv('cobertura', 'Cobertura', 'Faísca Rápida', 55, { element: 'trovao', elementName: 'Trovão' }), false, false, 'Adulto'),
  learn(mv('defesa', 'Proteção', 'Escudo de Cinza', 0, { priority: 4, pp: 8, maxPp: 8 }), false),
  learn(MOVES[3], true)
]

function card(over: Partial<PetCardView> = {}): PetCardView {
  return {
    id: 'p1', speciesId: 'brasa', speciesName: 'Brasa', blurb: '', name: 'Brasa', nickname: null,
    element: 'fogo', elementName: 'Fogo', level: 12, phase: 'jovem', phaseName: 'Jovem', xp: 3000,
    xpLevelStart: 2880, xpNextLevel: 3380, rare: false, hatched: true,
    needs: { food: 70, water: 60, clean: 15, energy: 90 }, sleeping: false, mood: 'normal', home: 'ninho',
    stats: { hp: 40, atk: 25, def: 20, spd: 22 }, genes: { hp: 10, atk: 20, def: 5, spd: 31 },
    moves: MOVES,
    learnset: LEARNSET,
    wins: 2, losses: 1, breedReadyAt: null,
    ...over
  }
}

function started(pet: PetCardView, over: Partial<PetsView> = {}): PetsView {
  return { ...petsEmpty, started: true, pool: 120, active: pet, pets: [pet], ...over }
}

const battle: PetBattleView = {
  you: { name: 'Brasa', speciesId: 'brasa', element: 'fogo', level: 12, phase: 'jovem', hp: 40, maxHp: 40, status: null, counter: true, stages: { atk: 1, def: 0, spd: 0 }, rare: false },
  foe: { name: 'Musgo', speciesId: 'musgo', element: 'natureza', level: 11, phase: 'jovem', hp: 12, maxHp: 38, status: 'queimado', counter: false, stages: { atk: 0, def: -2, spd: 0 }, rare: false },
  opponentLabel: 'Treino',
  moves: card().moves,
  log: ['Brasa usou Labareda. É muito eficaz!'],
  turn: 3,
  winner: null,
  xpGained: null,
  fairLevel: null
}

const open = async (tab?: string): Promise<void> => {
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir o painel do pet' }))
  await screen.findByRole('dialog')
  if (tab) fireEvent.click(screen.getByRole('tab', { name: new RegExp(`^${tab}`) }))
}

describe('Pet no perfil', () => {
  it('sem pet, deixa escolher um de 3 ovos e mostra-o depois de o receber', async () => {
    const egg = card({ hatched: false, phase: 'ovo', phaseName: 'Ovo', level: 1, xp: 0 })
    const api = installFakeApi({ receivePetEgg: vi.fn(async () => started(egg)) })
    render(<PetSection />)
    expect(screen.queryByRole('button', { name: 'Abrir o painel do pet' })).toBeNull()
    expect(await screen.findByText('Escolhe o teu ovo')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Escolher o ovo \d$/ })).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: 'Escolher o ovo 2' }))
    await waitFor(() => expect(api.receivePetEgg).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Ovo misterioso')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Chocar · 50 XP' })).toBeTruthy()
    // a espécie fica escondida até chocar
    expect(screen.queryByText(/Brasa/)).toBeNull()
  })

  it('dá nome ao pet no quadrado do perfil', async () => {
    const pet = card()
    const api = installFakeApi({
      getPets: async () => started(pet),
      renamePet: vi.fn(async () => started({ ...pet, nickname: 'Pipoca', name: 'Pipoca' }))
    })
    render(<PetSection />)
    fireEvent.click(await screen.findByRole('button', { name: 'Dar nome' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Nome do pet' }), { target: { value: '  Pipoca ' } })
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(api.renamePet).toHaveBeenCalledWith('p1', 'Pipoca'))
    expect(await screen.findByText('Pipoca')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Mudar nome' })).toBeTruthy()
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
    expect(screen.getByText('Contra-ataque')).toBeTruthy()
    expect(screen.getByText('Ataque +1')).toBeTruthy()
    expect(screen.getByText('Defesa −2')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Labareda/ }))
    await waitFor(() => expect(api.petBattleMove).toHaveBeenCalledWith(1))
    expect(await screen.findByText('Ganhaste!')).toBeTruthy()
    expect(screen.getByText('O teu pet ganhou 40 XP.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    await waitFor(() => expect(api.leavePetBattle).toHaveBeenCalled())
    expect(await screen.findByRole('tab', { name: 'Lutas' })).toBeTruthy()
  })

  it('em Golpes escolhe os golpes que leva: no máximo 4, e os por aprender ficam fechados', async () => {
    const pet = card()
    const api = installFakeApi({ getPets: async () => started(pet), setPetMoves: vi.fn(async () => started(pet)) })
    render(<PetSection />)
    await open('Golpes')
    expect(screen.getByText(/\(4 de 4\)/)).toBeTruthy()
    expect(screen.getByText('Aprende em Adulto')).toBeTruthy()
    // com 4 levados, um quinto pede para tirar outro primeiro
    fireEvent.click(screen.getByRole('button', { name: 'Levar para a luta' }))
    expect(await screen.findByText('Já levas 4 golpes: tira um primeiro.')).toBeTruthy()
    expect(api.setPetMoves).not.toHaveBeenCalled()
    // tirar o golpe rápido
    const quick = screen.getByText('Chama Veloz').closest('div')!.parentElement!
    fireEvent.click(within(quick).getByRole('button', { name: 'Vai para a luta' }))
    await waitFor(() => expect(api.setPetMoves).toHaveBeenCalledWith('p1', ['basico', 'forte', 'apoio']))
  })

  it('contra um amigo diz que a luta é justa', async () => {
    const pet = card()
    installFakeApi({ getPets: async () => started(pet, { battle: { ...battle, opponentLabel: 'Kitsu de Rui', fairLevel: 30 } }) })
    render(<PetSection />)
    await open()
    expect(await screen.findByText(/Luta justa, os dois no nível 30/)).toBeTruthy()
  })
  it('na Coleção mostra as 25 espécies: as tuas, as vistas num amigo e silhuetas por descobrir', async () => {
    const pet = card()
    const friendPet = { speciesId: 'kitsu', nickname: null, level: 30, phase: 'adulto' as const, genes: { hp: 1, atk: 1, def: 1, spd: 1 }, rare: false }
    installFakeApi({ getPets: async () => started(pet, { friends: [{ friendId: 'f1', friendName: 'Rui', pet: friendPet, speciesName: 'Kitsu', element: 'sombra' }] }) })
    render(<PetSection />)
    await open('Coleção')
    expect(screen.getByText('1 de 25 descobertas')).toBeTruthy()
    const dex = screen.getByRole('heading', { name: 'Espécies' }).closest('section')!
    expect(within(dex).getAllByRole('listitem')).toHaveLength(25)
    expect(within(dex).getByLabelText('Brasa: Tens')).toBeTruthy()
    expect(within(dex).getByLabelText('Kitsu: Vista num amigo')).toBeTruthy()
    expect(within(dex).getAllByLabelText('Espécie por descobrir')).toHaveLength(23)
  })
})

describe('Trocas de pets', () => {
  const pet = card()
  const other = card({ id: 'p2', speciesId: 'kitsu', speciesName: 'Kitsu', name: 'Kitsu', level: 8, phase: 'cria' })
  const offered = card({ id: 'troca-t1', speciesId: 'geada', speciesName: 'Geada', name: 'Gelo', nickname: 'Gelo', level: 20 })
  const friends = [{ friendId: '222', friendName: 'Diogo', speciesName: 'Musgo', element: 'natureza', pet: { speciesId: 'musgo', nickname: null, level: 9, phase: 'cria' as const, genes: { hp: 1, atk: 1, def: 1, spd: 1 }, rare: false } }]

  it('aceitar dá o pet escolhido; o ativo não aparece para trocar', async () => {
    const api = installFakeApi({
      getPets: async () => started(pet, { pets: [pet, other], friends, trades: { available: true, incoming: [{ id: 't1', fromName: 'Diogo', pet: offered, at: 1 }], outgoing: [], pending: [], log: [] } }),
      answerPetTrade: vi.fn(async () => started(pet, { pets: [pet, offered] }))
    })
    render(<PetSection />)
    await open('Trocas')
    expect(screen.getByRole('tab', { name: 'Trocas (1)' })).toBeTruthy()
    expect(screen.getByText('Gelo')).toBeTruthy()
    expect(screen.getByText('Diogo propõe-te')).toBeTruthy()
    const give = screen.getByRole('combobox', { name: 'O pet que dás a Diogo' })
    expect(within(give).queryByRole('option', { name: /Brasa/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Aceitar' }))
    await waitFor(() => expect(api.answerPetTrade).toHaveBeenCalledWith('t1', true, 'p2'))
  })

  it('propor e cancelar uma troca', async () => {
    const v = started(pet, { pets: [pet, other], friends, trades: { available: true, incoming: [], outgoing: [{ id: 't9', toName: 'Diogo', pet: other, cancelling: false, at: 1 }], pending: [], log: [{ at: 1, text: 'Diogo recusou a troca: Kitsu voltou.' }] } })
    const api = installFakeApi({ getPets: async () => v, proposePetTrade: vi.fn(async () => v), cancelPetTrade: vi.fn(async () => v) })
    render(<PetSection />)
    await open('Trocas')
    fireEvent.click(screen.getByRole('button', { name: 'Propor troca' }))
    await waitFor(() => expect(api.proposePetTrade).toHaveBeenCalledWith('p2', '222'))
    expect(await screen.findByText('Proposto a Diogo, à espera de resposta')).toBeTruthy()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(api.cancelPetTrade).toHaveBeenCalledWith('t9'))
    expect(screen.getByText('Diogo recusou a troca: Kitsu voltou.')).toBeTruthy()
  })

  it('sem Discord ligado, explica como ligar', async () => {
    installFakeApi({ getPets: async () => started(pet, { pets: [pet, other], trades: { available: false, incoming: [], outgoing: [], pending: [], log: [] } }) })
    render(<PetSection />)
    await open('Trocas')
    expect(screen.getByText(/Liga o Discord em Definições/)).toBeTruthy()
    expect(screen.getByText(/Quando os teus amigos do Discord tiverem um pet/)).toBeTruthy()
  })
})
