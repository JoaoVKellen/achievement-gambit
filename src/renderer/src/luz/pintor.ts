import { ABISMO, ASAS, BURACO, COFRE, DRAGAO, ECLIPSE, HEAD, MOLDURA, SELO, VAPOR } from './shaders'

const SHADERS = { buraco: BURACO, vapor: VAPOR, abismo: ABISMO, eclipse: ECLIPSE, selo: SELO, dragao: DRAGAO, asas: ASAS, cofre: COFRE, moldura: MOLDURA }
export type Light = keyof typeof SHADERS
export type Uniforms = Record<string, number | readonly number[] | Float32Array | WebGLTexture | null>
/** x, y, largura e altura, em unidades da cena */
export type Area = readonly [number, number, number, number]
/** onde ficou o que se acabou de pintar, pronto para drawImage */
export type Painted = readonly [HTMLCanvasElement, number, number, number, number]

const SCREEN = `#version 300 es
layout(location=0) in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`
const MESH = `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec4 V; out vec2 u; out vec4 c;
void main(){ u = a.zw; c = b; gl_Position = vec4((a.x-V.x)/V.z*2.-1., 1.-(a.y-V.y)/V.w*2., 0., 1.); }`
const MESH_PAINT = `#version 300 es
precision highp float; uniform sampler2D x; in vec2 u; in vec4 c; out vec4 o;
void main(){ vec4 q = texture(x, u, -.5); float a = q.a*min(c.a, 1.); o = vec4(min(q.rgb*c.rgb, vec3(1.))*a, a); }`

interface Program { program: WebGLProgram; uniforms: Map<string, { at: WebGLUniformLocation; type: number }> }
interface Mesh { program: Program; points: WebGLVertexArrayObject; buffer: WebGLBuffer; grids: Map<string, { index: WebGLBuffer; count: number; data: Float32Array }> }

/** Um só WebGL para tudo o que tem luz no perfil: pinta aqui e passa o resultado para a tela 2D de cada um. */
export class Painter {
  readonly canvas = document.createElement('canvas')
  private readonly programs = new Map<string, Program>()
  private readonly noise: WebGLTexture
  private readonly kept = new Map<string, WebGLTexture>()
  private mesh: Mesh | null = null
  private size: [number, number] = [0, 0]

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.canvas = gl.canvas as HTMLCanvasElement
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    // ruído sempre igual, em mosaico
    let seed = 9173
    const data = new Uint8Array(256 * 256 * 4)
    for (let i = 0; i < data.length; i++) { seed = (seed * 16807) % 2147483647; data[i] = seed >> 11 }
    this.noise = this.dataTexture(data, 256, 256, true)
  }

  /** uma imagem, com tamanhos mais pequenos já feitos para as distâncias */
  texture(image: TexImageSource): WebGLTexture {
    const { gl } = this
    const t = this.newTexture(gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    return t
  }
  dataTexture(data: Uint8Array, w: number, h: number, tiles = false): WebGLTexture {
    const { gl } = this
    const t = this.newTexture(tiles ? gl.REPEAT : gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    return t
  }
  private newTexture(wrap: number): WebGLTexture {
    const { gl } = this
    const t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    return t
  }
  forget(t: WebGLTexture | null): void { this.gl.deleteTexture(t) }
  /** a textura com este nome, feita só da primeira vez */
  keep(name: string, make: () => WebGLTexture): WebGLTexture {
    let t = this.kept.get(name)
    if (!t) this.kept.set(name, (t = make()))
    return t
  }

  private compile(name: string, vertex: string, fragment: string): Program {
    const { gl } = this
    const hit = this.programs.get(name)
    if (hit) return hit
    const program = gl.createProgram()
    for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type) as WebGLShader
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`${name}: ${gl.getShaderInfoLog(shader)}`)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(program)}`)
    const uniforms: Program['uniforms'] = new Map()
    for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number); i++) {
      const u = gl.getActiveUniform(program, i)
      const at = u && gl.getUniformLocation(program, u.name)
      if (u && at) uniforms.set(u.name.replace('[0]', ''), { at, type: u.type })
    }
    const made = { program, uniforms }
    this.programs.set(name, made)
    return made
  }

  private clear(w: number, h: number): void {
    const { gl, canvas } = this
    if (canvas.width < w) canvas.width = w
    if (canvas.height < h) canvas.height = h
    gl.viewport(0, 0, w, h)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(0, 0, w, h)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }
  private set(p: Program, values: Uniforms): void {
    const { gl } = this
    let unit = 0
    for (const [name, { at, type }] of p.uniforms) {
      const v = values[name]
      if (v === null || v === undefined) continue
      if (type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit)
        gl.bindTexture(gl.TEXTURE_2D, v as WebGLTexture)
        gl.uniform1i(at, unit++)
      } else if (type === gl.FLOAT) gl.uniform1f(at, v as number)
      else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v as number[])
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v as number[])
      else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v as number[])
    }
  }

  /** Pinta uma luz em w por h píxeis. `view`: a parte da cena à vista; `area`: só este bocado dela tem alguma coisa. */
  paint(light: Light, w: number, h: number, values: Uniforms, view: Area = [0, 0, 1, 1], area?: Area): Painted {
    const { gl } = this
    const p = this.compile(light, SCREEN, HEAD + SHADERS[light])
    this.clear(w, h)
    if (area) {
      const x = w / view[2], y = h / view[3]
      gl.scissor(Math.floor((area[0] - view[0]) * x), Math.floor(h - (area[1] - view[1] + area[3]) * y), Math.ceil(area[2] * x), Math.ceil(area[3] * y))
    }
    gl.useProgram(p.program)
    this.set(p, { R: [w, h], V: view, nz: this.noise, ...values })
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return [this.canvas, 0, this.canvas.height - h, w, h]
  }

  /** Malhas: um desenho preso a uma rede de pontos, para dobrar e rodar (asas, tampas). Entre begin e end, uma ou mais. */
  begin(w: number, h: number, view: Area): void {
    const { gl } = this
    this.clear(w, h)
    if (!this.mesh) {
      const mesh: Mesh = { program: this.compile('malha', MESH, MESH_PAINT), points: gl.createVertexArray(), buffer: gl.createBuffer(), grids: new Map() }
      gl.bindVertexArray(mesh.points)
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0)
      gl.enableVertexAttribArray(1)
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16)
      this.mesh = mesh
    }
    this.size = [w, h]
    gl.useProgram(this.mesh.program.program)
    gl.bindVertexArray(this.mesh.points)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    this.set(this.mesh.program, { V: view })
  }
  /** `at` devolve x, y, r, g, b e opacidade de cada ponto; as colunas pintam-se da última para a primeira */
  grid(texture: WebGLTexture, nx: number, ny: number, at: (i: number, j: number) => readonly [number, number, number, number, number, number]): void {
    const { gl, mesh } = this
    if (!mesh) return
    let g = mesh.grids.get(`${nx}x${ny}`)
    if (!g) {
      const q: number[] = []
      for (let i = nx - 1; i >= 0; i--) for (let j = 0; j < ny; j++) {
        const a = i * (ny + 1) + j, b = a + ny + 1
        q.push(a, b, a + 1, a + 1, b, b + 1)
      }
      g = { index: gl.createBuffer(), count: q.length, data: new Float32Array((nx + 1) * (ny + 1) * 8) }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.index)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(q), gl.STATIC_DRAW)
      mesh.grids.set(`${nx}x${ny}`, g)
    }
    let z = 0
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      const [x, y, ...color] = at(i, j)
      g.data.set([x, y, i / nx, j / ny, ...color], z)
      z += 8
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, g.data, gl.DYNAMIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.index)
    this.set(mesh.program, { x: texture })
    gl.drawElements(gl.TRIANGLES, g.count, gl.UNSIGNED_SHORT, 0)
  }
  end(): Painted {
    const { gl, canvas, size: [w, h] } = this
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
    return [canvas, 0, canvas.height - h, w, h]
  }
}

let shared: Painter | null = null
/** O pintor de todos; null se o computador não tiver WebGL (fica tudo parado, sem erro). */
export function painter(): Painter | null {
  if (shared) return shared
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'high-performance' })
  if (!gl) return null
  // se a placa gráfica se perder (suspender, atualizar o controlador), faz-se outro na vez seguinte
  canvas.addEventListener('webglcontextlost', () => { shared = null }, { once: true })
  return (shared = new Painter(gl))
}
