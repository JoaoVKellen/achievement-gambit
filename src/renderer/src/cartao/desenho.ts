/** Ferramentas de desenho das cenas do cartão. */
export type G = CanvasRenderingContext2D
export type Point = [number, number]

export const clamp = (x: number, a = 0, b = 1): number => Math.max(a, Math.min(b, x))
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k
/** 0 antes de a, 1 depois de b */
export const ramp = (t: number, a: number, b: number): number => clamp((t - a) / (b - a))
export const easeOut = (k: number): number => 1 - (1 - k) ** 3
export const easeIn = (k: number): number => k ** 3
export const smooth = (k: number): number => k * k * (3 - 2 * k)
/** passa um pouco do sítio e volta */
export const overshoot = (k: number): number => 1 + 2.9 * (k - 1) ** 3 + 1.9 * (k - 1) ** 2
/** números ao acaso sempre iguais para a mesma semente */
export const random = (seed: number) => (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
export const many = <T>(n: number, seed: number, make: (r: () => number) => T): T[] => {
  const r = random(seed)
  return Array.from({ length: n }, () => make(r))
}

export function sheet(w: number, h: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return [c, c.getContext('2d') as G]
}

const glows = new Map<string, HTMLCanvasElement>()
function glow(color: string): HTMLCanvasElement {
  let c = glows.get(color)
  if (!c) {
    const [canvas, g] = sheet(64, 64)
    const halo = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    halo.addColorStop(0, '#ffffff')
    halo.addColorStop(0.18, `${color}dd`)
    halo.addColorStop(1, `${color}00`)
    g.fillStyle = halo
    g.fillRect(0, 0, 64, 64)
    glows.set(color, (c = canvas))
  }
  return c
}
/** um ponto de luz */
export function dot(g: G, x: number, y: number, r: number, color: string, alpha = 1): void {
  if (alpha <= 0 || r <= 0) return
  g.globalAlpha = clamp(alpha)
  g.drawImage(glow(color), x - r, y - r, r * 2, r * 2)
  g.globalAlpha = 1
}

const cores = new Map<string, HTMLCanvasElement>()
/** uma faísca: a cor enche-a até à beira e o meio é quase branco */
export function spark(g: G, x: number, y: number, r: number, color: string, alpha = 1): void {
  if (alpha <= 0 || r <= 0) return
  let c = cores.get(color)
  if (!c) {
    const [white, w] = sheet(64, 64)
    const halo = w.createRadialGradient(32, 32, 0, 32, 32, 32)
    halo.addColorStop(0, '#fff')
    halo.addColorStop(0.25, '#fffb')
    halo.addColorStop(1, '#fff0')
    w.fillStyle = halo
    w.fillRect(0, 0, 64, 64)
    const [canvas, h] = sheet(64, 64)
    h.drawImage(white, 0, 0)
    h.globalCompositeOperation = 'source-in'
    h.fillStyle = color
    h.fillRect(0, 0, 64, 64)
    h.globalCompositeOperation = 'lighter'
    h.globalAlpha = 0.7
    h.drawImage(white, 20, 20, 24, 24)
    cores.set(color, (c = canvas))
  }
  g.globalAlpha = clamp(alpha)
  g.drawImage(c, x - r, y - r, r * 2, r * 2)
  g.globalAlpha = 1
}
/** tudo de uma cor, por um instante */
export function flash(g: G, W: number, H: number, color: string, alpha: number): void {
  if (alpha <= 0) return
  g.save()
  g.globalAlpha = clamp(alpha)
  g.fillStyle = color
  g.fillRect(0, 0, W, H)
  g.restore()
}

/** onda de choque: um anel esbatido, com um rasto de luz por dentro */
export function ring(g: G, x: number, y: number, r: number, wide: number, color: string, alpha: number): void {
  if (alpha <= 0 || r <= 0) return
  const out = r + wide * 2.2
  const inner = Math.max(0, r - wide * 9)
  const k = (r - inner) / (out - inner)
  const light = g.createRadialGradient(0, 0, inner, 0, 0, out)
  light.addColorStop(0, `${color}00`)
  light.addColorStop(k * 0.72, `${color}2e`)
  light.addColorStop(k, `${color}ff`)
  light.addColorStop(1, `${color}00`)
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.globalAlpha = clamp(alpha)
  g.translate(x, y)
  g.fillStyle = light
  g.beginPath()
  g.arc(0, 0, out, 0, 7)
  g.fill()
  g.restore()
}

/** o tamanho em que as cenas foram desenhadas (o dos vídeos) */
export const SCENE_W = 298
export const SCENE_H = 438
/**
 * A parte da cena que se vê num cartão de W por H: enche-o sem a esticar. `k`: píxeis por unidade.
 * Num cartão baixo sobra cena: `down` diz que parte fica, de 0 (o topo) a 1 (o chão).
 */
export function cover(W: number, H: number, down: number): { x: number; y: number; w: number; h: number; k: number } {
  const k = Math.max(W / SCENE_W, H / SCENE_H)
  const w = W / k
  const h = H / k
  return { x: (SCENE_W - w) / 2, y: (SCENE_H - h) * down, w, h, k }
}

/** O cartão cortado pelas linhas dadas (ponto e ângulo): os pedaços, sem espaços entre eles. */
export function shards(W: number, H: number, lines: [number, number, number][]): Point[][] {
  let pieces: Point[][] = [[[0, 0], [W, 0], [W, H], [0, H]]]
  for (const [x, y, a] of lines) {
    const side = (p: Point): number => (p[1] - y) * Math.cos(a) - (p[0] - x) * Math.sin(a)
    pieces = pieces.flatMap((piece) => [1, -1].map((sign) => {
      const out: Point[] = []
      piece.forEach((p, i) => {
        const next = piece[(i + 1) % piece.length]
        const u = side(p) * sign
        const v = side(next) * sign
        if (u >= 0) out.push(p)
        if (u * v < 0) out.push([mix(p[0], next[0], u / (u - v)), mix(p[1], next[1], u / (u - v))])
      })
      return out
    }).filter((x) => x.length > 2))
  }
  return pieces
}

/** Onde e com o quê uma cena se desenha. */
export interface Stage {
  W: number
  H: number
  /** resolução da luz: desce sozinha se o computador não acompanhar */
  quality: number
  video: HTMLVideoElement
  corner: HTMLImageElement | null
  /** as imagens da cena, pelo nome */
  pictures: Record<string, HTMLImageElement>
  /** fotografia do cartão, para a luz a poder dobrar */
  card: TexImageSource | null
}
/** Uma cena: a entrada, que dura `length` segundos, e depois um ciclo calmo. */
export interface ScenePlayer {
  length: number
  /** a que segundo da cena começa o vídeo; Infinity se não tiver */
  videoAt: number
  /** desenha o instante t e devolve quanto o cartão por baixo perde a cor (0 a 1) */
  paint(g: G, t: number, stage: Stage): number
  /** larga o que guardou */
  end?(): void
}
