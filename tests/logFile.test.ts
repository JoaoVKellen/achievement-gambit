import { describe, expect, it } from 'vitest'
import { logLine } from '../src/main/logFile'

describe('registo da app', () => {
  it('uma linha com hora e nível; erros com a pilha', () => {
    const l = logLine(new Date('2026-12-22T12:00:00Z'), 'WARN', ['Arranque falhou', new Error('sem launcher')])
    expect(l.startsWith('2026-12-22T12:00:00.000Z WARN Arranque falhou Error: sem launcher')).toBe(true)
    expect(l.endsWith('\n')).toBe(true)
  })

  it('não guarda chaves nem tokens', () => {
    const l = logLine(new Date(0), 'WARN', ['GET https://api.x/?key=ABC123&y=seg&steamid=1 Authorization: Bearer eyJhbGc.x-y'])
    expect(l).not.toMatch(/ABC123|seg|eyJhbGc/)
    expect(l).toContain('steamid=1')
  })
})
