import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { MediaCommand, MediaState } from '../../../shared/api'
import { api } from '../data'
import { glass } from '../glass'
import { useTheme } from '../theme'

/** Lê a música a tocar (Windows ou Spotify, conforme Definições) enquanto a janela está à vista. */
export function useMedia(intervalMs = 1500): { media: MediaState | null; control: (cmd: MediaCommand) => void } {
  const [media, setMedia] = useState<MediaState | null>(null)
  useEffect(() => {
    let live = true
    const poll = (): void => { void api().getMedia().then((m) => { if (live) setMedia(m) }).catch(() => undefined) }
    poll()
    const h = setInterval(() => { if (document.visibilityState !== 'hidden') poll() }, intervalMs)
    return () => { live = false; clearInterval(h) }
  }, [intervalMs])
  const control = useCallback((cmd: MediaCommand) => {
    if (cmd === 'toggle') setMedia((m) => (m ? { ...m, playing: !m.playing } : m))
    void api().mediaControl(cmd)
  }, [])
  return { media, control }
}

/** Posição atual, a andar entre leituras enquanto toca. */
export function livePosition(m: MediaState | null, now = Date.now()): number {
  if (!m) return 0
  const p = m.position + (m.playing && m.updatedAt ? Math.max(0, (now - m.updatedAt) / 1000) : 0)
  return m.duration > 0 ? Math.min(m.duration, p) : p
}

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export const ISLAND_CSS = `
.ag-eq span{display:inline-block;width:3px;margin:0 1px;border-radius:2px;background:var(--ag-eq,#7EE0A8);animation:agEq 1s ease-in-out infinite alternate}
.ag-eq span:nth-child(2){animation-delay:.2s}.ag-eq span:nth-child(3){animation-delay:.4s}.ag-eq span:nth-child(4){animation-delay:.1s}
@keyframes agEq{from{height:4px}to{height:13px}}
.ag-paused .ag-eq span{animation:none;height:4px}
.ag-island-btn{font:inherit;color:inherit;background:none;border:0;cursor:pointer;border-radius:999px}
.ag-island-btn:disabled{opacity:.4;cursor:default}
.ag-island-btn:focus-visible{outline:2px solid var(--ag-eq,#8CA9FF);outline-offset:2px}
.ag-drop{animation:agDrop .32s cubic-bezier(.34,1.3,.64,1) both;transform-origin:top center}
.ag-fade{animation:agFade .25s ease .08s both}
@keyframes agFade{from{opacity:0}to{opacity:1}}
@keyframes agDrop{from{opacity:0;transform:scale(.92) translateY(-6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.ag-eq span,.ag-drop,.ag-fade{animation:none}}
`

export function Eq({ height = 16 }: { height?: number }): JSX.Element {
  return <span className="ag-eq" aria-hidden="true" style={{ display: 'flex', alignItems: 'center', height }}><span /><span /><span /><span /></span>
}

export function Cover({ src, size, radius, shadow = false }: { src: string | null; size: number; radius: number; shadow?: boolean }): JSX.Element {
  const box: CSSProperties = { width: size, height: size, borderRadius: radius, flex: '0 0 auto', display: 'block', boxShadow: shadow ? '0 8px 20px rgba(0,0,0,0.35)' : undefined }
  return src
    ? <img src={src} alt="" width={size} height={size} style={{ ...box, objectFit: 'cover' }} />
    : <div aria-hidden="true" style={{ ...box, background: 'linear-gradient(135deg, var(--ag-btn, #3D63D6), var(--ag-eq, #8CA9FF))' }} />
}

/** Ícones desenhados dos comandos (os símbolos de texto mudam de fonte para fonte). */
const ICON_PATHS: Record<'previous' | 'next' | 'play' | 'pause', string> = {
  previous: 'M6 5h2v14H6zM20 5v14L9 12z',
  next: 'M18 5h-2v14h2zM4 5v14l11-7z',
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z'
}

function MediaIcon({ name, size = 16 }: { name: keyof typeof ICON_PATHS; size?: number }): JSX.Element {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}><path d={ICON_PATHS[name]} /></svg>
}

export function NoteIcon({ size = 14 }: { size?: number }): JSX.Element {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block', flex: '0 0 auto' }}><path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" /></svg>
}

/**
 * Ilha sem nada a tocar: um círculo só com a nota. Ao passar o rato estica e diz
 * "Põe música no Spotify"; clicar abre o Spotify (a app ou o leitor no navegador).
 */
export function IdleIsland({ height, wide, fontSize, className, style, color, sub }: {
  height: number; wide: number; fontSize: number; className?: string; style?: CSSProperties; color: string; sub: string
}): JSX.Element {
  const [hover, setHover] = useState(false)
  return (
    <button
      type="button" className={`ag-island-btn${className ? ` ${className}` : ''}`} aria-label="Nada a tocar. Abrir o Spotify"
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      onClick={(e) => { e.stopPropagation(); void api().openMusicApp().catch(() => undefined) }}
      style={{
        ...style, height, width: hover ? wide : height, boxSizing: 'border-box', padding: 0, overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: hover ? 'flex-start' : 'center', gap: 8,
        paddingLeft: hover ? Math.round((height - fontSize - 2) / 2) + 2 : 0,
        color: hover ? color : sub, fontSize, fontWeight: 600, whiteSpace: 'nowrap', cursor: 'pointer',
        transition: 'width .35s cubic-bezier(.34,1.3,.64,1), color .2s ease'
      }}
    >
      <NoteIcon size={fontSize + 2} />
      {hover && <span className="ag-fade">Põe música no Spotify</span>}
    </button>
  )
}

/** Cores do painel: claras sobre o vidro escuro por defeito (overlay); a barra de cima passa as do tema. */
export interface IslandColors { text: string; sub: string; track: string; ctl: string; play: string; onPlay: string }
const ON_DARK: IslandColors = { text: '#F2F4F8', sub: '#A3A8B5', track: 'rgba(255,255,255,0.15)', ctl: 'rgba(255,255,255,0.08)', play: '#FFFFFF', onPlay: '#06070A' }

/**
 * Ilha aberta (proposta v7 B): capa à esquerda; título, artista, progresso e comandos à direita.
 * O título só aparece aqui (a pílula aberta fica só com a capa e as ondas) e não há linha da fonte.
 */
export function IslandPanel({ media, onControl, colors = ON_DARK }: { media: MediaState | null; onControl: (cmd: MediaCommand) => void; colors?: IslandColors }): JSX.Element {
  const [, tick] = useState(0)
  useEffect(() => { const h = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(h) }, [])
  const pos = livePosition(media)
  const pct = media && media.duration > 0 ? Math.min(100, (pos / media.duration) * 100) : 0
  const click = (cmd: MediaCommand) => (e: MouseEvent): void => { e.stopPropagation(); onControl(cmd) }
  const ctl: CSSProperties = { width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.ctl }
  const ellipsis: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
  return (
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', padding: 14, color: colors.text }}>
      <Cover src={media?.cover ?? null} size={84} radius={14} shadow />
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, ...ellipsis }}>{media?.title ?? 'Nada a tocar'}</span>
          <span style={{ fontSize: 12, color: colors.sub, ...ellipsis }}>{media ? media.artist || media.album : 'Põe música a tocar no Spotify ou noutra app'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: colors.sub, fontVariantNumeric: 'tabular-nums' }}>
          <span>{media ? mmss(pos) : '0:00'}</span>
          <div style={{ flex: 1, height: 3, borderRadius: 3, background: colors.track }}>
            <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: 'var(--ag-eq, #FFFFFF)' }} />
          </div>
          <span>{media && media.duration ? `-${mmss(Math.max(0, media.duration - pos))}` : ''}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button type="button" className="ag-island-btn" aria-label="Anterior" disabled={!media} onClick={click('previous')} style={ctl}><MediaIcon name="previous" /></button>
          <button type="button" className="ag-island-btn" aria-label={media?.playing ? 'Pausa' : 'Tocar'} disabled={!media} onClick={click('toggle')}
            style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.play, color: colors.onPlay }}>
            <MediaIcon name={media?.playing ? 'pause' : 'play'} />
          </button>
          <button type="button" className="ag-island-btn" aria-label="Seguinte" disabled={!media} onClick={click('next')} style={ctl}><MediaIcon name="next" /></button>
        </div>
      </div>
    </div>
  )
}

/**
 * Dynamic island da barra de cima: um comprimido com a música a tocar. Passar o rato (ou o foco do
 * teclado, ou um clique) abre os comandos por baixo; sair com o rato, Esc ou um clique fora fecham.
 */
export function TitleBarIsland({ accent, button }: { accent: string; button: string }): JSX.Element {
  const t = useTheme()
  const { media, control } = useMedia()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const out = (e: globalThis.MouseEvent): void => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  const playing = !!media
  useEffect(() => { if (!playing) setOpen(false) }, [playing])
  const vars = { '--ag-eq': accent, '--ag-btn': button, WebkitAppRegion: 'no-drag' } as CSSProperties
  // pílula e painel no mesmo vidro dos cartões (proposta v7 B); aberta, a pílula fica só com a capa e as ondas
  const material = glass(t, true)
  const colors: IslandColors = {
    text: t.text, sub: t.sub, ctl: t.fill,
    track: t.dark ? 'rgba(255,255,255,0.15)' : 'rgba(20,26,40,0.14)',
    play: t.dark ? '#FFFFFF' : t.text, onPlay: t.dark ? '#06070A' : '#FFFFFF'
  }
  const width = open ? 64 : 250
  if (!media) {
    return (
      <div ref={box} data-testid="music-island" style={{ ...vars, position: 'absolute', left: '50%', top: 5, transform: 'translateX(-50%)', zIndex: 30 }}>
        <style>{ISLAND_CSS}</style>
        <IdleIsland height={26} wide={162} fontSize={11} color={t.text} sub={t.sub} style={{ ...material, borderRadius: 13 }} />
      </div>
    )
  }
  return (
    <div ref={box} data-testid="music-island" className={media?.playing ? '' : 'ag-paused'}
      onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false) }}
      style={{ ...vars, position: 'absolute', left: '50%', top: 5, transform: 'translateX(-50%)', zIndex: 30 }}>
      <style>{ISLAND_CSS}</style>
      <button
        type="button" aria-expanded={open} aria-label={`${media.title}, ${media.artist}`}
        onClick={() => setOpen(true)}
        style={{ ...material, display: 'flex', alignItems: 'center', justifyContent: open ? 'center' : 'flex-start', gap: 8, height: 26, width, padding: open ? '0 8px' : '0 10px 0 4px', boxSizing: 'border-box', borderRadius: 13, color: t.text, font: 'inherit', fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'width .35s cubic-bezier(.34,1.3,.64,1)' }}
      >
        <Cover src={media.cover} size={18} radius={9} />
        {!open && (
          <span style={{ flex: 1, minWidth: 0, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: t.text }}>
            {media.title}{media.artist && <span style={{ color: t.sub, fontWeight: 500 }}> · {media.artist}</span>}
          </span>
        )}
        {media && <Eq height={14} />}
      </button>
      {open && (
        // a faixa transparente por cima do painel liga-o à pílula: o rato passa de um para o outro sem o fechar
        <div style={{ position: 'absolute', top: 26, left: '50%', marginLeft: -200, width: 400, paddingTop: 7, WebkitAppRegion: 'no-drag' } as CSSProperties}>
          <div className="ag-drop" role="dialog" aria-label="Música"
            style={{ ...material, borderRadius: 20, boxShadow: `${t.hi}, 0 18px 40px rgba(0,0,0,${t.dark ? 0.35 : 0.14})` }}>
            <IslandPanel media={media} onControl={control} colors={colors} />
          </div>
        </div>
      )}
    </div>
  )
}
