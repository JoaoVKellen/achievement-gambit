import { describe, it, expect } from 'vitest'
import { CHANGELOG, compareVersions, whatsNewSince } from '../src/shared/changelog'

describe('novidades da versão', () => {
  it('compara versões por números', () => {
    expect(compareVersions('0.10.0', '0.9.0')).toBeGreaterThan(0)
    expect(compareVersions('0.4.0', '0.4.0')).toBe(0)
  })
  it('a versão de package.json tem entrada nas novidades', async () => {
    const pkg = (await import('../package.json')).default as { version: string }
    expect(CHANGELOG.some((e) => e.version === pkg.version)).toBe(true)
  })
  it('mostra o que mudou desde a última versão vista, e nada se já foi vista', () => {
    const n = whatsNewSince('0.2.0', '0.4.0')
    expect(n?.version).toBe('0.4.0')
    expect(n?.items[0]).toContain('Ubisoft')
    expect(n?.items.some((x) => x.includes('Epic'))).toBe(true)
    expect(n?.items.some((x) => x.includes('vidro'))).toBe(false)
    expect(whatsNewSince('0.4.0', '0.4.0')).toBeNull()
    expect(whatsNewSince(null, '0.4.0')?.items.length).toBeLessThanOrEqual(8)
  })
})
