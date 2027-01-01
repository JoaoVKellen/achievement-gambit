import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ActivityView } from '../../../shared/api'
import { solidFor, useTheme } from '../theme'
import { clipFrom, type OriginRect } from '../origin'
import type { PadEvent } from '../gamepad'
import { calm } from './motion'
import { isConsole } from '../../../shared/appStyle'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { rgb } from '../cenas/cor'
import { towers } from '../cenas/torres'
import { STAGE_CSS } from '../consolas/cssPartida'
import { useSkin } from '../appStyle'
import { useArte } from '../urso/arte'
import { UrsoStage } from '../urso/UrsoStage'
import { NoteLine } from './GameNote'
import { Sharper } from './Sharper'

const steamArt = (appId: number, file: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`

/** a loja pode demorar minutos (uma atualização): passado isto, a app volta e fica só o pop-up */
export const STAGE_MAX_MS = 25_000
export const STAGE_OUT_MS = 450

/** O que o comando faz com o ecrã de partida aberto (só o fecha: o que está por baixo não se vê). Null sem ele. */
export const stagePad: { current: ((a: PadEvent) => void) | null } = { current: null }

/**
 * Ecrã de partida: ao carregar em Jogar, a arte cresce do cartão até encher a janela e fica até o jogo abrir.
 * Esc ou um clique mostram a app outra vez; o jogo continua a abrir.
 */
export function LaunchStage({ activity, title, origin, leaving, onClose }: {
  activity: ActivityView; title: string; origin: OriginRect | null; leaving: boolean; onClose: () => void
}): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const { gameId, steamAppId, coverUrl } = activity
  const list = [...(steamAppId !== null ? [steamArt(steamAppId, 'library_hero.jpg'), steamArt(steamAppId, 'header.jpg')] : []), ...(coverUrl ? [coverUrl] : [])]
  const [bad, setBad] = useState(0)
  const art = list[bad] ?? null
  // nos temas de consola o jogo abre à maneira de cada um; na Onda é a imagem a crescer, como sempre
  const skin = useSkin()
  const arte = useArte(skin === 'urso')
  const kind = isConsole(skin) && skin !== 'onda' ? skin : null
  // a cidade do fundo, a passar mais depressa enquanto o jogo não abre
  const { duo } = useTheme()
  const city = useMemo(() => towers(3, 1, rgb(duo)), [duo])

  useLayoutEffect(() => {
    if (!origin || calm() || kind) return
    box.current?.animate?.(
      [{ clipPath: clipFrom(origin) }, { clipPath: 'inset(0% 0% 0% 0% round 0px)' }],
      { duration: 420, easing: 'cubic-bezier(.22,.8,.24,1)' }
    )
    // só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const h = setTimeout(() => close.current(), STAGE_MAX_MS)
    const onKey = (e: KeyboardEvent): void => {
      // o botão Jogar continua com o foco por baixo: sem isto, o Enter abria o jogo outra vez
      if (e.key !== 'Escape' && e.key !== 'Enter' && e.key !== ' ') return
      // o Esc é só para este ecrã: não sai também do Big Picture nem da página do jogo
      e.preventDefault()
      e.stopImmediatePropagation()
      if (e.key === 'Escape') close.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => { clearTimeout(h); window.removeEventListener('keydown', onKey, true) }
  }, [])

  useLayoutEffect(() => {
    if (leaving) return
    stagePad.current = (a) => { if (a === 'back') close.current() }
    return () => { stagePad.current = null }
  }, [leaving])

  if (skin === 'urso' && arte) {
    return (
      <div role="dialog" aria-modal="true" aria-label={`${title} ${activity.gameName}`} data-testid="launch-stage" onClick={onClose} className={`ag-stage ag-stage-fade${leaving ? ' ag-stage-out' : ''}`} style={{ position: 'fixed', inset: 0, zIndex: 90, overflow: 'hidden', isolation: 'isolate', cursor: 'default' }}>
        <UrsoStage arte={arte} activity={activity} title={title} />
      </div>
    )
  }
  return (
    <div
      ref={box} role="dialog" aria-modal="true" aria-label={`${title} ${activity.gameName}`} data-testid="launch-stage" onClick={onClose}
      className={`ag-stage${kind ? ` st-${kind}` : ''}${origin && !kind ? '' : ' ag-stage-fade'}${leaving ? ' ag-stage-out' : ''}`}
      style={{ position: 'fixed', inset: 0, zIndex: 90, overflow: 'hidden', background: solidFor(gameId), color: '#FFFFFF', cursor: 'default' }}
    >
      {kind && <style>{STAGE_CSS}</style>}
      {kind === 'torres' && <div className="st-cidade" aria-hidden="true"><LiveCanvas draw={city} /></div>}
      {art && kind === 'encaixe' && <img src={art} alt="" className="st-desfocado" />}
      {art && <img key={art} src={art} alt="" onError={() => setBad((n) => n + 1)} className={kind ? 'st-arte' : 'ag-stage-art'} style={kind ? undefined : { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
      {!kind && bad === 0 && <Sharper key={gameId} appId={steamAppId} kind="hero" className="ag-stage-art" />}
      {!kind && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(8,9,12,0.88) 0%, rgba(8,9,12,0.35) 45%, rgba(8,9,12,0.15) 100%)' }} />}
      <div className="ag-stage-text" style={{ position: 'absolute', left: 'clamp(28px,5vw,96px)', right: 'clamp(28px,5vw,96px)', bottom: 'clamp(32px,8vh,96px)', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <span role="status" style={{ fontSize: 16, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>{title}</span>
        <span style={{ fontSize: 'clamp(32px,5vw,72px)', lineHeight: 1.05, fontWeight: 700, letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{activity.gameName}</span>
        <NoteLine gameId={gameId} size={20} lines={3} style={{ maxWidth: 760 }} />
        <div className="ag-stage-line" aria-hidden="true" style={{ width: 'min(320px, 60%)', height: 4, borderRadius: 4 }} />
        <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.72)' }}>Esc para voltar ao Ourox. O jogo continua a abrir.</span>
      </div>
    </div>
  )
}
