import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, utimes } from 'node:fs/promises'
import { dirname, join, parse } from 'node:path'
import { copyChecked, hashFile, moveFile, writeWhole } from './files'
import { NEW_SUFFIX, OLD_SUFFIX } from './scan'

/**
 * Troca os ficheiros de um save de uma vez, com um diário em disco. Se a app parar a meio, recover() põe
 * tudo como estava ao voltar a abrir. Quem chama já tem de ter uma cópia confirmada do save atual.
 */
export interface SwapItem {
  target: string
  /** havia um ficheiro aqui antes */
  had: boolean
  /** o que lá fica; null = o ficheiro sai */
  hash: string | null
}
interface Journal { v: 1; gameId: number; phase: 'a-trocar' | 'feito'; items: SwapItem[] }

export interface SwapInput extends SwapItem {
  /** ficheiro da cópia */
  source: string | null
  mtimeMs: number
}

const file = (dir: string, gameId: number): string => join(dir, `troca-${gameId}.json`)
const newOf = (t: string): string => t + NEW_SUFFIX
const oldOf = (t: string): string => t + OLD_SUFFIX

/** step corre antes de cada passo (os testes param a troca aí). */
export async function applySwap(dir: string, gameId: number, inputs: SwapInput[], step: (name: string) => void = () => undefined): Promise<void> {
  const items = inputs.map(({ target, had, hash }) => ({ target, had, hash }))
  const journal = (phase: Journal['phase']): Promise<void> => writeWhole(file(dir, gameId), JSON.stringify({ v: 1, gameId, phase, items } satisfies Journal))
  step('diario')
  await journal('a-trocar')
  for (const i of inputs) {
    if (!i.source || !i.hash) continue
    step(`preparar ${i.target}`)
    await copyChecked(i.source, newOf(i.target), i.hash)
    const when = new Date(i.mtimeMs)
    await utimes(newOf(i.target), when, when)
  }
  for (const i of inputs) {
    if (i.had) {
      step(`afastar ${i.target}`)
      await moveFile(i.target, oldOf(i.target))
    }
    if (i.hash) {
      step(`por ${i.target}`)
      await moveFile(newOf(i.target), i.target)
    }
  }
  step('feito')
  await journal('feito')
  step('limpar')
  await clean(items)
  step('fechar')
  await rm(file(dir, gameId), { force: true })
}

async function clean(items: SwapItem[]): Promise<void> {
  for (const i of items) {
    await rm(newOf(i.target), { force: true })
    await rm(oldOf(i.target), { force: true })
  }
}

/** O disco onde está o ficheiro: a letra no Windows; em Linux, a pasta onde o cartão ou o disco externo aparece. */
const volumeOf = (path: string): string => /^\/(?:run\/media\/[^/]+|media\/[^/]+|mnt)\/[^/]+/.exec(path)?.[0] ?? parse(path).root

/** Acaba ou desfaz a troca que ficou a meio neste jogo. Pode repetir-se se também parar a meio. */
export async function recover(dir: string, gameId: number): Promise<'nada' | 'desfeita' | 'acabada' | 'mantida'> {
  const path = file(dir, gameId)
  if (!existsSync(path)) return 'nada'
  const j = JSON.parse(await readFile(path, 'utf8')) as Journal
  // sem o disco parecia que os ficheiros já não existiam, e o diário perdia-se
  if (j.items.some((i) => !existsSync(volumeOf(i.target)))) throw new Error('O disco do save não está ligado')
  let result: 'desfeita' | 'acabada' | 'mantida' = 'acabada'
  if (j.phase !== 'feito') {
    // o jogo pode ter sido aberto e gravado entretanto: o que ele gravou é o mais recente e fica
    let played = false
    for (const i of j.items) {
      const touched = !i.had || existsSync(oldOf(i.target))
      if (touched && existsSync(i.target) && (await hashFile(i.target)) !== i.hash) played = true
    }
    result = played ? 'mantida' : 'desfeita'
    for (const i of j.items) {
      if (i.had && existsSync(oldOf(i.target))) {
        // onde o jogo não gravou, o de antes volta; o que ele gravou não se toca
        if (!played || !existsSync(i.target)) {
          await mkdir(dirname(i.target), { recursive: true })
          await moveFile(oldOf(i.target), i.target)
        }
      } else if (!i.had && !played && !existsSync(newOf(i.target))) await rm(i.target, { force: true })
    }
    // decidido: se isto parar a meio da limpeza, a vez seguinte só limpa
    await writeWhole(path, JSON.stringify({ ...j, phase: 'feito' } satisfies Journal))
  }
  await clean(j.items)
  await rm(path, { force: true })
  return result
}

/** A troca chegou ao fim e só falta limpar os restos? */
export async function swapped(dir: string, gameId: number): Promise<boolean> {
  const text = await readFile(file(dir, gameId), 'utf8').catch(() => null)
  return text !== null && (JSON.parse(text) as Journal).phase === 'feito'
}

/** Jogos com uma troca por acabar. */
export async function pending(dir: string): Promise<number[]> {
  const names = await readdir(dir).catch(() => [] as string[])
  return names.map((n) => Number(/^troca-(\d+)\.json$/.exec(n)?.[1])).filter((n) => Number.isInteger(n))
}
