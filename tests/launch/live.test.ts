import { expect, it } from 'vitest'
import { createLiveSync } from '../../src/main/launch/live'

it('lê de 2 em 2 minutos, e logo que a Steam regista alguma coisa', async () => {
  let now = 0
  let running = [1, 2]
  const stamps: Record<number, string | null> = { 1: 'a', 2: null }
  const synced: number[][] = []
  const tick = createLiveSync({ running: () => running, stamp: async (id) => stamps[id], sync: async (ids) => void synced.push(ids), now: () => now, log: () => undefined }, 120_000)
  await tick()
  now = 10_000
  await tick()
  expect(synced).toEqual([])
  stamps[1] = 'b'
  now = 20_000
  await tick()
  expect(synced).toEqual([[1]])
  now = 120_000
  await tick()
  expect(synced).toEqual([[1], [2]])
  now = 140_000
  await tick()
  expect(synced).toEqual([[1], [2], [1]])
  // fechado e aberto outra vez: começa de novo
  running = []
  await tick()
  running = [1]
  now = 900_000
  await tick()
  expect(synced).toHaveLength(3)
})
