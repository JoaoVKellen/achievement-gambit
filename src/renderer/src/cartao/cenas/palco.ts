import { painter, type Area, type Light, type Painted, type Painter, type Uniforms } from '../../luz/pintor'
import { SCENE_H, SCENE_W, clamp, cover, sheet, type G, type ScenePlayer, type Stage } from '../desenho'

/** O que uma cena com luz precisa: o pintor, a fotografia do cartão e a parte da cena que se vê. */
export class LitSet {
  /** píxeis por unidade da cena, e o tamanho dela inteira */
  readonly K: number
  readonly W: number
  readonly H: number
  /** grossura dos pontos e dos riscos */
  readonly r: number
  private view: Area = [0, 0, SCENE_W, SCENE_H]
  private readonly near: [HTMLCanvasElement, G]
  private readonly far: [HTMLCanvasElement, G]

  constructor(readonly painter: Painter, readonly card: WebGLTexture, private readonly stage: Stage) {
    const { k } = cover(stage.W, stage.H, 0)
    this.K = k
    this.W = SCENE_W * k
    this.H = SCENE_H * k
    this.r = this.W / 300
    this.near = sheet(stage.W / 7, stage.H / 7)
    this.far = sheet(stage.W / 20, stage.H / 20)
  }

  picture(name: string): HTMLImageElement { return this.stage.pictures[name] }
  texture(name: string): WebGLTexture { return this.painter.keep(name, () => this.painter.texture(this.picture(name))) }

  /** Num cartão mais baixo do que a cena, que parte dela se vê: de 0 (o topo) a 1 (o fundo). */
  look(g: G, down: number): void {
    const { x, y, w, h } = cover(this.stage.W, this.stage.H, down)
    this.view = [x, y, w, h]
    g.setTransform(1, 0, 0, 1, -x * this.K, -y * this.K)
  }
  /** desenha na cena o que o pintor acabou de fazer */
  private put(g: G, from: Painted): void {
    const [x, y, w, h] = this.view
    g.imageSmoothingQuality = 'high'
    g.drawImage(...from, x * this.K, y * this.K, w * this.K, h * this.K)
  }
  private pixels(quality: number): [number, number] {
    return [Math.max(1, Math.round(this.stage.W * quality)), Math.max(1, Math.round(this.stage.H * quality))]
  }
  light(g: G, light: Light, quality: number, values: Uniforms, area?: Area): Painted {
    const done = this.painter.paint(light, ...this.pixels(quality), { card: this.card, ...values }, this.view, area)
    this.put(g, done)
    return done
  }
  /** malhas dobradas em 3D, em unidades da cena */
  meshes(g: G, quality: number, draw: (p: Painter) => void): Painted {
    this.painter.begin(...this.pixels(quality), this.view)
    draw(this.painter)
    const done = this.painter.end()
    this.put(g, done)
    return done
  }

  /** guarda uma imagem da luz, pequena e desfocada; `more` junta à que já lá está */
  catch(from: Painted, more = false, alpha = 1): void {
    const [canvas, g] = this.near
    g.globalCompositeOperation = more ? 'source-over' : 'copy'
    g.globalAlpha = alpha
    g.drawImage(...from, 0, 0, canvas.width, canvas.height)
    g.globalAlpha = 1
  }
  /** e espalha-a à volta */
  spread(g: G, near: number, far: number): void {
    const [canvas, h] = this.far
    h.globalCompositeOperation = 'copy'
    h.drawImage(this.near[0], 0, 0, canvas.width, canvas.height)
    const [x, y, w, z] = this.view.map((v) => v * this.K)
    g.save()
    g.globalCompositeOperation = 'lighter'
    g.globalAlpha = clamp(near)
    g.drawImage(this.near[0], x, y, w, z)
    g.globalAlpha = clamp(far)
    g.drawImage(canvas, x, y, w, z)
    g.restore()
  }
  bloom(g: G, from: Painted, near: number, far: number): void {
    this.catch(from)
    this.spread(g, near, far)
  }
}

/** Uma cena com luz: `make` prepara-a e devolve o que desenha cada instante. */
export const lit = (length: number, make: (set: LitSet) => (g: G, t: number, quality: number) => void) => (stage: Stage): ScenePlayer | null => {
  const p = painter()
  if (!p || !stage.card) return null
  const card = p.texture(stage.card)
  const paint = make(new LitSet(p, card, stage))
  return {
    length, videoAt: Infinity,
    paint: (g, t, s) => { paint(g, t, s.quality); return 0 },
    end: () => p.forget(card)
  }
}
