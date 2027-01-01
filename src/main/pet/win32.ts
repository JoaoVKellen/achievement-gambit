import type { Rect } from '../../shared/pet/brain'

/** O que se lê e se faz às janelas do Windows. Medidas em pontos físicos. Nunca fecha, clica nem escreve em nenhuma. */
export interface RawWindow { hwnd: number; pid: number; title: string; rect: Rect; maximized: boolean; topmost: boolean }
export interface Win32 {
  /** janelas à vista, da frente para trás */
  list(): RawWindow[]
  rect(hwnd: number): Rect | null
  foreground(): number
  /** ms desde a última tecla ou movimento do rato */
  idleMs(): number
  /** apresentação, jogo ou vídeo em ecrã inteiro */
  busy(): boolean
  /** nome do executável; null se corre como administrador ou se não se pode ler */
  exe(pid: number): string | null
  move(hwnd: number, x: number, y: number): boolean
  minimize(hwnd: number): void
  /** põe a janela `own` logo por cima de `target`, sem lhe tirar o foco */
  placeAbove(own: number, target: number): void
  /** imagem da janela em BGRA, só na memória */
  capture(hwnd: number): { data: Buffer; width: number; height: number } | null
  /** um botão do rato está em baixo; false também quando o Windows não o diz */
  mouseDown(): boolean
  /** o botão principal do rato está em baixo */
  mainDown(): boolean
  /** a janela que apanha um clique onde o rato está */
  underMouse(): number
}

const GWL_STYLE = -16, GWL_EXSTYLE = -20, GW_NEXT = 2, GW_PREV = 3
const WS_MAXIMIZE = 0x01000000, WS_CAPTION = 0x00c00000
const EX_TOPMOST = 0x8, EX_TRANSPARENT = 0x20, EX_TOOLWINDOW = 0x80, EX_NOACTIVATE = 0x08000000
const SHELL = new Set(['Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd', 'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow'])
const MOVE = 0x0001 | 0x0004 | 0x0010 | 0x0200 | 0x4000 // sem tamanho, ordem, foco nem espera
const ABOVE = 0x0001 | 0x0002 | 0x0010 | 0x0200 | 0x4000

/** Null fora do Windows ou se alguma função faltar: os pets ficam sem janelas, mas andam na mesma. */
export async function loadWin32(): Promise<Win32 | null> {
  if (process.platform !== 'win32') return null
  try {
    const m = await import('koffi')
    const koffi = m.default ?? m
    const user = koffi.load('user32.dll'), dwm = koffi.load('dwmapi.dll'), kernel = koffi.load('kernel32.dll'), shell = koffi.load('shell32.dll'), gdi = koffi.load('gdi32.dll')
    const R = '_Out_ int32_t *'
    const top = user.func('intptr_t __stdcall GetTopWindow(intptr_t h)')
    const next = user.func('intptr_t __stdcall GetWindow(intptr_t h, uint32_t cmd)')
    const isVisible = user.func('bool __stdcall IsWindowVisible(intptr_t h)')
    const isIconic = user.func('bool __stdcall IsIconic(intptr_t h)')
    const isHung = user.func('bool __stdcall IsHungAppWindow(intptr_t h)')
    const longOf = user.func('int32_t __stdcall GetWindowLongW(intptr_t h, int index)')
    const className = user.func('int __stdcall GetClassNameW(intptr_t h, _Out_ uint16_t *out, int max)')
    // lê o título sem falar com a app: uma app presa não prende o Ourox
    const titleOf = user.func('int __stdcall InternalGetWindowText(intptr_t h, _Out_ uint16_t *out, int max)')
    const pidOf = user.func('uint32_t __stdcall GetWindowThreadProcessId(intptr_t h, _Out_ uint32_t *pid)')
    const fg = user.func('intptr_t __stdcall GetForegroundWindow()')
    const winRect = user.func(`bool __stdcall GetWindowRect(intptr_t h, ${R}r)`)
    const attr = dwm.func(`int32_t __stdcall DwmGetWindowAttribute(intptr_t h, uint32_t a, ${R}v, uint32_t size)`)
    const setPos = user.func('bool __stdcall SetWindowPos(intptr_t h, intptr_t after, int x, int y, int cx, int cy, uint32_t flags)')
    const show = user.func('bool __stdcall ShowWindowAsync(intptr_t h, int cmd)')
    const lastInput = user.func('bool __stdcall GetLastInputInfo(_Inout_ uint32_t *info)')
    const ticks = kernel.func('uint32_t __stdcall GetTickCount()')
    const quns = shell.func(`int32_t __stdcall SHQueryUserNotificationState(${R}s)`)
    const open = kernel.func('intptr_t __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)')
    const close = kernel.func('bool __stdcall CloseHandle(intptr_t h)')
    const image = kernel.func('bool __stdcall QueryFullProcessImageNameW(intptr_t h, uint32_t flags, _Out_ uint16_t *out, _Inout_ uint32_t *size)')
    const key = user.func('int16_t __stdcall GetAsyncKeyState(int key)')
    const metric = user.func('int __stdcall GetSystemMetrics(int index)')
    const P = koffi.struct({ x: 'int32_t', y: 'int32_t' })
    const cursor = user.func('bool __stdcall GetCursorPos(_Out_ int32_t *p)')
    const atPoint = user.func('__stdcall', 'WindowFromPoint', 'intptr_t', [P])
    const ancestor = user.func('intptr_t __stdcall GetAncestor(intptr_t h, uint32_t flags)')
    const getDC = user.func('intptr_t __stdcall GetDC(intptr_t h)')
    const releaseDC = user.func('int __stdcall ReleaseDC(intptr_t h, intptr_t dc)')
    const print = user.func('bool __stdcall PrintWindow(intptr_t h, intptr_t dc, uint32_t flags)')
    const memDC = gdi.func('intptr_t __stdcall CreateCompatibleDC(intptr_t dc)')
    const bitmap = gdi.func('intptr_t __stdcall CreateCompatibleBitmap(intptr_t dc, int w, int h)')
    const select = gdi.func('intptr_t __stdcall SelectObject(intptr_t dc, intptr_t o)')
    const drop = gdi.func('bool __stdcall DeleteObject(intptr_t o)')
    const dropDC = gdi.func('bool __stdcall DeleteDC(intptr_t dc)')
    const bits = gdi.func('int __stdcall GetDIBits(intptr_t dc, intptr_t bmp, uint32_t start, uint32_t lines, _Out_ uint8_t *out, _Inout_ uint8_t *info, uint32_t usage)')

    const text = (f: (h: number, out: Uint16Array, max: number) => number, h: number): string => {
      const b = new Uint16Array(256), n = f(h, b, 256)
      return String.fromCharCode(...b.subarray(0, n))
    }
    const toRect = (r: Int32Array): Rect => ({ x: r[0], y: r[1], w: r[2] - r[0], h: r[3] - r[1] })
    const outer = (h: number): Rect | null => { const r = new Int32Array(4); return winRect(h, r) ? toRect(r) : null }
    /** a moldura que se vê, sem a margem invisível que o Windows 10 e 11 põem à volta */
    const rect = (h: number): Rect | null => { const r = new Int32Array(4); return attr(h, 9, r, 16) === 0 ? toRect(r) : outer(h) }
    const cloaked = (h: number): boolean => { const v = new Int32Array(1); return attr(h, 14, v, 4) === 0 && v[0] !== 0 }
    const names = new Map<number, string | null>()
    const isDown = (k: number): boolean => ((key(k) as number) & 0x8000) !== 0

    return {
      list() {
        const out: RawWindow[] = []
        const alive = new Set<number>()
        // o limite evita um ciclo sem fim se a ordem das janelas mudar a meio
        for (let h = top(0) as number, i = 0; h && i < 3000; h = next(h, GW_NEXT) as number, i++) {
          if (!isVisible(h) || isIconic(h)) continue
          const ex = longOf(h, GWL_EXSTYLE) as number
          if (ex & (EX_TRANSPARENT | EX_TOOLWINDOW | EX_NOACTIVATE) || cloaked(h)) continue
          const title = text(titleOf, h)
          if (!title || SHELL.has(text(className, h))) continue
          const r = rect(h), pid = new Uint32Array(1), style = longOf(h, GWL_STYLE) as number
          pidOf(h, pid)
          alive.add(pid[0])
          if (r && r.w > 0 && r.h > 0) out.push({ hwnd: h, pid: pid[0], title, rect: r, maximized: (style & WS_MAXIMIZE) !== 0 && (style & WS_CAPTION) !== 0, topmost: (ex & EX_TOPMOST) !== 0 })
        }
        // o Windows volta a dar o número de um processo que fechou: o nome do antigo não serve
        for (const pid of names.keys()) if (!alive.has(pid)) names.delete(pid)
        return out
      },
      rect: (h) => (isVisible(h) && !isIconic(h) ? rect(h) : null),
      foreground: () => fg() as number,
      idleMs() {
        const info = new Uint32Array([8, 0])
        return lastInput(info) ? ((ticks() as number) - info[1]) >>> 0 : 0
      },
      busy() {
        const s = new Int32Array(1)
        // 2: ecrã inteiro, 3: jogo em ecrã inteiro, 4: apresentação
        return quns(s) === 0 && s[0] >= 2 && s[0] <= 4
      },
      exe(pid) {
        const known = names.get(pid)
        if (known !== undefined) return known
        // com este acesso, o Windows recusa os processos que correm como administrador: é o que se quer
        const h = open(0x0400, false, pid) as number
        let name: string | null = null
        if (h) {
          const b = new Uint16Array(1024), n = new Uint32Array([1024])
          if (image(h, 0, b, n)) name = String.fromCharCode(...b.subarray(0, n[0])).split('\\').pop()?.toLowerCase() ?? null
          close(h)
        }
        if (names.size > 500) names.clear()
        names.set(pid, name)
        return name
      },
      move(h, x, y) {
        const v = rect(h), o = outer(h)
        return !!v && !!o && setPos(h, 0, Math.round(x + o.x - v.x), Math.round(y + o.y - v.y), 0, 0, MOVE)
      },
      minimize: (h) => { show(h, 7) },
      placeAbove(own, target) {
        const above = next(target, GW_PREV) as number
        if (above !== own) setPos(own, above, 0, 0, 0, 0, ABOVE)
      },
      capture(h) {
        const o = outer(h), v = rect(h)
        // pedir a imagem a uma app presa prendia também o Ourox
        if (!o || !v || isHung(h) || o.w * o.h > 40_000_000) return null
        const dc = getDC(0) as number, mem = memDC(dc) as number, bmp = bitmap(dc, o.w, o.h) as number, old = select(mem, bmp) as number
        try {
          if (!print(h, mem, 2)) return null
          select(mem, old)
          const info = Buffer.alloc(40), data = Buffer.alloc(o.w * o.h * 4)
          info.writeUInt32LE(40, 0); info.writeInt32LE(o.w, 4); info.writeInt32LE(-o.h, 8); info.writeUInt16LE(1, 12); info.writeUInt16LE(32, 14)
          if (!bits(mem, bmp, 0, o.h, data, info, 0)) return null
          // corta a margem invisível
          const l = Math.max(0, v.x - o.x), t = Math.max(0, v.y - o.y), w = Math.min(v.w, o.w - l), hh = Math.min(v.h, o.h - t), cut = Buffer.alloc(w * hh * 4)
          for (let y = 0; y < hh; y++) data.copy(cut, y * w * 4, ((y + t) * o.w + l) * 4, ((y + t) * o.w + l + w) * 4)
          for (let i = 3; i < cut.length; i += 4) cut[i] = 255
          return { data: cut, width: w, height: hh }
        } finally {
          drop(bmp); dropDC(mem); releaseDC(0, dc)
        }
      },
      mouseDown: () => isDown(1) || isDown(2),
      // 23: a pessoa trocou os botões do rato
      mainDown: () => isDown(metric(23) ? 2 : 1),
      underMouse() {
        const p = new Int32Array(2)
        return cursor(p) ? (ancestor(atPoint({ x: p[0], y: p[1] }), 2) as number) : 0
      }
    }
  } catch (e) {
    console.warn('Janelas do Windows: leitura indisponível', e)
    return null
  }
}
