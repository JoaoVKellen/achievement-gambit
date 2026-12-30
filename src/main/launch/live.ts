export interface LiveDeps {
  /** jogos abertos */
  running(): number[]
  /** muda quando a Steam regista alguma coisa no jogo; null = não se sabe */
  stamp(gameId: number): Promise<string | null>
  sync(gameIds: number[]): Promise<void>
  now(): number
  log(...args: unknown[]): void
}

/** Conquistas em direto: cada jogo aberto lê-se de `everyMs` em `everyMs`, e logo que a Steam regista alguma coisa nele. */
export function createLiveSync(d: LiveDeps, everyMs: number): () => Promise<void> {
  const seen = new Map<number, { at: number; stamp: string | null }>()
  let busy = false
  return async () => {
    if (busy) return
    busy = true
    try {
      const running = d.running()
      for (const id of [...seen.keys()]) if (!running.includes(id)) seen.delete(id)
      const due: number[] = []
      for (const id of running) {
        const stamp = await d.stamp(id).catch(() => null)
        const last = seen.get(id)
        const changed = last !== undefined && stamp !== null && stamp !== last.stamp
        if (last && !changed && d.now() - last.at < everyMs) continue
        // acabou de abrir: a primeira leitura é daí a everyMs
        seen.set(id, { at: d.now(), stamp: stamp ?? last?.stamp ?? null })
        if (last) due.push(id)
      }
      if (due.length > 0) await d.sync(due)
    } catch (e) {
      d.log('Recolha durante o jogo falhou', e)
    } finally {
      busy = false
    }
  }
}
