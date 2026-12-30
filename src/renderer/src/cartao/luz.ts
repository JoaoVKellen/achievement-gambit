/** A luz da Tempestade: o vídeo, os cortes e os relâmpagos, num só WebGL para todos os cartões. */
export const CUTS = 30

const VERTEX = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 R; uniform vec4 V; uniform float t; uniform sampler2D nz, vid; out vec4 o;
uniform float calma, abre, clique, zoom, escuro, raio, limpo; uniform vec2 treme; uniform vec4 C[${CUTS}]; uniform vec4 D[${CUTS}];
const vec2 CT = vec2(298., 438.);
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return texture(nz,(i+f+.5)/256.).r; }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s/.9375; }
// o vídeo, com mais luz no aço e o vermelho aceso
vec3 filme(vec2 p){ vec3 c=texture(vid,clamp(p/CT,.002,.998)).rgb; float l=dot(c,vec3(.3,.59,.11)), v=smoothstep(.05,.22,c.r-max(c.g,c.b)*1.12); c=pow(c,vec3(.80))*1.24; c=mix(c,c*c*(3.-2.*c),.35); c+=vec3(.55,.62,.95)*smoothstep(.42,.95,l)*.42; c=mix(c,vec3(c.r*1.55,c.g*.55,c.b*.62),v); c+=vec3(.10,.05,.24)*pow(max(0.,1.-abs(p.y-250.)/190.),2.)*.30; return c; }
// a cena abre-se em fumo por cima do cartão; a cor já vem multiplicada pela opacidade
vec4 cena(vec2 p, out vec3 lz){ lz=vec3(0); if(abre>=1.) return vec4(filme(p),1.); if(abre<=0.) return vec4(0);
  float f1=fbm(p*.012+vec2(t*.16,-t*.30)), f2=fbm(p*.028+f1*2.+vec2(-t*.2,-t*.5)), th=f1*.55+f2*.45+.30*(length((p-vec2(149.,215.))/vec2(170.,250.))-.6), ab=abre*1.35-.12, k=smoothstep(th-.09,th+.09,ab);
  lz=vec3(.46,.24,1.)*k*(1.-k)*4.*.55; vec3 b=mix(vec3(.012,.008,.022),filme(p),smoothstep(.45,1.,k)); return vec4(b*k,1.-(1.-.6*smoothstep(th-.35,th,ab))*(1.-k)); }
void main(){
  vec2 p=V.xy+vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/R*V.zw, m=V.xy+V.zw*.5; vec3 luz=vec3(0), lz; vec2 des=vec2(0); float quadro=floor(t*15.);
  if(limpo>.5){ o=vec4(min(filme(p),1.),1.); return; }
  for(int i=0;i<${CUTS};i++){ vec4 a=C[i], b=D[i]; float id=t-b.x; if(id<0.) continue; float fi=float(i); vec2 dir=vec2(cos(a.z),sin(a.z)), r=p-a.xy; float u=dot(r,dir), w=dot(r,vec2(-dir.y,dir.x)); if(b.z>0.) des+=dir*(w>0.?1.:-1.)*b.z*smoothstep(0.,.05,id); w+=b.w*u*u*.0011; if(abs(w)>70.||abs(u)>a.w) continue;
    float s=1.-pow(abs(u)/a.w,2.), corp=smoothstep(0.,.35,s)*smoothstep(0.,14.,mix(-a.w,a.w+16.,min(id/.085,1.))-u), wd=b.y*sqrt(s)*(.34+.9*exp(-id*8.))+.12, ras=(n(vec2(u*.22,fi*7.))-.5)*(.18+wd*.34); float ww=w+ras, br=(1.9*exp(-id*7.)+.62+.22*n(vec2(t*9.,fi*3.))+clique*2.4)*corp*(.72+.5*n(vec2(u*.11,fi*5.+1.)))*(1.-calma*(i<9?.60:.88)); bool rub=i%3==1; vec3 ha=rub?vec3(1.,.10,.20):vec3(.56,.32,1.), hb=rub?vec3(.46,.02,.08):vec3(.22,.08,.46);
    luz+=br*(vec3(1.,.97,1.)*exp(-ww*ww/(wd*wd))*1.7+ha*exp(-abs(ww)/(wd*2.6+.7))*.66+hb*exp(-abs(ww)/(12.+wd*4.))*.40);
    if(raio>0.&&n(vec2(quadro*1.7,fi*5.3))>.60){ float j=w-(n(vec2(u*.075+fi*11.,quadro+fi))-.5)*22.-(n(vec2(u*.33,quadro*3.+fi))-.5)*8.; luz+=raio*(rub?vec3(1.,.35,.45):vec3(.82,.70,1.))*(exp(-abs(j)/.5)*.95+exp(-abs(j)/4.)*.14)*corp; } }
  vec2 q=(p-m)/zoom+m+treme-des, u=(q-m)/220.; float ca=.6+5.*clique+length(treme)*.45; vec4 c=cena(q,lz); vec3 col=c.rgb; luz+=lz; if(ca>1.6){ vec3 k1; col.r=cena(q+u*ca,k1).r; col.b=cena(q-u*ca,k1).b; }
  if(clique>0.){ vec2 im=(p-vec2(172.,424.))/200.; float an=atan(im.y,im.x); col=col*(1.+.9*clique)+vec3(.72,.62,1.)*clique*(exp(-length(im)*3.2)*1.5+.55*pow(n(vec2(cos(an),sin(an))*9.+3.),2.)*exp(-length(im)*1.1)); }
  vec2 v=(p-m)/V.zw*2.; col*=1.-escuro*(.10+.62*smoothstep(.35,1.7,dot(v,v)));
  col=min(col+(1.-exp(-luz)),1.); o=vec4(col,max(c.a,max(col.r,max(col.g,col.b))));
}`

/** valores que o desenho recebe: números, vec2, vec4 ou listas de vec4 */
export type Uniforms = Record<string, number | readonly number[] | Float32Array>

export class StormLight {
  readonly canvas: HTMLCanvasElement
  private readonly gl: WebGL2RenderingContext
  private readonly program: WebGLProgram
  private readonly where = new Map<string, WebGLUniformLocation | null>()
  private readonly film: WebGLTexture | null

  private constructor(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
    this.gl = gl
    this.canvas = canvas
    const program = gl.createProgram()
    if (!program) throw new Error('sem programa')
    this.program = program
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(kind)
      if (!shader) throw new Error('sem shader')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.bindAttribLocation(program, 0, 'a')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'shader')
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    this.film = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.film)
    this.sampling(gl.CLAMP_TO_EDGE)
    gl.uniform1i(this.at('vid'), 0)

    const noise = new Uint8Array(256 * 256)
    let seed = 7
    for (let i = 0; i < noise.length; i++) noise[i] = (seed = (seed * 16807) % 2147483647) & 255
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise)
    this.sampling(gl.REPEAT)
    gl.uniform1i(this.at('nz'), 1)
  }

  private static one: StormLight | null = null
  /** null se este computador não tiver WebGL 2 */
  static get(): StormLight | null {
    if (StormLight.one && !StormLight.one.gl.isContextLost()) return StormLight.one
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' })
    try {
      return (StormLight.one = gl && new StormLight(gl, canvas))
    } catch (e) {
      console.warn('[cartão] a luz não arrancou:', e)
      return null
    }
  }

  private sampling(wrap: number): void {
    const { gl } = this
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
  }

  private at(name: string): WebGLUniformLocation | null {
    if (!this.where.has(name)) this.where.set(name, this.gl.getUniformLocation(this.program, name))
    return this.where.get(name) ?? null
  }

  /** a imagem do vídeo neste instante */
  show(video: HTMLVideoElement): void {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.film)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video)
  }

  /** desenha e devolve a tela, com o tamanho pedido */
  draw(w: number, h: number, values: Uniforms): HTMLCanvasElement {
    const { gl, canvas } = this
    const W = Math.max(1, Math.round(w)), H = Math.max(1, Math.round(h))
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
    gl.viewport(0, 0, W, H)
    gl.uniform2f(this.at('R'), W, H)
    for (const [name, v] of Object.entries(values)) {
      const at = this.at(name)
      if (typeof v === 'number') gl.uniform1f(at, v)
      else if (v.length === 2) gl.uniform2fv(at, v)
      else gl.uniform4fv(at, v)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    return canvas
  }
}
