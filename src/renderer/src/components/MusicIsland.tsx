import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { MediaCommand, MediaState } from '../../../shared/api'
import { api } from '../data'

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
@keyframes agDrop{from{opacity:0;transform:scale(.92) translateY(-6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.ag-eq span,.ag-drop{animation:none}}
`

export function Eq({ height = 16 }: { height?: number }): JSX.Element {
  return <span className="ag-eq" aria-hidden="true" style={{ display: 'flex', alignItems: 'center', height }}><span /><span /><span /><span /></span>
}

export function Cover({ src, size, radius }: { src: string | null; size: number; radius: number }): JSX.Element {
  return src
    ? <img src={src} alt="" width={size} height={size} style={{ borderRadius: radius, objectFit: 'cover', flex: '0 0 auto', display: 'block' }} />
    : <div aria-hidden="true" style={{ width: size, height: size, borderRadius: radius, flex: '0 0 auto', background: 'linear-gradient(135deg, var(--ag-btn, #3D63D6), var(--ag-eq, #8CA9FF))' }} />
}

/** Conteúdo da ilha aberta: capa, música, progresso e comandos. */
export function IslandPanel({ media, onControl }: { media: MediaState | null; onControl: (cmd: MediaCommand) => void }): JSX.Element {
  const [, tick] = useState(0)
  useEffect(() => { const h = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(h) }, [])
  const pos = livePosition(media)
  const pct = media && media.duration > 0 ? Math.min(100, (pos / media.duration) * 100) : 0
  const click = (cmd: MediaCommand) => (e: MouseEvent): void => { e.stopPropagation(); onControl(cmd) }
  return (
    <div style={{ padding: '18px 20px', color: '#F2F4F8' }}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <Cover src={media?.cover ?? null} size={58} radius={14} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{media?.title ?? 'Nada a tocar'}</div>
          <div style={{ fontSize: 13, color: '#A3A8B5', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{media ? media.artist || media.album : 'Põe música no Spotify ou noutra app'}</div>
        </div>
        {media && <Eq height={18} />}
      </div>
      <div style={{ marginTop: 14, height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.15)' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: '#fff' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: '#A3A8B5', marginTop: 5 }}>
        <span>{media ? mmss(pos) : '0:00'}</span><span>{media && media.duration ? `-${mmss(Math.max(0, media.duration - pos))}` : ''}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 34, fontSize: 22, marginTop: 4 }}>
        <button type="button" className="ag-island-btn" aria-label="Anterior" disabled={!media} onClick={click('previous')}>⏮</button>
        <button type="button" className="ag-island-btn" aria-label={media?.playing ? 'Pausa' : 'Tocar'} disabled={!media} onClick={click('toggle')}
          style={{ width: 42, height: 42, background: '#fff', color: '#06070A', fontSize: 16 }}>{media?.playing ? '❚❚' : '▶'}</button>
        <button type="button" className="ag-island-btn" aria-label="Seguinte" disabled={!media} onClick={click('next')}>⏭</button>
      </div>
      <div style={{ textAlign: 'center', fontSize: 11, color: '#7D8391', marginTop: 8 }}>
        {media ? (media.source === 'spotify' ? 'Spotify · conta ligada' : `${media.app} · música do Windows`) : 'Música do Windows ou Spotify (Definições › Música)'}
      </div>
    </div>
  )
}

/**
 * Dynamic island da barra de cima: um comprimido com a música a tocar; clicar abre os comandos
 * por baixo. Esc ou um clique fora fecham.
 */
export function TitleBarIsland({ accent, button }: { accent: string; button: string }): JSX.Element {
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
  const vars = { '--ag-eq': accent, '--ag-btn': button, WebkitAppRegion: 'no-drag' } as CSSProperties
  return (
    <div ref={box} data-testid="music-island" className={media?.playing ? '' : 'ag-paused'}
      style={{ ...vars, position: 'absolute', left: '50%', top: 4, transform: 'translateX(-50%)', zIndex: 30 }}>
      <style>{ISLAND_CSS}</style>
      <button
        type="button" aria-expanded={open} aria-label={media ? `${media.title}, ${media.artist}` : 'Nada a tocar'}
        onClick={() => setOpen((o) => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 9, height: 28, width: media ? 250 : 150, padding: '0 12px 0 6px', boxSizing: 'border-box', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(5,5,6,0.92)', color: '#F2F4F8', font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'width .35s cubic-bezier(.34,1.3,.64,1)' }}
      >
        {media ? <Cover src={media.cover} size={18} radius={5} /> : <span aria-hidden="true" style={{ width: 18, textAlign: 'center', color: '#7D8391' }}>♪</span>}
        <span style={{ flex: 1, minWidth: 0, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: media ? '#F2F4F8' : '#7D8391' }}>
          {media ? `${media.title}${media.artist ? ` · ${media.artist}` : ''}` : 'Nada a tocar'}
        </span>
        {media && <Eq height={14} />}
      </button>
      {open && (
        <div className="ag-drop" role="dialog" aria-label="Música"
          style={{ position: 'absolute', top: 34, left: '50%', marginLeft: -190, width: 380, borderRadius: 28, background: 'rgba(5,5,6,0.95)', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 18px 40px rgba(0,0,0,0.45)' }}>
          <IslandPanel media={media} onControl={control} />
        </div>
      )}
    </div>
  )
}
