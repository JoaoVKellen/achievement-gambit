// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FriendsPiece, comingSoon, daysUntil } from '../../src/renderer/src/components/HomePieces'
import type { WishlistItemView } from '../../src/shared/api'
import { discordView } from './fakeApi'

const now = new Date(2026, 11, 22, 23, 30)
const wish = (id: number, soon: WishlistItemView['soon'], owned = false): WishlistItemView => ({
  id, appId: id, title: `Jogo ${id}`, imageUrl: null, source: 'app', addedAt: 0, target: null, alert: false, official: null, keyshop: null, best: null, historyLow: null,
  atTarget: false, owned, allkeyshopUrl: null, ggdealsUrl: null, fetchedAt: null, soon
})

describe('peças do Início', () => {
  it('conta os dias só quando a loja dá o dia', () => {
    expect(daysUntil('31 dez 2026', now)).toBe(9)
    expect(daysUntil('1 abr 2027', now)).toBe(100)
    expect(daysUntil('T1 2027', now)).toBeNull()
    expect(daysUntil(null, now)).toBeNull()
  })
  it('a sair em breve: os mais perto primeiro, sem os que já saíram ou já tens', () => {
    const list = comingSoon([wish(1, { date: null }), wish(2, { date: '2027' }), wish(3, { date: '23 dez 2026' }), wish(4, null), wish(5, { date: '1 jan 2027' }, true)], now)
    expect(list.map((x) => [x.item.id, x.text])).toEqual([[3, 'Sai amanhã'], [2, 'Previsto: 2027'], [1, 'Data por anunciar']])
  })
  it('amigos a jogar: só os que estão num jogo; sem nenhum, a peça não aparece', () => {
    const { container } = render(<FriendsPiece friends={discordView.friends} onOpen={vi.fn()} onProfile={vi.fn()} now={1_766_000_000_000 + 40 * 60_000} />)
    expect(screen.getByText('Peggle, há 40 min')).toBeTruthy()
    expect(container.querySelectorAll('button')).toHaveLength(1)
    expect(render(<FriendsPiece friends={[]} onOpen={vi.fn()} onProfile={vi.fn()} />).container.textContent).toBe('')
  })
})
