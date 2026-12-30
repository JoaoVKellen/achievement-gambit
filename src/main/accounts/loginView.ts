import type { LoginFrame, LoginPad } from '../../shared/api'

/**
 * Big Picture: a página da loja abre dentro da janela do Ourox, e o comando faz de rato. Os toques entram na página
 * como os de um rato verdadeiro; o cursor é um desenho por cima dela, e nada na página é lido nem mudado.
 */
export type { LoginFrame, LoginPad }

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function asLoginPad(v: unknown): LoginPad | null {
  const p = v as Record<string, unknown> | null | undefined
  if (!p || typeof p !== 'object') return null
  if (p.kind === 'move') return num(p.dx) && num(p.dy) ? { kind: 'move', dx: p.dx, dy: p.dy } : null
  if (p.kind === 'scroll') return num(p.dy) ? { kind: 'scroll', dy: p.dy } : null
  return p.kind === 'click' || p.kind === 'cancel' ? { kind: p.kind } : null
}

/** A moldura da página, em pontos da janela; null se não servir. */
export function asLoginFrame(v: unknown): LoginFrame | null {
  const f = v as Record<string, unknown> | null | undefined
  if (!f || typeof f !== 'object' || !num(f.x) || !num(f.y) || !num(f.width) || !num(f.height)) return null
  if (f.width < 200 || f.height < 200) return null
  return { x: Math.round(f.x), y: Math.round(f.y), width: Math.round(f.width), height: Math.round(f.height) }
}

export class PadCursor {
  private x: number
  private y: number
  constructor(private readonly frame: LoginFrame, private readonly send: (e: Record<string, unknown>) => void, private readonly place: (x: number, y: number) => void) {
    this.x = frame.width / 2
    this.y = frame.height / 2
    this.show()
  }

  private show(): void { this.place(Math.round(this.frame.x + this.x), Math.round(this.frame.y + this.y)) }

  act(p: LoginPad): void {
    if (p.kind === 'move') {
      this.x = Math.min(this.frame.width - 1, Math.max(0, this.x + p.dx))
      this.y = Math.min(this.frame.height - 1, Math.max(0, this.y + p.dy))
      this.show()
    }
    const at = { x: Math.round(this.x), y: Math.round(this.y) }
    if (p.kind === 'move') this.send({ type: 'mouseMove', ...at })
    else if (p.kind === 'scroll') this.send({ type: 'mouseWheel', ...at, deltaX: 0, deltaY: -p.dy, canScroll: true })
    else if (p.kind === 'click') for (const type of ['mouseDown', 'mouseUp']) this.send({ type, ...at, button: 'left', clickCount: 1 })
  }
}

const CURSOR = 32
const CURSOR_PAGE = `data:text/html,${encodeURIComponent(`<body style="margin:0;overflow:hidden;background:transparent"><svg width="${CURSOR}" height="${CURSOR}" viewBox="0 0 32 32"><path d="M3 2v23l6-6 4 10 5-2-4-9h9z" fill="#fff" stroke="#000" stroke-width="2" stroke-linejoin="round"/></svg>`)}`

/** o login aberto dentro da janela, à espera do comando */
let current: { cursor: PadCursor; cancel: () => void } | null = null
export function loginPad(p: LoginPad): void {
  if (p.kind === 'cancel') current?.cancel()
  else current?.cursor.act(p)
}

/** O que o login precisa de uma janela, seja ela solta ou uma página dentro da do Ourox. */
export interface LoginHost {
  webContents: Electron.WebContents
  close(): void
  isDestroyed(): boolean
  onClosed(cb: () => void): void
}

export async function openLoginView(parent: Electron.BrowserWindow, frame: LoginFrame, partition: string): Promise<LoginHost> {
  const { WebContentsView } = await import('electron')
  const zoom = parent.webContents.getZoomFactor() || 1
  const real: LoginFrame = { x: Math.round(frame.x * zoom), y: Math.round(frame.y * zoom), width: Math.round(frame.width * zoom), height: Math.round(frame.height * zoom) }
  const page = new WebContentsView({ webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true } })
  const arrow = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
  arrow.setBackgroundColor('#00000000')
  void arrow.webContents.loadURL(CURSOR_PAGE).catch(() => undefined)
  page.setBounds(real)
  parent.contentView.addChildView(page)
  parent.contentView.addChildView(arrow)
  const closed: (() => void)[] = []
  let gone = false
  const close = (): void => {
    if (gone) return
    gone = true
    current = null
    if (!parent.isDestroyed()) {
      parent.removeListener('closed', close)
      parent.contentView.removeChildView(page)
      parent.contentView.removeChildView(arrow)
      parent.webContents.focus()
    }
    for (const v of [page, arrow]) if (!v.webContents.isDestroyed()) v.webContents.close()
    closed.forEach((f) => f())
  }
  parent.once('closed', close)
  page.webContents.on('destroyed', close)
  page.webContents.focus()
  current = {
    cursor: new PadCursor(real, (e) => { if (!gone) page.webContents.sendInputEvent(e as unknown as Electron.MouseInputEvent) }, (x, y) => { if (!gone) arrow.setBounds({ x, y, width: CURSOR, height: CURSOR }) }),
    cancel: close
  }
  return { webContents: page.webContents, close, isDestroyed: () => gone, onClosed: (cb) => void closed.push(cb) }
}
