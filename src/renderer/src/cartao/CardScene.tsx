import { useContext, useEffect, useRef, useState } from 'react'
import type { CardSceneKey } from '../../../shared/cosmetics'
import { ArtOwner } from '../components/Cosmetics'
import { calm } from '../components/motion'
import type { ScenePlayer, Stage } from './desenho'
import { loadScene, type SceneUrls } from './ficheiros'
import { pesca } from './pesca'
import { tempestade } from './tempestade'

/** altura que o cartão ganha em baixo, para o que lá fica não passar por trás dos números */
const ROOM: Partial<Record<CardSceneKey, number>> = { pesca: 88 }
const PLAYERS: Record<Exclude<CardSceneKey, 'nenhuma'>, (s: Stage) => ScenePlayer | null> = { tempestade, pesca }

/** o cartão por baixo perde a cor enquanto a cena o cobre (--cena, de 0 a 1) */
export const CARD_SCENE_CSS = `
.fc-cena{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:inherit}
.fc-side[data-cena="1"]>:not(.fc-cena){filter:saturate(calc(1 - .85*var(--cena,0))) brightness(calc(1 - .35*var(--cena,0)))}
`

/** A cena escolhida para o cartão: passa uma vez quando ele abre e depois fica um ciclo calmo. Sem os ficheiros, não há nada. */
export function CardScene({ scene }: { scene: CardSceneKey }): JSX.Element | null {
  const owner = useContext(ArtOwner)
  const [files, setFiles] = useState<SceneUrls | null>(null)
  useEffect(() => {
    let live = true
    setFiles(null)
    if (scene !== 'nenhuma') void loadScene(scene, owner).then((x) => { if (live) setFiles(x) })
    return () => { live = false }
  }, [scene, owner])
  return scene !== 'nenhuma' && files ? <SceneCanvas key={scene} scene={scene} files={files} /> : null
}

function SceneCanvas({ scene, files }: { scene: Exclude<CardSceneKey, 'nenhuma'>; files: SceneUrls }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const card = canvas?.parentElement
    const g = canvas?.getContext('2d')
    if (!canvas || !card || !g) return
    return play(canvas, card, g, PLAYERS[scene], files)
  }, [scene, files])
  return (
    <>
      <canvas ref={ref} className="fc-cena" aria-hidden="true" data-testid="cena-cartao" data-scene={scene} style={{ zIndex: 2 }} />
      {ROOM[scene] && <div aria-hidden="true" style={{ height: ROOM[scene] }} />}
    </>
  )
}

/** Põe a cena a correr; devolve o que a para. */
function play(canvas: HTMLCanvasElement, card: HTMLElement, g: CanvasRenderingContext2D, make: (s: Stage) => ScenePlayer | null, files: SceneUrls): () => void {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = files.video ?? ''
  const corner = files.canto ? new Image() : null
  if (corner) corner.src = files.canto as string

  const still = calm()
  let player: ScenePlayer | null = null
  let stage: Stage = { W: 0, H: 0, quality: 1, video, corner }
  let t = 0
  let last = 0
  let slow = 16
  let raf = 0
  let stuck = false

  const measure = (): void => {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const W = Math.round(card.clientWidth * dpr), H = Math.round(card.clientHeight * dpr)
    if (!W || !H || (W === stage.W && H === stage.H)) return
    canvas.width = W
    canvas.height = H
    stage = { ...stage, W, H }
    player = make(stage)
  }
  /** enquanto há vídeo, é ele que manda no tempo: a imagem e os golpes nunca se separam */
  const clock = (p: ScenePlayer, now: number): number => {
    const u = now - p.videoAt
    if (stuck || u < 0 || u > video.duration - 0.03) {
      if (!video.paused) video.pause()
      return now
    }
    if (video.paused) {
      if (Math.abs(video.currentTime - u) > 0.08) video.currentTime = u
      // se não puder tocar, a cena segue pelo relógio
      video.play().catch(() => { stuck = true })
      return now
    }
    if (Math.abs(video.currentTime - u) > 0.4) { video.currentTime = u; return now }
    return video.seeking || video.readyState < 2 ? now : video.currentTime + p.videoAt
  }
  const paint = (p: ScenePlayer): void => {
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, stage.W, stage.H)
    const cold = p.paint(g, t, stage)
    // durante a cena fica por cima de tudo; depois passa para trás do texto e dos botões
    canvas.style.zIndex = t < p.length - 0.4 ? '6' : '2'
    if (cold > 0.004) { card.dataset.cena = '1'; card.style.setProperty('--cena', cold.toFixed(3)) } else delete card.dataset.cena
  }
  const tick = (now: number): void => {
    raf = requestAnimationFrame(tick)
    const ms = last ? now - last : 16
    const p = player
    // no ciclo calmo chegam 30 imagens por segundo
    if (!p || (t > p.length + 1 && ms < 30)) return
    last = now
    t = clock(p, t + Math.min(ms, 100) / 1000)
    paint(p)
    // se o computador não acompanhar, baixa a resolução da luz em vez de engasgar
    if (t < p.length && t > 0.3) {
      slow = slow * 0.9 + Math.min(ms, 100) * 0.1
      if (slow > 24 && stage.quality > 0.45) { stage.quality = Math.max(0.45, stage.quality * 0.8); slow = 16 }
    }
  }

  let gone = false
  const start = (): void => {
    if (gone || raf) return
    measure()
    if (still) {
      if (player) { t = player.length + 1; paint(player) }
      return
    }
    raf = requestAnimationFrame(tick)
  }
  const ready = (): void => { void (corner?.decode().catch(() => undefined) ?? Promise.resolve()).then(start) }
  if (video.readyState >= 2) ready()
  else video.addEventListener('loadeddata', ready, { once: true })
  // o cartão cresce quando chegam os números
  const size = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (raf || still) { measure(); if (still && player) paint(player) } }) : null
  size?.observe(card)

  return () => {
    gone = true
    cancelAnimationFrame(raf)
    size?.disconnect()
    video.removeEventListener('loadeddata', ready)
    video.pause()
    video.removeAttribute('src')
    delete card.dataset.cena
    card.style.removeProperty('--cena')
  }
}
