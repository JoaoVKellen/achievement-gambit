/**
 * O jogo está à frente? Os widgets fixos só fazem sentido por cima dele: por cima do Discord ou do
 * navegador tapam o que lá está.
 */

/** de quanto em quanto tempo se vê qual é a janela da frente (só com um jogo aberto) */
export const FRONT_CHECK_MS = 700

export interface GameFrontDeps {
  /** processo da janela da frente; null se o Windows não souber dizer (a trocar de janela, ecrã bloqueado) */
  foregroundPid(): number | null
  /** processos dos jogos abertos */
  gamePids(): number[]
  /** o processo do Ourox */
  ownPid: number
  /** a janela principal do Ourox tem o foco */
  appFocused(): boolean
}

/**
 * Só responde "não" depois de ter visto o jogo à frente uma vez: há jogos cuja janela é de um processo
 * que a app não reconhece, e nesses os fixos continuam sempre à vista, como antes.
 */
export function createGameFront(deps: GameFrontDeps): (() => boolean) & { sure(): boolean } {
  let seen = false
  let front = true
  const read = (): boolean => {
    const games = deps.gamePids()
    if (games.length === 0) { seen = false; return (front = true) }
    const pid = deps.foregroundPid()
    if (pid === null) return front
    if (games.includes(pid)) { seen = true; return (front = true) }
    // o overlay e a caixa do chat são do Ourox, mas estão por cima do jogo: fica como estava
    if (pid === deps.ownPid && !deps.appFocused()) return front
    if (seen) front = false
    return front
  }
  /** já se viu mesmo a janela do jogo; sem isso, "está à frente" é só um palpite */
  return Object.assign(read, { sure: () => seen })
}

/** Lê do Windows o processo da janela da frente (custa microssegundos). Null fora do Windows ou se falhar. */
export async function loadForegroundPid(): Promise<(() => number | null) | null> {
  if (process.platform !== 'win32') return null
  try {
    const m = await import('koffi')
    const user32 = (m.default ?? m).load('user32.dll')
    const getWindow = user32.func('intptr_t __stdcall GetForegroundWindow()') as () => number | bigint
    const getPid = user32.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32_t *pid)') as (h: number | bigint, out: number[]) => number
    return () => {
      try {
        const hwnd = getWindow()
        if (!hwnd) return null
        const out = [0]
        getPid(hwnd, out)
        return out[0] || null
      } catch {
        return null
      }
    }
  } catch (e) {
    console.warn('Janela da frente: leitura indisponível', e)
    return null
  }
}
