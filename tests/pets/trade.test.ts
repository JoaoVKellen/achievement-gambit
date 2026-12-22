import { describe, expect, it } from 'vitest'
import { emptyState, receiveFirstEgg, xpForLevel, type Pet, type PetState } from '../../src/shared/pets/core'
import { applyPull, proposeTrade, toTradePet, tradesOf } from '../../src/shared/pets/trade'
import { seededRng } from '../../src/shared/pets/rng'

const T0 = 1_800_000_000
const FRIEND = '222222222222'

function withProposal(): PetState {
  const s = receiveFirstEgg(emptyState(), 1000, T0, seededRng(1), 0)
  const first = { ...s.pets[0], hatched: true }
  const second: Pet = { ...first, id: 'p2', speciesId: 'brasa', xp: xpForLevel(12) }
  return proposeTrade({ ...s, pets: [first, second], activeId: first.id, nextId: 3 }, 'p2', FRIEND, 'Diogo', 'troca-0001', T0)
}

const answer = (speciesId: string) => ({
  recebidas: [],
  respostas: [{ id: 'troca-0001', para: '111111111111', de: FRIEND, resposta: 'aceite' as const, pet: { ...toTradePet(withProposal().pets[0]), speciesId }, em: T0 }],
  lidas: []
})

describe('ler respostas às minhas propostas', () => {
  it('uma resposta aceite aplicada é anunciada como lida', () => {
    const r = applyPull(withProposal(), answer('kitsu'), T0 + 60)
    expect(tradesOf(r.state).out).toEqual([])
    expect(tradesOf(r.state).acks).toMatchObject([{ id: 'troca-0001', to: FRIEND }])
  })

  it('com um pet que esta versão não conhece, fica à espera e não anuncia que leu', () => {
    const r = applyPull(withProposal(), answer('dragaonovo'), T0 + 60)
    expect(tradesOf(r.state).out).toHaveLength(1)
    expect(tradesOf(r.state).acks).toEqual([])
    // nem passados 7 dias o pet volta: a resposta aceite continua no servidor
    const later = applyPull(r.state, answer('dragaonovo'), T0 + 8 * 86400)
    expect(tradesOf(later.state).out).toHaveLength(1)
    expect(later.state.pets.map((p) => p.id)).not.toContain('p2')
  })
})
