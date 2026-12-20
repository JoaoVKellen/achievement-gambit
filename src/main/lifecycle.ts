/** Decisões do ciclo de vida da app, sem Electron (testáveis). */

export interface QuitState {
  /** há um jogo a ser vigiado (arranque pendente ou sessão aberta) */
  watcherActive: boolean
  /** recolhas ao fechar um jogo ainda a decorrer */
  pendingCloseSyncs?: number
}

/** Sem janelas: só se sai quando nada está a ser vigiado nem a recolher. */
export function shouldQuitOnAllClosed(s: QuitState): boolean {
  return !s.watcherActive && (s.pendingCloseSyncs ?? 0) === 0
}

/** Uma segunda instância precisa de nova janela se a principal não existe ou foi destruída. */
export function needsWindow(win: { isDestroyed(): boolean } | null): boolean {
  return win === null || win.isDestroyed()
}

export interface CoalescingRunner {
  /** Corre já se estiver parado; senão agenda um único seguimento, partilhado por todos os chamadores. */
  run(): Promise<void>
  isRunning(): boolean
}

/** Uma execução de cada vez; N pedidos durante uma execução dão exatamente uma execução seguinte. */
export function createCoalescingRunner(
  fn: () => Promise<void> | void,
  onError: (e: unknown) => void = () => undefined
): CoalescingRunner {
  let current: Promise<void> | null = null
  let queued: Promise<void> | null = null

  function start(): Promise<void> {
    const p: Promise<void> = (async () => {
      try {
        await fn()
      } catch (e) {
        onError(e)
      }
    })()
    current = p
    void p.then(() => {
      if (current === p) current = null
    })
    return p
  }

  return {
    run() {
      if (!current) return start()
      if (!queued) {
        queued = current.then(() => {
          queued = null
          return start()
        })
      }
      return queued
    },
    isRunning: () => current !== null
  }
}
