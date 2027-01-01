import { useEffect, useRef, useState } from 'react'
import type { PointerEvent, RefObject } from 'react'
import type { BannerView } from '../../../shared/api'
import type { NameFont, ProfileCustom } from '../../../shared/profileCustom'
import { recentMedals } from '../../../shared/profileLook'
import { api } from '../data'
import { fmtNum } from '../format'
import { rad } from '../glass'
import { bannerSrc, medalSrc } from '../look'
import { useTheme } from '../theme'
import { BANNER_GRADIENTS } from './ProfileEditor'
import { NAME_STYLE } from './ProfileHead'
import { SectionHead, box } from './ProfileSections'

/** Tamanho da imagem guardada, em px. No perfil mostra-se a metade. */
const W = 600
const H = 860

export interface CardLook { key: 'bronze' | 'prata' | 'ouro' | 'holograma'; name: string; level: number; edge: string[]; fill: string[]; base: string; ink: string; ring: string }
export const CARD_LOOKS: CardLook[] = [
  { key: 'bronze', name: 'bronze', level: 1, edge: ['#E3A06E', '#7A4526', '#C98555'], fill: ['#3A2419'], base: '#3A2419', ink: '#FBEBDD', ring: '#D9925F' },
  { key: 'prata', name: 'prata', level: 30, edge: ['#FFFFFF', '#868F9E', '#DDE2EA'], fill: ['#D5DAE2'], base: '#D5DAE2', ink: '#1B2029', ring: '#F4F6F9' },
  { key: 'ouro', name: 'ouro', level: 50, edge: ['#FFF0BF', '#A87A22', '#F7D774'], fill: ['#F0C75E'], base: '#F0C75E', ink: '#2A1D05', ring: '#FFF4CF' },
  { key: 'holograma', name: 'holograma', level: 100, edge: ['#FF8AC6', '#8FD0FF', '#A6FFD0', '#FFE58F', '#C79BFF'], fill: ['rgba(255,120,190,.45)', 'rgba(120,200,255,.35)', 'rgba(150,255,200,.3)', 'rgba(200,140,255,.45)'], base: '#17131F', ink: '#FFFFFF', ring: '#E9DDFF' }
]
export const cardLook = (level: number): CardLook => [...CARD_LOOKS].reverse().find((x) => x.level <= level) ?? CARD_LOOKS[0]

export interface CardData {
  name: string
  title: string | null
  level: number
  achievements: number
  complete: number
  avatarUrl: string | null
  banner: BannerView
  /** o banner desenhado, quando há um */
  scene?: string | null
  custom: Pick<ProfileCustom, 'nameFont' | 'bannerY'>
}

function loadImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/** A imagem enche a caixa, cortada como em object-fit: cover. */
function cover(g: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, posY = 50): void {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / k
  const sh = h / k
  g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * (posY / 100), sw, sh, x, y, w, h)
}

function gradient(g: CanvasRenderingContext2D, colors: string[], w: number, h: number): CanvasGradient | string {
  if (colors.length === 1) return colors[0]
  const out = g.createLinearGradient(0, 0, w, h)
  colors.forEach((c, i) => out.addColorStop(i / (colors.length - 1), c))
  return out
}

/** Escreve centrado e encolhe a letra até caber. */
function fitText(g: CanvasRenderingContext2D, text: string, y: number, max: number, size: number, font: (px: number) => string): void {
  let px = size
  do { g.font = font(px); px -= 2 } while (g.measureText(text).width > max && px > 16)
  g.fillText(text, W / 2, y)
}

const SANS = 'Inter, system-ui, sans-serif'
/** O nome no cartão: a letra escolhida para o perfil; sem escolha, a do Brasão. */
const cardFont = (f: NameFont): { fontFamily?: string; fontWeight: number } => NAME_STYLE[f === 'atual' ? 'brasao' : f]

async function draw(canvas: HTMLCanvasElement, d: CardData, live: () => boolean): Promise<void> {
  const g = canvas.getContext('2d')
  if (!g) return
  const look = cardLook(d.level)
  const nameFont = cardFont(d.custom.nameFont)
  const medal = recentMedals(d.level, 1)[0]
  // uma imagem de outro site impedia de guardar o cartão: a foto vem já lida pela app
  const avatarSrc = d.avatarUrl && /^https:/.test(d.avatarUrl) ? await api().readAvatar(d.avatarUrl).catch(() => null) : d.avatarUrl
  const [banner, avatar, medalImg] = await Promise.all([
    loadImage(d.scene ?? (d.banner.kind === 'file' ? d.banner.url : bannerSrc(d.banner.key))), loadImage(avatarSrc), loadImage(medal && medalSrc(medal.medal as string)),
    document.fonts?.load(`${nameFont.fontWeight} 56px ${nameFont.fontFamily}`, d.name).catch(() => undefined)
  ])
  if (!live()) return
  g.clearRect(0, 0, W, H)
  g.save()
  g.beginPath(); g.roundRect(0, 0, W, H, 40); g.fillStyle = gradient(g, look.edge, W, H); g.fill()
  g.beginPath(); g.roundRect(20, 20, W - 40, H - 40, 24); g.clip()
  g.fillStyle = look.base; g.fillRect(0, 0, W, H)
  g.fillStyle = gradient(g, look.fill, W, H); g.fillRect(0, 0, W, H)
  const top = 360
  if (banner) cover(g, banner, 20, 20, W - 40, top - 20, d.custom.bannerY)
  else {
    const colors = d.banner.kind === 'preset' ? BANNER_GRADIENTS[d.banner.key]?.match(/#[0-9A-F]{6}/gi) : null
    g.fillStyle = gradient(g, colors ?? ['#2A2D3A'], W, top); g.fillRect(20, 20, W - 40, top - 20)
  }
  g.beginPath(); g.arc(W / 2, top, 96, 0, Math.PI * 2); g.fillStyle = look.ring; g.fill()
  g.save()
  g.beginPath(); g.arc(W / 2, top, 88, 0, Math.PI * 2); g.clip()
  g.fillStyle = '#3B4A5E'; g.fillRect(W / 2 - 88, top - 88, 176, 176)
  g.textAlign = 'center'
  if (avatar) cover(g, avatar, W / 2 - 88, top - 88, 176, 176)
  else { g.fillStyle = '#FFFFFF'; g.font = `700 76px ${SANS}`; g.fillText((d.name.trim().charAt(0) || '?').toUpperCase(), W / 2, top + 27) }
  g.restore()
  g.fillStyle = look.ink
  g.textAlign = 'center'
  fitText(g, d.name, 520, W - 100, 60, (px) => `${nameFont.fontWeight} ${px}px ${nameFont.fontFamily}`)
  if (d.title) fitText(g, d.title, 564, W - 100, 30, (px) => `600 ${px}px ${SANS}`)
  g.textAlign = 'left'
  const row = (value: string, label: string, y: number): void => {
    g.font = `800 42px ${SANS}`; g.fillText(value, 56, y)
    const w = g.measureText(value).width
    g.font = `400 28px ${SANS}`; g.fillText(label, 56 + w + 12, y)
  }
  row(fmtNum(d.achievements), d.achievements === 1 ? 'conquista' : 'conquistas', 682)
  row(fmtNum(d.complete), 'a 100%', 740)
  g.font = `400 28px ${SANS}`; g.fillText('Nível', 56, 798)
  const w = g.measureText('Nível').width
  g.font = `800 42px ${SANS}`; g.fillText(String(d.level), 56 + w + 12, 798)
  if (medalImg) g.drawImage(medalImg, W - 56 - 160, H - 56 - 160, 160, 160)
  g.restore()
}

export const CARD_CSS = `
.pf-card{position:relative;width:min(100%,300px);transition:transform .35s ease;filter:drop-shadow(0 18px 24px rgba(0,0,0,.40))}
.pf-card canvas{display:block;width:100%;height:auto}
.pf-card-shine{position:absolute;inset:0;overflow:hidden;border-radius:20px;pointer-events:none}
.pf-card-shine::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,rgba(255,255,255,.38) 50%,transparent 65%);transform:translateX(-120%);animation:pfShine 6s ease-in-out infinite}
@keyframes pfShine{0%,30%{transform:translateX(-120%)}75%,100%{transform:translateX(120%)}}
@media (prefers-reduced-motion: reduce){.pf-card{transition:none;transform:none!important}.pf-card-shine{display:none}}
`

/** Só o cartão, que se inclina com o rato. */
export function PlayerCardArt({ d, canvas }: { d: CardData; canvas: RefObject<HTMLCanvasElement> }): JSX.Element {
  const [turn, setTurn] = useState('')
  const look = cardLook(d.level)
  const key = JSON.stringify(d)
  useEffect(() => {
    let live = true
    if (canvas.current) void draw(canvas.current, d, () => live)
    return () => { live = false }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const lean = (e: PointerEvent<HTMLDivElement>): void => {
    const b = e.currentTarget.getBoundingClientRect()
    setTurn(`perspective(900px) rotateY(${(((e.clientX - b.left) / b.width - 0.5) * 24).toFixed(1)}deg) rotateX(${((0.5 - (e.clientY - b.top) / b.height) * 16).toFixed(1)}deg)`)
  }
  return (
    <div className="pf-card" style={{ transform: turn || undefined }} onPointerMove={lean} onPointerLeave={() => setTurn('')}>
      <canvas ref={canvas} width={W} height={H} role="img" aria-label={`Cartão de ${look.name} de ${d.name}: nível ${d.level}, ${fmtNum(d.achievements)} conquistas, ${fmtNum(d.complete)} jogos a 100%`} />
      <span className="pf-card-shine" aria-hidden="true" />
    </div>
  )
}
/** O cartão num bloco do perfil. */
export function PlayerCardBlock(d: CardData): JSX.Element {
  return <><style>{CARD_CSS}</style><PlayerCardArt d={d} canvas={useRef<HTMLCanvasElement>(null)} /></>
}

/** Cartão de jogador: o que se vê é a própria imagem que se guarda. */
export function PlayerCard(d: CardData): JSX.Element {
  const t = useTheme()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [note, setNote] = useState<string | null>(null)
  const save = (): void => {
    setNote(null)
    const failed = (): void => setNote('Não foi possível guardar o cartão.')
    try {
      canvas.current?.toBlob((blob) => {
        if (!blob) { failed(); return }
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `cartao-${d.name.normalize('NFD').replace(/[^\w-]+/g, '') || 'ourox'}.png`
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
      }, 'image/png')
    } catch { failed() }
  }
  const next = CARD_LOOKS.find((x) => x.level > d.level)
  return (
    <section aria-labelledby="cartao-h" style={box(t)}>
      <style>{CARD_CSS}</style>
      <SectionHead id="cartao-h" title="Cartão de jogador">
        <button type="button" onClick={save} style={{ height: 32, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>Guardar como imagem</button>
      </SectionHead>
      {note && <span role="alert" style={{ fontSize: 12, color: t.warn }}>{note}</span>}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '6px 0' }}>
        <PlayerCardArt d={d} canvas={canvas} />
      </div>
      {next && <span style={{ fontSize: 12, color: t.sub, textAlign: 'center' }}>No nível {next.level} passa a {next.name}.</span>}
    </section>
  )
}
