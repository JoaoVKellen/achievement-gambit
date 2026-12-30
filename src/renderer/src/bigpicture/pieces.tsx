import { useEffect, useState, type CSSProperties, type MutableRefObject } from 'react'
import type { GameCard, PadKind } from '../../../shared/api'
import type { PadGlyphs, SwitchConfirm } from '../../../shared/gamepad'
import type { PadEvent } from '../gamepad'
import type { OriginRect } from '../origin'
import { solidFor } from '../theme'
import { Sharper, type SteamImageKind } from '../components/Sharper'

/** O que os temas do Big Picture têm em comum. */

const steamArt = (appId: number, file: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`
export const heroArt = (g: Pick<GameCard, 'steamAppId' | 'coverUrl'>): string | null => (g.steamAppId !== null ? steamArt(g.steamAppId, 'library_hero.jpg') : g.coverUrl)
export const tileArt = (g: Pick<GameCard, 'steamAppId' | 'coverUrl'>): string | null => (g.steamAppId !== null ? steamArt(g.steamAppId, 'header.jpg') : g.coverUrl)
export const pctOf = (g: Pick<GameCard, 'achievementsUnlocked' | 'achievementsTotal'>): number => (g.achievementsTotal > 0 ? Math.round((g.achievementsUnlocked / g.achievementsTotal) * 100) : 0)

/** Tamanho de letra no palco de 1920: cresce com "Letra grande", e aí nenhuma fica abaixo de 20 (9 px de altura num ecrã de 1280). */
export const T = (n: number): string => `max(${n}px * var(--bp-t, 1), var(--bp-min, 0px))`

export const BP_CSS = `
[data-letra=grande]{--bp-t:1.12;--bp-min:20px;--bp-g:1.25}
.bp-fx{transition:transform .28s cubic-bezier(.2,.9,.3,1.2),box-shadow .28s ease,opacity .28s ease,background .28s ease,color .28s ease}
.bp-bg{transition:opacity .8s ease}
.bp-leaving{opacity:0;transform:scale(1.03);pointer-events:none;transition:opacity .28s ease,transform .28s ease}
.bp-ring{transition:stroke-dasharray .9s cubic-bezier(.2,.8,.2,1)}
.bp-glass{background:linear-gradient(160deg,rgba(255,255,255,0.20) 0%,rgba(255,255,255,0.08) 45%,rgba(255,255,255,0.05) 100%);-webkit-backdrop-filter:blur(40px) saturate(180%);backdrop-filter:blur(40px) saturate(180%);border:1px solid rgba(255,255,255,0.16);box-shadow:inset 0 1px 0 rgba(255,255,255,0.28),0 20px 50px rgba(0,0,0,0.30)}
.bp-glass-dark{background:linear-gradient(160deg,rgba(40,42,52,0.72) 0%,rgba(20,22,28,0.66) 100%);-webkit-backdrop-filter:blur(60px) saturate(180%);backdrop-filter:blur(60px) saturate(180%);border:1px solid rgba(255,255,255,0.14);box-shadow:inset 0 1px 0 rgba(255,255,255,0.22),0 40px 90px rgba(0,0,0,0.55)}
.bp-solid .bp-glass{background:rgba(48,51,60,0.96);-webkit-backdrop-filter:none;backdrop-filter:none}
.bp-solid .bp-glass-dark{background:#1C1E25;-webkit-backdrop-filter:none;backdrop-filter:none}
.bp-sheen{background:linear-gradient(115deg,rgba(255,255,255,0) 30%,rgba(255,255,255,0.28) 46%,rgba(255,255,255,0) 60%);transition:opacity .3s ease}
.bp-btn{font:inherit;color:inherit;border:0;padding:0;cursor:pointer;background:none;text-align:left}
.bp-btn:focus{outline:none}
.bp-hide-cursor,.bp-hide-cursor *{cursor:none!important}
.bp-scroll{overflow-y:auto;scrollbar-width:none}
.bp-scroll::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion: reduce){.bp-fx,.bp-bg,.bp-ring,.bp-sheen{transition:none!important}}
`

/** Símbolo de um botão do comando (letra, cruz ou círculo), cheio (confirmar) ou só contorno. */
export function PadGlyph({ g, which, size = 32 }: { g: PadGlyphs; which: 'confirm' | 'back' | 'option' | 'search' | 'menu'; size?: number }): JSX.Element {
  const filled = which === 'confirm'
  const k = (part: number): string => `calc(${size * part}px * var(--bp-g, 1))`
  const box: CSSProperties = {
    width: k(1), height: k(1), borderRadius: '50%', boxSizing: 'border-box', flex: '0 0 auto',
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: k(0.5),
    background: filled ? '#fff' : 'transparent', color: filled ? '#0B0C10' : '#fff', border: filled ? 0 : '2px solid #fff'
  }
  const s = size * 0.42
  if (which === 'confirm' && g.confirmShape === 'cross') {
    return <span style={box} aria-hidden="true"><svg width={s} height={s} viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg></span>
  }
  if (which === 'back' && g.backShape === 'circle') {
    return <span style={box} aria-hidden="true"><svg width={s} height={s} viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg></span>
  }
  if (which === 'menu' && g.menu !== '+') {
    return <span style={box} aria-hidden="true"><svg width={s} height={s * 0.85} viewBox="0 0 14 12"><path d="M1 1h12M1 6h12M1 11h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></span>
  }
  const label = which === 'confirm' ? g.confirm : which === 'back' ? g.back : which === 'option' ? g.option : which === 'search' ? g.search : g.menu
  return <span style={box} aria-hidden="true">{label}</span>
}

export function Art({ src, id, pos = 'center', style, appId = null, kind = 'wide' }: { src: string | null; id: number; pos?: string; style?: CSSProperties; appId?: number | null; kind?: SteamImageKind }): JSX.Element {
  const [bad, setBad] = useState(false)
  useEffect(() => setBad(false), [src])
  if (!src || bad) return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: solidFor(id), ...style }} />
  const look = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, display: 'block', ...style } as const
  return <><img src={src} alt="" onError={() => setBad(true)} style={look} />{appId !== null && <Sharper key={appId} appId={appId} kind={kind} style={look} />}</>
}

/** Bateria da consola, ou null se o sistema não a mostrar. */
export function useBattery(on: boolean): { pct: number; charging: boolean } | null {
  const [b, setB] = useState<{ pct: number; charging: boolean } | null>(null)
  useEffect(() => {
    const get = (navigator as Navigator & { getBattery?(): Promise<EventTarget & { level: number; charging: boolean }> }).getBattery
    if (!on || !get) return
    let live = true
    let stop = (): void => undefined
    get.call(navigator).then((m) => {
      if (!live) return
      const read = (): void => setB({ pct: Math.round(m.level * 100), charging: m.charging })
      read()
      m.addEventListener('levelchange', read)
      m.addEventListener('chargingchange', read)
      stop = () => { m.removeEventListener('levelchange', read); m.removeEventListener('chargingchange', read) }
    }, () => undefined)
    return () => { live = false; stop() }
  }, [on])
  return b
}

/** sem acentos nem maiúsculas, para procurar */
export const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export interface BigPictureProps {
  /** de onde cresce ao entrar */
  from?: OriginRect | null
  /** a desaparecer por cima da app */
  leaving?: boolean
  /** o App liga aqui as ações do comando enquanto o Big Picture está aberto */
  actionRef: MutableRefObject<((a: PadEvent) => void) | null>
  padKind: PadKind | null
  padConnected: boolean
  switchConfirm: SwitchConfirm
  solid: boolean
  /** Steam Deck, Modo de Jogo: não há modo normal por trás, sair fecha a app */
  deck?: boolean
  onExit: () => void
  /** sai para o ecrã Definições do modo normal */
  onOpenSettings?: () => void
  /** sai para o Perfil do modo normal */
  onOpenProfile?: () => void
}
