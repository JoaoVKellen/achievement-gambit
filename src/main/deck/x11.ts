/**
 * Propriedades X11 com que o gamescope reconhece um overlay de outra app (o mesmo caminho do contador de
 * FPS da Steam). O Electron não as deixa escrever, por isso fala-se diretamente com a libX11.
 */

const XA_CARDINAL = 6
const REPLACE = 0

export interface OverlayProps {
  /** `on`: por cima do jogo; senão transparente e fora da lista de overlays */
  set(window: number, on: boolean): void
}

/** Id da janela X a partir de BrowserWindow.getNativeWindowHandle(). */
export function xid(handle: Buffer): number {
  return handle.readUInt32LE(0)
}

export async function openOverlayProps(display: string): Promise<OverlayProps> {
  const m = await import('koffi')
  const x11 = (m.default ?? m).load('libX11.so.6')
  const openDisplay = x11.func('void *XOpenDisplay(const char *name)') as (name: string) => unknown
  const intern = x11.func('unsigned long XInternAtom(void *d, const char *name, int only)') as (d: unknown, name: string, only: number) => number
  const change = x11.func('int XChangeProperty(void *d, unsigned long w, unsigned long prop, unsigned long type, int format, int mode, const unsigned long *data, int n)') as
    (d: unknown, w: number, prop: number, type: number, format: number, mode: number, data: number[], n: number) => number
  const flush = x11.func('int XFlush(void *d)') as (d: unknown) => number
  const d = openDisplay(display)
  if (!d) throw new Error(`ecrã X ${display} indisponível`)
  const external = intern(d, 'GAMESCOPE_EXTERNAL_OVERLAY', 0)
  const opacity = intern(d, '_NET_WM_WINDOW_OPACITY', 0)
  return {
    set(window, on) {
      // há versões do gamescope que continuam a desenhar a última imagem de uma janela escondida
      change(d, window, opacity, XA_CARDINAL, 32, REPLACE, [on ? 0xffffffff : 0], 1)
      change(d, window, external, XA_CARDINAL, 32, REPLACE, [on ? 1 : 0], 1)
      flush(d)
    }
  }
}
