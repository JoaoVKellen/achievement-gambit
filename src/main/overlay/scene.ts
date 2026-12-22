import { sceneUsable, type SceneLight } from '../../shared/sceneLight'

/** depois de falhar 3 vezes seguidas, espera um minuto (a app fica com as cores da capa) */
const MAX_FAILS = 3
const PAUSE_MS = 60_000
/** uma leitura mais lenta do que isto espaça as seguintes, para não pesar no jogo */
const SLOW_MS = 150
const SLOW_WAIT_MS = 5000

/**
 * Lê a luz do jogo para o overlay: o ecrã em 32x18 pontos, só na memória, nunca guardado nem enviado.
 * Um pedido de cada vez; devolve null quando não dá (preto, vazio, erro ou outro ecrã).
 */
export function createSceneReader(opts: {
  /** os pontos do ecrã pedido (ver lightWindow.ts) */
  grab(displayId: number): Promise<SceneLight | null>
  /** ecrã onde está o overlay, ou null se não estiver à vista ou a opção estiver desligada */
  displayId(): number | null
  now?(): number
}): { read(): Promise<SceneLight | null> } {
  const now = opts.now ?? Date.now
  let busy: Promise<SceneLight | null> | null = null
  let fails = 0
  let waitUntil = 0
  let last: SceneLight | null = null
  let lastDisplay: number | null = null

  async function take(id: number): Promise<SceneLight | null> {
    const t = now()
    // a primeira leitura liga a captura e demora sempre mais: não conta como lenta
    const warm = last !== null && lastDisplay === id
    try {
      const scene = await opts.grab(id)
      last = sceneUsable(scene) ? scene : null
    } catch (e) {
      console.warn('Luz do jogo por ler', e)
      last = null
    }
    lastDisplay = id
    fails = last ? 0 : fails + 1
    if (fails >= MAX_FAILS) { fails = 0; waitUntil = now() + PAUSE_MS } else if (warm && now() - t > SLOW_MS) waitUntil = now() + SLOW_WAIT_MS
    return last
  }

  return {
    async read() {
      const id = opts.displayId()
      if (id === null) return null
      if (busy) return busy
      if (now() < waitUntil && id === lastDisplay) return last
      busy = take(id).finally(() => { busy = null })
      return busy
    }
  }
}
