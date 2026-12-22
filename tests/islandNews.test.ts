import { describe, expect, it } from 'vitest'
import { EMPTY_QUEUE, NEWS_EXPIRES_MS, dropMessages, nextNews, pushNews, type IslandItem, type IslandQueue } from '../src/shared/islandNews'

const unlock = (name: string, xp = 10): IslandItem => ({ kind: 'toast', toast: { kind: 'unlock', gameName: 'Jogo', name, description: null, iconUrl: null, xp, rarityTier: 'comum', rarityPct: null, dark: true } })
const msg = (friendId: string, text = 'olá'): IslandItem => ({ kind: 'message', friendId, text })
const all = (items: IslandItem[], q: IslandQueue = EMPTY_QUEUE): IslandQueue => items.reduce((s, i) => pushNews(s, i, 1000), q)
const drain = (q: IslandQueue): IslandQueue['waiting'] => { const out = []; while (q.current) { out.push(q.current); q = nextNews(q, 1000) } return out }

describe('fila da ilha', () => {
  it('a conquista passa à frente da mensagem, que volta a seguir', () => {
    expect(drain(all([msg('a'), unlock('x')])).map((n) => n.kind)).toEqual(['toast', 'message'])
  })
  it('a música nova e o nome do jogo não esperam nem voltam', () => {
    expect(drain(all([{ kind: 'track' }, { kind: 'game', name: 'J' }, msg('a'), { kind: 'track' }])).map((n) => n.kind)).toEqual(['message'])
  })
  it('do mesmo amigo fica a última mensagem', () => {
    expect(drain(all([msg('a', '1'), msg('b', '1'), msg('a', '2'), msg('b', '2')])).map((n) => n.kind === 'message' && n.friendId + n.text)).toEqual(['a2', 'b2'])
  })
  it('dez conquistas seguidas juntam-se sem perder nenhuma nem o XP', () => {
    const seen = drain(all(Array.from({ length: 10 }, (_, i) => unlock(`c${i}`))))
    expect(seen).toHaveLength(4)
    let n = 0, xp = 0
    for (const s of seen) if (s.kind === 'toast' && (s.toast.kind === 'unlock' || s.toast.kind === 'summary')) { n += s.toast.kind === 'summary' ? s.toast.count : 1; xp += s.toast.xp }
    expect([n, xp]).toEqual([10, 100])
  })
  it('o que ficou velho à espera não aparece', () => {
    expect(nextNews(all([unlock('a'), unlock('b')]), 1000 + NEWS_EXPIRES_MS).current).toBeNull()
  })
  it('abrir o chat tira as mensagens e deixa as conquistas', () => {
    const q = dropMessages(all([msg('a'), msg('b')]), 1000)
    expect(q.current).toBeNull()
    expect(drain(dropMessages(all([msg('a'), unlock('x')]), 1000)).map((n) => n.kind)).toEqual(['toast'])
  })
})
