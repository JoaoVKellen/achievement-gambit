import { expect, it } from 'vitest'
import { GLASS_CSS } from '../../src/renderer/src/glass'

it('o fundo das janelas não fica preso à animação de entrada, senão o vidro lá dentro deixa de desfocar', () => {
  const rule = /\.ag-scrim\{animation:([^}]+)\}/.exec(GLASS_CSS)![1]
  // um elemento que fica com a opacidade da animação (both, forwards) tira o desfoque ao que tem dentro
  expect(rule).toMatch(/agFade/)
  expect(rule).not.toMatch(/both|forwards/)
})
