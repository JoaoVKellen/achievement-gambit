/**
 * Trocar entre o jogo e o Ourox no Modo de Jogo. Quem escolhe a app que fica à frente é a Steam, numa lista
 * de ids no ecrã principal do gamescope: a primeira com uma janela aberta é a que se vê. Pôr o Ourox (ou o
 * jogo) em primeiro troca-os sem fechar nenhum; se a Steam mudar a lista a seguir, a escolha dela vale.
 */

const LIST = 'GAMESCOPECTRL_BASELAYER_APPID'
const WINDOW = 'GAMESCOPECTRL_BASELAYER_WINDOW'
const FOCUSED = 'GAMESCOPE_FOCUSED_APP'
const FOCUSABLE = 'GAMESCOPE_FOCUSABLE_APPS'

/** Propriedades numéricas da janela raiz. */
export interface RootProps {
  get(name: string): number[]
  /** lista vazia: apaga a propriedade */
  set(name: string, values: number[]): void
}

export interface DeckFocus {
  /** o Ourox está à frente: aprende o id que a Steam lhe deu */
  learnOwn(): void
  /** põe o Ourox à frente do jogo; false se não deu */
  toOurox(window: number): Promise<boolean>
  /** volta ao jogo que estava à frente; false se não deu */
  toGame(): Promise<boolean>
  stop(): void
}

const CHECK_MS = 60
const CHECKS = 12
const WATCH_MS = 300

/** O id de um jogo não Steam vem nos 32 bits de cima do SteamGameId. */
export function ownAppId(env: Record<string, string | undefined>): number | null {
  const id = env['SteamGameId']
  if (!id || !/^\d+$/.test(id)) return null
  const n = BigInt(id)
  return Number(n > 0xffffffffn ? n >> 32n : n) || null
}

export function createDeckFocus(props: RootProps, opts: { own?: number | null; wait?: (ms: number) => Promise<void> } = {}): DeckFocus {
  const wait = opts.wait ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms)))
  let own = opts.own ?? null
  let game: number | null = null
  let watch: ReturnType<typeof setInterval> | null = null

  const focused = (): number | null => props.get(FOCUSED)[0] || null
  const reached = async (id: number): Promise<boolean> => {
    for (let i = 0; i < CHECKS; i++) {
      if (focused() === id) return true
      await wait(CHECK_MS)
    }
    return false
  }
  const first = (id: number): Promise<boolean> => {
    props.set(LIST, [id, ...props.get(LIST).filter((x) => x !== id)])
    return reached(id)
  }
  const release = (): void => {
    if (watch) clearInterval(watch)
    watch = null
    props.set(WINDOW, [])
  }

  return {
    learnOwn() {
      if (!watch) own = focused() ?? own
    },
    async toOurox(window) {
      const now = focused()
      if (own === null || now === null) return false
      if (now !== own) {
        if (!props.get(FOCUSABLE).includes(own)) return false
        game = now
        return first(own)
      }
      // jogo aberto pelo Heroic a partir do Ourox: para a Steam são a mesma app, só a janela os distingue
      const list = props.get(LIST).join()
      props.set(WINDOW, [window])
      // a Steam mudou de app (menu, outro jogo): a janela presa deixa de mandar
      watch ??= setInterval(() => { if (props.get(LIST).join() !== list) release() }, WATCH_MS)
      return true
    },
    async toGame() {
      if (watch) { release(); return true }
      if (game === null || !props.get(FOCUSABLE).includes(game)) return false
      return first(game)
    },
    stop() { if (watch) release() }
  }
}
