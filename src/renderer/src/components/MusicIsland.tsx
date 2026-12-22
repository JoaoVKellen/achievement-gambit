import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { MediaCommand, MediaState } from '../../../shared/api'
import { api } from '../data'
import { glass } from '../glass'
import { useTheme } from '../theme'
import { PlaylistBrowser, PlaylistsToggle, canBrowse, useMusicLibrary } from './Playlists'

const VOLUME_SEND_MS = 120
const VOLUME_HOLD_MS = 600

/** Lê a música a tocar (Windows ou Spotify, conforme Definições) enquanto a janela está à vista. */
export function useMedia(intervalMs = 1500): { media: MediaState | null; control: (cmd: MediaCommand) => void } {
  const [media, setMedia] = useState<MediaState | null>(null)
  // a arrastar o volume: o último valor escolhido, enviado no máximo de 120 em 120 ms
  const volume = useRef<{ value: number; at: number; timer: ReturnType<typeof setTimeout> | null }>({ value: 0, at: 0, timer: null })
  useEffect(() => {
    let live = true
    const poll = (): void => {
      void api().getMedia().then((m) => {
        if (!live) return
        // uma leitura pedida antes de o volume chegar ao leitor não faz a barra saltar para trás
        const v = volume.current
        setMedia(m?.volume !== undefined && Date.now() - v.at < VOLUME_HOLD_MS ? { ...m, volume: v.value } : m)
      }).catch(() => undefined)
    }
    poll()
    const h = setInterval(() => { if (document.visibilityState !== 'hidden') poll() }, intervalMs)
    return () => { live = false; clearInterval(h) }
  }, [intervalMs])
  const control = useCallback((cmd: MediaCommand) => {
    if (typeof cmd === 'object') {
      const v = volume.current
      v.value = cmd.volume
      v.at = Date.now()
      setMedia((m) => (m ? { ...m, volume: cmd.volume } : m))
      v.timer ??= setTimeout(() => { v.timer = null; void api().mediaControl({ volume: v.value }) }, VOLUME_SEND_MS)
      return
    }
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
.ag-vol{-webkit-appearance:none;appearance:none;width:72px;height:16px;margin:0;background:none;cursor:pointer}
.ag-vol::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(to right,var(--ag-eq,#FFFFFF) var(--v),var(--ag-vol-track) var(--v))}
.ag-vol::-webkit-slider-thumb{-webkit-appearance:none;width:11px;height:11px;margin-top:-4px;border-radius:50%;background:var(--ag-vol-thumb)}
.ag-vol:focus-visible{outline:2px solid var(--ag-eq,#8CA9FF);outline-offset:2px;border-radius:8px}
.ag-vol:disabled{opacity:.4;cursor:default}
/* no cartão fixo (estreito) o volume passa para uma linha só dele */
@container (max-width:220px){.ag-volbox{width:100%}.ag-vol{flex:1;min-width:0}}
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

/** Altifalante com mais ou menos ondas, ou riscado sem som. */
function VolumeIcon({ level }: { level: number }): JSX.Element {
  return (
    <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block' }} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" stroke="none" />
      {level === 0 ? <path d="M16 9.5l5 5M21 9.5l-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />}
      {level > 50 && <path d="M18.2 6.3a8 8 0 0 1 0 11.4" />}
    </svg>
  )
}

/** Volume da app que toca (ou do aparelho do Spotify): o altifalante corta e repõe o som, a barra regula. */
function VolumeControl({ value, onChange, disabled, colors }: { value: number; onChange: (v: number) => void; disabled: boolean; colors: IslandColors }): JSX.Element {
  // o volume a repor depois de cortar o som
  const before = useRef(value || 50)
  if (value > 0) before.current = value
  return (
    <div className="ag-volbox" onClick={(e) => e.stopPropagation()} style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 2 }}>
      <button type="button" className="ag-island-btn" aria-label={value === 0 ? 'Repor o som' : 'Cortar o som'} disabled={disabled}
        onClick={() => onChange(value === 0 ? before.current : 0)}
        style={{ width: 28, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><VolumeIcon level={value} /></button>
      <input type="range" className="ag-vol" min={0} max={100} value={value} disabled={disabled}
        aria-label="Volume da música" aria-valuetext={`${value}%`} title={`Volume: ${value}%`}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--v': `${value}%`, '--ag-vol-track': colors.track, '--ag-vol-thumb': colors.play } as CSSProperties} />
    </div>
  )
}

/**
 * Ilha sem nada a tocar: um círculo só com a nota. Ao passar o rato estica e diz
 * "Põe música no Spotify". Clicar abre o Spotify (a app ou o leitor no navegador) ou, com a conta
 * do Spotify ligada (onOpen), mostra as playlists.
 */
export function IdleIsland({ height, wide, fontSize, className, style, color, sub, onOpen, expanded = false }: {
  height: number; wide: number; fontSize: number; className?: string; style?: CSSProperties; color: string; sub: string
  onOpen?: () => void; expanded?: boolean
}): JSX.Element {
  const [hoverState, setHover] = useState(false)
  const hover = hoverState || expanded
  return (
    <button
      type="button" className={`ag-island-btn${className ? ` ${className}` : ''}`}
      aria-label={onOpen ? 'Nada a tocar. Escolher uma playlist do Spotify' : 'Nada a tocar. Abrir o Spotify'}
      aria-expanded={onOpen ? expanded : undefined}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      onClick={(e) => { e.stopPropagation(); if (onOpen) onOpen(); else void api().openMusicApp().catch(() => undefined) }}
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

/** Cores do painel: as do vidro do overlay por defeito, que seguem a luz do jogo; a barra de cima passa as do tema. */
export interface IslandColors { text: string; sub: string; track: string; ctl: string; play: string; onPlay: string }
export const ON_DARK: IslandColors = {
  text: 'var(--ink, #F2F4F8)', sub: 'var(--sub, #A3A8B5)', track: 'var(--track, rgba(255,255,255,0.15))', ctl: 'var(--track, rgba(255,255,255,0.08))',
  play: 'var(--cta, #FFFFFF)', onPlay: 'var(--on-cta, #06070A)'
}

/**
 * Ilha aberta (proposta v7 B): capa à esquerda; título, artista, progresso e comandos à direita.
 * O título só aparece aqui (a pílula aberta fica só com a capa e as ondas) e não há linha da fonte.
 */
export function IslandPanel({ media, onControl, colors = ON_DARK, playlistsOn, onTogglePlaylists }: {
  media: MediaState | null; onControl: (cmd: MediaCommand) => void; colors?: IslandColors
  /** com a conta do Spotify ligada: botão que mostra e esconde as playlists */
  playlistsOn?: boolean; onTogglePlaylists?: () => void
}): JSX.Element {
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
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8, containerType: 'inline-size' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: 15, fontWeight: 700, ...ellipsis }}>{media?.title ?? 'Nada a tocar'}</span>
          <span style={{ fontSize: 12, color: colors.sub, ...ellipsis }}
            title={media?.limitedUntil && media.limitedUntil > Date.now() ? 'O Spotify limitou os pedidos desta app: os botões voltam a funcionar a esta hora.' : undefined}>
            {media?.limitedUntil && media.limitedUntil > Date.now()
              ? `Spotify em pausa até às ${new Date(media.limitedUntil).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}`
              : media ? media.artist || media.album : 'Põe música a tocar no Spotify ou noutra app'}
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 10, color: colors.sub, fontVariantNumeric: 'tabular-nums' }}>
          <span>{media ? mmss(pos) : '0:00'}</span>
          <div style={{ flex: 1, height: 3, borderRadius: 3, background: colors.track }}>
            <div style={{ width: `${pct}%`, height: '100%', borderRadius: 3, background: 'var(--ag-eq, #FFFFFF)' }} />
          </div>
          <span>{media && media.duration ? `-${mmss(Math.max(0, media.duration - pos))}` : ''}</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, rowGap: 4 }}>
          <button type="button" className="ag-island-btn" aria-label="Anterior" disabled={!media} onClick={click('previous')} style={ctl}><MediaIcon name="previous" /></button>
          <button type="button" className="ag-island-btn" aria-label={media?.playing ? 'Pausa' : 'Tocar'} disabled={!media} onClick={click('toggle')}
            style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.play, color: colors.onPlay }}>
            <MediaIcon name={media?.playing ? 'pause' : 'play'} />
          </button>
          <button type="button" className="ag-island-btn" aria-label="Seguinte" disabled={!media} onClick={click('next')} style={ctl}><MediaIcon name="next" /></button>
          {media?.volume !== undefined && (
            <VolumeControl value={media.volume} disabled={!!media.limitedUntil && media.limitedUntil > Date.now()} colors={colors}
              onChange={(volume) => onControl({ volume })} />
          )}
          {onTogglePlaylists && (
            <span style={{ marginLeft: media?.volume !== undefined ? 0 : 'auto' }}><PlaylistsToggle on={!!playlistsOn} onToggle={onTogglePlaylists} colors={colors} /></span>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Dynamic island da barra de cima: um comprimido com a música a tocar. Passar o rato (ou o foco do
 * teclado, ou um clique) abre os comandos por baixo; sair com o rato, Esc ou um clique fora fecham.
 * Com o Spotify ligado, o botão das playlists mostra a lista por baixo dos comandos; sem nada a tocar,
 * a nota abre logo a lista.
 */
export function TitleBarIsland({ accent, button }: { accent: string; button: string }): JSX.Element {
  const t = useTheme()
  const { media, control } = useMedia()
  const { lib, reload } = useMusicLibrary()
  const [open, setOpen] = useState(false)
  const [lists, setLists] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const close = useCallback(() => { setOpen(false); setLists(false) }, [])
  useEffect(() => {
    if (!open) return
    const out = (e: globalThis.MouseEvent): void => { if (box.current && !box.current.contains(e.target as Node)) close() }
    const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') close() }
    document.addEventListener('mousedown', out)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc) }
  }, [open, close])
  const playing = !!media
  // sem música e sem a lista aberta, o painel não tem nada para mostrar
  useEffect(() => { if (!playing && !lists) setOpen(false) }, [playing, lists])
  const browse = canBrowse(lib)
  const vars = { '--ag-eq': accent, '--ag-btn': button, WebkitAppRegion: 'no-drag' } as CSSProperties
  // pílula e painel no mesmo vidro dos cartões (proposta v7 B); aberta, a pílula fica só com a capa e as ondas
  const material = glass(t, true)
  const colors: IslandColors = {
    text: t.text, sub: t.sub, ctl: t.fill,
    track: t.dark ? 'rgba(255,255,255,0.15)' : 'rgba(20,26,40,0.14)',
    play: t.dark ? '#FFFFFF' : t.text, onPlay: t.dark ? '#06070A' : '#FFFFFF'
  }
  const width = open ? 64 : 250
  const toggleLists = (): void => { setLists((v) => !v); reload() }
  const panel = open && (media || lists) && (
    // a faixa transparente por cima do painel liga-o à pílula: o rato passa de um para o outro sem o fechar
    <div style={{ position: 'absolute', top: 26, left: '50%', marginLeft: -210, width: 420, paddingTop: 7, WebkitAppRegion: 'no-drag' } as CSSProperties}>
      <div className="ag-drop" role="dialog" aria-label="Música"
        style={{ ...material, borderRadius: 20, boxShadow: `${t.hi}, 0 18px 40px rgba(0,0,0,${t.dark ? 0.35 : 0.14})` }}>
        {media && (
          <IslandPanel media={media} onControl={control} colors={colors}
            playlistsOn={lists} onTogglePlaylists={browse ? toggleLists : undefined} />
        )}
        {lists && browse && (
          // por baixo da lista o vidro fica mais fechado, para o texto da página não se ler através dela
          <div style={{
            borderTop: media ? `1px solid ${t.dark ? 'rgba(255,255,255,0.08)' : 'rgba(20,26,40,0.08)'}` : undefined,
            background: t.dark ? 'rgba(14,15,19,0.7)' : 'rgba(255,255,255,0.7)',
            borderRadius: media ? '0 0 20px 20px' : 20
          }}>
            <PlaylistBrowser lib={lib} media={media} colors={colors} onRetry={reload} maxHeight={media ? 300 : 380} />
          </div>
        )}
      </div>
    </div>
  )
  if (!media) {
    return (
      <div ref={box} data-testid="music-island"
        onMouseLeave={() => { if (lists) close() }}
        style={{ ...vars, position: 'absolute', left: '50%', top: 5, transform: 'translateX(-50%)', zIndex: 30 }}>
        <style>{ISLAND_CSS}</style>
        <IdleIsland height={26} wide={162} fontSize={11} color={t.text} sub={t.sub} style={{ ...material, borderRadius: 13 }}
          expanded={lists}
          onOpen={browse ? () => { if (lists) close(); else { setLists(true); setOpen(true); reload() } } : undefined} />
        {panel}
      </div>
    )
  }
  return (
    <div ref={box} data-testid="music-island" className={media?.playing ? '' : 'ag-paused'}
      onMouseEnter={() => setOpen(true)} onMouseLeave={close}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) close() }}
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
      {panel}
    </div>
  )
}
