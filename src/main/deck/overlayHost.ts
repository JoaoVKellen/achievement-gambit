import { spawn } from 'node:child_process'
import type { OverlayEvent } from '../../shared/api'
import type { Overlay } from '../overlay/window'
import { overlayEnv } from './env'
import { OVERLAY_FLAG, ROOT_DISPLAY, type DeckToasts, type FromOverlay, type ToOverlay } from './overlayMessages'

/** O que se usa do processo filho (nos testes entra uma imitação). */
export interface OverlayChild {
  send(m: ToOverlay): unknown
  on(ev: 'message', cb: (m: FromOverlay) => void): unknown
  on(ev: 'exit' | 'error', cb: (...a: unknown[]) => void): unknown
  kill(): unknown
}

export interface DeckOverlay extends Overlay {
  /** os dados mudaram: a página do overlay volta a ler */
  dataChanged(): void
  /** aviso por cima do jogo, com o overlay fechado */
  toast(t: DeckToasts): void
}

export function spawnOverlay(appArgs: string[]): OverlayChild {
  // o arranque do AppImage desliga a sandbox do Chromium onde o sistema não a deixa usar: aqui também
  const inherited = process.argv.filter((a) => a === '--no-sandbox')
  const child = spawn(process.execPath, ['--ozone-platform=x11', ...inherited, ...appArgs, OVERLAY_FLAG], {
    env: overlayEnv(process.env, ROOT_DISPLAY) as NodeJS.ProcessEnv,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc']
  })
  return child as unknown as OverlayChild
}

/** Overlay da Steam Deck visto pela app: o mesmo que o do Windows, com a janela noutro processo. */
export function createDeckOverlay(opts: {
  start(): OverlayChild
  /** responde aos pedidos da página do overlay (os mesmos da app) */
  call(method: string, args: unknown[]): Promise<unknown>
  onShow?(): void
  onHide?(): void
  log(m: string): void
}): DeckOverlay {
  let child: OverlayChild | null = null
  let ready = false
  let open = false
  let waiting: ToOverlay[] = []

  const closed = (): void => {
    if (!open) return
    open = false
    opts.onHide?.()
  }
  const post = (m: ToOverlay): void => {
    if (!child) return
    if (ready) child.send(m)
    else waiting.push(m)
  }
  function ensure(): void {
    if (child) return
    const c = opts.start()
    child = c
    ready = false
    waiting = []
    const gone = (why: string) => (...a: unknown[]): void => {
      if (child !== c) return
      opts.log(`Overlay da Deck: ${why} ${a.map(String).join(' ')}`)
      child = null
      closed()
    }
    c.on('exit', gone('fechou'))
    c.on('error', gone('erro'))
    c.on('message', (m) => {
      if (child !== c) return
      if (m.t === 'ready') {
        ready = true
        for (const w of waiting.splice(0)) c.send(w)
      }
      else if (m.t === 'failed') opts.log(`Overlay da Deck: ${m.error}`)
      else {
        const answer = (r: ToOverlay): void => { if (child === c) c.send(r) }
        opts.call(m.method, m.args).then(
          (value) => answer({ t: 'reply', id: m.id, ok: true, value }),
          (e) => answer({ t: 'reply', id: m.id, ok: false, error: e instanceof Error ? e.message : String(e) })
        )
      }
    })
  }
  const show = (): void => {
    ensure()
    open = true
    post({ t: 'show' })
    opts.onShow?.()
  }
  const hide = (): void => { if (open) post({ t: 'hide' }); closed() }
  const send = (event: OverlayEvent): void => post({ t: 'event', event })

  return {
    toggle() { if (open) hide(); else show() },
    open(e) { if (!open) show(); if (e) send(e) },
    hide,
    isOpen: () => open,
    send,
    destroy() {
      const c = child
      child = null
      closed()
      c?.kill()
    },
    // a luz do jogo não se lê aqui: o ecrã é do gamescope
    displayId: () => null,
    toast(t) { ensure(); post({ t: 'toast', toast: t }) },
    dataChanged() { if (open) post({ t: 'data' }) }
  }
}
