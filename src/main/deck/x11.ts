import type { RootProps } from './focus'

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

/** Lê e escreve números na janela raiz de um ecrã X (ver focus.ts). */
export async function openRootProps(display: string): Promise<RootProps> {
  const m = await import('koffi')
  const koffi = m.default ?? m
  const x11 = koffi.load('libX11.so.6')
  const d = (x11.func('void *XOpenDisplay(const char *name)') as (name: string) => unknown)(display)
  if (!d) throw new Error(`ecrã X ${display} indisponível`)
  const intern = x11.func('unsigned long XInternAtom(void *d, const char *name, int only)') as (d: unknown, name: string, only: number) => number
  const root = (x11.func('unsigned long XDefaultRootWindow(void *d)') as (d: unknown) => number)(d)
  const change = x11.func('int XChangeProperty(void *d, unsigned long w, unsigned long prop, unsigned long type, int format, int mode, const unsigned long *data, int n)') as
    (d: unknown, w: number, prop: number, type: number, format: number, mode: number, data: number[], n: number) => number
  const remove = x11.func('int XDeleteProperty(void *d, unsigned long w, unsigned long prop)') as (d: unknown, w: number, prop: number) => number
  const read = x11.func('int XGetWindowProperty(void *d, unsigned long w, unsigned long prop, long offset, long length, int del, unsigned long type, _Out_ unsigned long *actual, _Out_ int *format, _Out_ unsigned long *n, _Out_ unsigned long *after, _Out_ void **data)') as
    (d: unknown, w: number, prop: number, offset: number, length: number, del: number, type: number, actual: number[], format: number[], n: number[], after: number[], data: unknown[]) => number
  const free = x11.func('int XFree(void *p)') as (p: unknown) => number
  const flush = x11.func('int XFlush(void *d)') as (d: unknown) => number
  return {
    get(name) {
      const n = [0]
      const data: unknown[] = [null]
      if (read(d, root, intern(d, name, 0), 0, 64, 0, XA_CARDINAL, [0], [0], n, [0], data) !== 0 || !data[0]) return []
      // formato 32: a libX11 devolve cada número num unsigned long
      const out = n[0] > 0 ? (koffi.decode(data[0], 'unsigned long', n[0]) as ArrayLike<number | bigint>) : []
      const list = Array.from(out, (v) => Number(BigInt(v) & 0xffffffffn))
      free(data[0])
      return list
    },
    set(name, values) {
      const prop = intern(d, name, 0)
      if (values.length === 0) remove(d, root, prop)
      else change(d, root, prop, XA_CARDINAL, 32, REPLACE, values, values.length)
      flush(d)
    }
  }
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
