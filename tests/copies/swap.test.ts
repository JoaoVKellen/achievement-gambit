import { createHash } from 'node:crypto'
import { existsSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { applySwap, pending, recover, type SwapInput } from '../../src/main/copies/swap'
import { clean, put, tmp, tree } from './helpers'

const sha = (s: string): string => createHash('sha256').update(s).digest('hex')
const BEFORE = { 'slot1.sav': 'antigo 1', 'slot2.sav': 'antigo 2', 'só-antes.sav': 'sai' }
const AFTER = { 'slot1.sav': 'novo 1', 'slot2.sav': 'novo 2', 'sub/novo.sav': 'entra' }

let dir: string
let game: string
let log: string
beforeEach(() => {
  dir = tmp()
  game = join(dir, 'jogo')
  log = join(dir, 'trocas')
  put(game, BEFORE)
  put(join(dir, 'copia'), AFTER)
})
afterEach(() => clean(dir))

const inputs = (): SwapInput[] => [
  ...Object.entries(AFTER).map(([rel, text]) => ({ target: join(game, rel), had: rel in BEFORE, hash: sha(text), source: join(dir, 'copia', rel), mtimeMs: 1_700_000_000_000 })),
  { target: join(game, 'só-antes.sav'), had: true, hash: null, source: null, mtimeMs: 0 }
]
/** corre a troca e "desliga a luz" antes do passo n; devolve o passo, ou null se chegou ao fim */
async function cutAt(n: number): Promise<string | null> {
  let i = 0
  let at: string | null = null
  await applySwap(log, 7, inputs(), (name) => {
    if (i++ === n) { at = name; throw new Error('corte') }
  }).catch((e: Error) => { if (e.message !== 'corte') throw e })
  return at
}

describe('troca de um save', () => {
  it('troca tudo, mantém a data dos ficheiros e não deixa restos', async () => {
    expect(await cutAt(-1)).toBeNull()
    expect(tree(game)).toEqual(AFTER)
    expect(statSync(join(game, 'slot1.sav')).mtimeMs).toBe(1_700_000_000_000)
    expect(await pending(log)).toEqual([])
  })

  it('cortada em qualquer passo, fica sempre um save inteiro: o de antes ou o novo', async () => {
    const steps: string[] = []
    for (let n = 0; ; n++) {
      rmSync(game, { recursive: true, force: true })
      put(game, BEFORE)
      const at = await cutAt(n)
      if (at === null) break
      steps.push(at.split(' ')[0])
      const result = await recover(log, 7)
      expect(tree(game), at).toEqual(['limpar', 'fechar'].includes(at) ? AFTER : BEFORE)
      expect(result, at).toBe(at === 'diario' ? 'nada' : ['limpar', 'fechar'].includes(at) ? 'acabada' : 'desfeita')
      expect(await pending(log)).toEqual([])
    }
    expect(new Set(steps)).toEqual(new Set(['diario', 'preparar', 'afastar', 'por', 'feito', 'limpar', 'fechar']))
  })

  it('um ficheiro da cópia estragado para tudo antes de mexer no save', async () => {
    writeFileSync(join(dir, 'copia', 'slot2.sav'), 'lixo')
    await expect(applySwap(log, 7, inputs())).rejects.toThrow('não ficou igual')
    await recover(log, 7)
    expect(tree(game)).toEqual(BEFORE)
  })

  it('se o jogo gravou depois do corte, o que ele gravou fica', async () => {
    for (let n = 0; ; n++) {
      rmSync(game, { recursive: true, force: true })
      put(game, BEFORE)
      const at = await cutAt(n)
      if (at === null) break
      // só interessa a partir de o save já ter sido mexido
      if (!existsSync(join(game, 'slot1.sav.ourox-antigo'))) { await recover(log, 7); continue }
      writeFileSync(join(game, 'slot1.sav'), 'jogado depois')
      await recover(log, 7)
      expect(tree(game)['slot1.sav'], at).toBe('jogado depois')
      expect(Object.keys(tree(game)).filter((f) => f.includes('.ourox-')), at).toEqual([])
    }
  })
})
