import { describe, it, expect } from 'vitest'
import { shouldCheckForUpdates } from '../../src/main/updates'

describe('shouldCheckForUpdates', () => {
  const real = { owner: 'joao', repo: 'achievement-gambit' }
  it('só corre na app instalada com owner e repo reais', () => {
    expect(shouldCheckForUpdates({ isPackaged: true, ...real })).toBe(true)
  })
  it('não corre em desenvolvimento', () => {
    expect(shouldCheckForUpdates({ isPackaged: false, ...real })).toBe(false)
  })
  it('não corre com marcadores de posição ou vazios', () => {
    expect(shouldCheckForUpdates({ isPackaged: true, owner: 'OWNER', repo: 'REPO' })).toBe(false)
    expect(shouldCheckForUpdates({ isPackaged: true, owner: '', repo: 'x' })).toBe(false)
    expect(shouldCheckForUpdates({ isPackaged: true, owner: 'x', repo: '  ' })).toBe(false)
  })
})
