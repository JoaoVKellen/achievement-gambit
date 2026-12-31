import type { LivePlateKey } from '../../../shared/cosmetics'
import { HEAD, SHADERS } from './shaders'

/**
 * Pinta os banners da lista de amigos. Há um só contexto WebGL2 para todos: cada quadro é desenhado
 * nele e copiado para a tela de cada linha, porque o Chromium só aguenta uns 16 contextos abertos.
 */
type Rgb = [number, number, number]
export type PlateColors = [Rgb, Rgb]
interface Program { p: WebGLProgram; u: Record<'R' | 't' | 'nz' | 'k1' | 'k2', WebGLUniformLocation | null> }
interface Painter { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; noise: WebGLTexture | null; programs: Map<LivePlateKey, Program | null> }

/** undefined: por criar; null: este PC não tem WebGL2 (fica o degradê) */
let painter: Painter | null | undefined

function create(): Painter | null {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!gl) return null
  // a placa gráfica pode deitar fora o contexto: o seguinte recomeça do zero
  canvas.addEventListener('webglcontextlost', () => { painter = undefined })
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  // sempre o mesmo ruído, para o banner ser igual em todos os PC
  const data = new Uint8Array(256 * 256 * 4)
  let s = 9173
  for (let i = 0; i < data.length; i++) {
    s = (s * 16807) % 2147483647
    data[i] = s >> 11
  }
  const noise = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, noise)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.REPEAT)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
  return { gl, canvas, noise, programs: new Map() }
}

function compile({ gl }: Painter, key: LivePlateKey): Program | null {
  const p = gl.createProgram()
  if (!p) return null
  for (const [type, source] of [
    [gl.VERTEX_SHADER, '#version 300 es\nlayout(location=0) in vec2 a; void main(){ gl_Position=vec4(a,0,1); }'],
    [gl.FRAGMENT_SHADER, HEAD + SHADERS[key]]
  ] as const) {
    const sh = gl.createShader(type)
    if (!sh) return null
    gl.shaderSource(sh, source)
    gl.compileShader(sh)
    gl.attachShader(p, sh)
  }
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn(`Banner ${key}: ${gl.getProgramInfoLog(p) ?? 'não compilou'}`)
    return null
  }
  const at = (n: string): WebGLUniformLocation | null => gl.getUniformLocation(p, n)
  return { p, u: { R: at('R'), t: at('t'), nz: at('nz'), k1: at('k1'), k2: at('k2') } }
}

/** Pinta o banner no instante t (segundos) numa tela já com o tamanho certo; false se este PC não conseguir. */
export function paintPlate(target: HTMLCanvasElement, key: LivePlateKey, t: number, colors: PlateColors): boolean {
  if (painter === undefined) painter = create()
  const out = painter && target.getContext('2d')
  if (!painter || !out) return false
  const { gl, canvas, programs } = painter
  if (!programs.has(key)) programs.set(key, compile(painter, key))
  const prog = programs.get(key)
  if (!prog) return false
  const { width: w, height: h } = target
  if (canvas.width < w) canvas.width = w
  if (canvas.height < h) canvas.height = h
  gl.viewport(0, 0, w, h)
  gl.useProgram(prog.p)
  gl.uniform2f(prog.u.R, w, h)
  gl.uniform1f(prog.u.t, t)
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, painter.noise)
  gl.uniform1i(prog.u.nz, 0)
  if (prog.u.k1) {
    gl.uniform3fv(prog.u.k1, colors[0])
    gl.uniform3fv(prog.u.k2, colors[1])
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  out.clearRect(0, 0, w, h)
  out.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h)
  return true
}

/* ───────────── um só relógio para todas as linhas ───────────── */

interface Live { canvas: HTMLCanvasElement; key: LivePlateKey; colors: PlateColors; seen: boolean; moves: boolean }
const lives = new Set<Live>()
const FRAME_MS = 1000 / 30 - 2
/** parado (com "reduzir movimento" ou um jogo à frente) fica este instante, em que todos têm o desenho à vista */
const STILL_AT = 6.4
let raf = 0, last = 0, clock = STILL_AT

function tick(now: number): void {
  const moving = [...lives].filter((l) => l.moves && l.seen)
  raf = moving.length > 0 ? requestAnimationFrame(tick) : 0
  if (now - last < FRAME_MS) return
  // ao voltar de um jogo ou de outra janela continua onde ficou, sem saltos
  clock += Math.min(0.1, (now - last) / 1000)
  last = now
  for (const l of moving) paintPlate(l.canvas, l.key, clock, l.colors)
}

const MAX_DPR = 1.5
/** Mantém uma tela pintada enquanto estiver à vista; devolve a função que a larga. */
export function keepPlate(canvas: HTMLCanvasElement, key: LivePlateKey, colors: PlateColors, moves: boolean): () => void {
  if (typeof ResizeObserver === 'undefined' || typeof IntersectionObserver === 'undefined') return () => undefined
  const live: Live = { canvas, key, colors, seen: false, moves }
  const wake = (): void => {
    if (!live.seen || canvas.width === 0) return
    paintPlate(canvas, key, moves ? clock : STILL_AT, colors)
    if (moves && raf === 0) {
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  lives.add(live)
  const size = new ResizeObserver(([e]) => {
    const k = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    canvas.width = Math.round(e.contentRect.width * k)
    canvas.height = Math.round(e.contentRect.height * k)
    wake()
  })
  const view = new IntersectionObserver((list) => {
    live.seen = list[list.length - 1].isIntersecting
    wake()
  }, { rootMargin: '80px' })
  size.observe(canvas)
  view.observe(canvas)
  return () => {
    lives.delete(live)
    size.disconnect()
    view.disconnect()
  }
}
