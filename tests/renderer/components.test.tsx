// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RarityPill } from '../../src/renderer/src/components/RarityPill'
import { OriginBadge } from '../../src/renderer/src/components/OriginBadge'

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
