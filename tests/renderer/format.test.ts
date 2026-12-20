import { describe, it, expect } from 'vitest'
import { fmtDay, fmtNum, fmtPct } from '../../src/renderer/src/format'

describe('formatação pt-PT', () => {
  it('números com ponto de milhares e percentagens com vírgula', () => {
    expect(fmtNum(1200)).toBe('1.200')
    expect(fmtNum(840)).toBe('840')
    expect(fmtPct(0.8)).toBe('0,8%')
    expect(fmtPct(12)).toBe('12%')
  })
  it('datas: hoje, ontem e dia/mês', () => {
    const now = new Date(2026, 11, 20, 15, 0)
    expect(fmtDay(new Date(2026, 11, 20, 9).getTime() / 1000, now)).toBe('hoje')
    expect(fmtDay(new Date(2026, 11, 19, 23).getTime() / 1000, now)).toBe('ontem')
    expect(fmtDay(new Date(2026, 11, 18).getTime() / 1000, now)).toBe('18 dez')
  })
})
