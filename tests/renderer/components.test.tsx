// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RarityPill } from '../../src/renderer/src/components/RarityPill'
import { fireEvent } from '@testing-library/react'
import { GameCard } from '../../src/renderer/src/components/GameCard'
import type { GameCard as GameCardData } from '../../src/shared/api'
import { OriginBadge } from '../../src/renderer/src/components/OriginBadge'
import { AchievementRow } from '../../src/renderer/src/components/AchievementRow'
import { ach } from './fakeApi'

describe('RarityPill', () => {
  it('mostra a raridade com vírgula decimal portuguesa', () => {
    render(<RarityPill pct={0.8} />)
    expect(screen.getByText('Lendária · 0,8%')).toBeTruthy()
  })
  it('sem dados quando a percentagem é nula', () => {
    render(<RarityPill pct={null} />)
    expect(screen.getByText('Sem dados')).toBeTruthy()
  })
})

describe('OriginBadge', () => {
  it('mostra a plataforma, App ou Save conforme a origem', () => {
    const { rerender } = render(<OriginBadge origin="platform" platform="steam" />)
    expect(screen.getByText('Steam')).toBeTruthy()
    rerender(<OriginBadge origin="platform" platform="ubisoft" />)
    expect(screen.getByText('Ubisoft')).toBeTruthy()
    rerender(<OriginBadge origin="app" platform={null} />)
    expect(screen.getByText('App')).toBeTruthy()
    rerender(<OriginBadge origin="save" platform={null} />)
    expect(screen.getByText('Save')).toBeTruthy()
  })
})

describe('GameCard arte', () => {
  const card: GameCardData = {
    id: 1, name: 'Dark Souls', coverUrl: null, steamAppId: 570, platforms: ['steam'], preferredPlatform: 'steam',
    chosenPlatform: null, installedPlatforms: ['steam'], installed: true, hoursPlayed: 1, lastPlayedAt: null, achievementsUnlocked: 0, achievementsTotal: 0,
    hoursSource: 'app', accountLost: false, subscription: false, family: false
  }
  it('usa o header.jpg da Steam e cai para a cor sólida se falhar', () => {
    render(<GameCard game={card} onOpen={() => undefined} />)
    const img = screen.getByTestId('card-art')
    expect(img.getAttribute('src')).toBe('https://cdn.cloudflare.steamstatic.com/steam/apps/570/header.jpg')
    fireEvent.error(img)
    expect(screen.queryByTestId('card-art')).toBeNull()
    expect(screen.getByRole('button', { name: 'Abrir Dark Souls' })).toBeTruthy()
  })
  it('sem appid não mostra imagem', () => {
    render(<GameCard game={{ ...card, steamAppId: null }} onOpen={() => undefined} />)
    expect(screen.queryByTestId('card-art')).toBeNull()
  })
})

describe('AchievementRow e as regras de save', () => {
  it('marca as conquistas do RetroAchievements desbloqueadas em hardcore', () => {
    render(<AchievementRow a={ach({ id: 9, name: 'Sem continues', unlockedAt: 1_766_000_000, hardcore: true })} />)
    expect(screen.getByText('Hardcore')).toBeTruthy()
  })
  it('"Não verificável" substitui "Por confirmar" quando o save não regista a conquista', () => {
    render(<AchievementRow a={ach({ id: 1, name: 'Sem morrer', pending: true, saveState: 'unverifiable' })} />)
    expect(screen.getByText('Não verificável')).toBeTruthy()
    expect(screen.queryByText('Por confirmar')).toBeNull()
    expect(screen.getByText('O save do jogo não regista esta conquista')).toBeTruthy()
  })
  it('confirmada pelo save diz isso na data', () => {
    render(<AchievementRow a={ach({ id: 2, name: 'Capítulo 4', unlockedAt: 1_766_000_000, saveState: 'confirmed' })} />)
    expect(screen.getByText(/confirmada pelo save/)).toBeTruthy()
  })
})
