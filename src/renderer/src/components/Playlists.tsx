import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { MediaState, MusicLibrary, MusicPlaylist, MusicTrack, PlayResult } from '../../../shared/api'
import { api } from '../data'
import { Cover, Eq, type IslandColors } from './MusicIsland'

/**
 * As playlists do Spotify na ilha da música (proposta v10). A lista só aparece quando se carrega
 * no botão das playlists da ilha (ou na nota, quando não está nada a tocar).
 */

/** Lê as playlists da conta do Spotify; com a fonte Windows fica { state: 'windows' } e a ilha não mostra o botão. */
export function useMusicLibrary(): { lib: MusicLibrary | null; reload: () => void } {
  const [lib, setLib] = useState<MusicLibrary | null>(null)
  const live = useRef(true)
  const reload = useCallback(() => {
    void api().getMusicLibrary().then((l) => { if (live.current) setLib(l) }).catch(() => { if (live.current) setLib({ state: 'offline' }) })
  }, [])
  useEffect(() => {
    live.current = true
    reload()
    const off = api().onDataChanged(reload)
    return () => { live.current = false; off() }
  }, [reload])
  return { lib, reload }
}

/** A ilha mostra o botão das playlists: o Spotify está ligado (mesmo que falte a permissão nova). */
export const canBrowse = (lib: MusicLibrary | null): boolean => !!lib && lib.state !== 'windows'

export function PlaylistIcon({ size = 16 }: { size?: number }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style={{ display: 'block' }}>
      <path d="M3 6h12v2H3zM3 10h12v2H3zM3 14h8v2H3zM17 6h4v2h-2v8.5a2.5 2.5 0 1 1-2-2.45z" />
    </svg>
  )
}

/** Botão da ilha que mostra e esconde as playlists. */
export function PlaylistsToggle({ on, onToggle, colors }: { on: boolean; onToggle: () => void; colors: IslandColors }): JSX.Element {
  return (
    <button
      type="button" className="ag-island-btn" aria-pressed={on} aria-label="Playlists" title="Playlists"
      onClick={(e) => { e.stopPropagation(); onToggle() }}
      style={{ width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', background: on ? colors.play : colors.ctl, color: on ? colors.onPlay : colors.text }}
    >
      <PlaylistIcon />
    </button>
  )
}

const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const songs = (n: number | null): string => (n === null ? '' : n === 1 ? '1 música' : `${n.toLocaleString('pt-PT')} músicas`)

const PLAY_ERRORS: Record<Exclude<PlayResult, 'ok'>, string> = {
  'no-device': 'Não encontrámos o Spotify aberto. Abre-o e tenta outra vez.',
  premium: 'Pôr a tocar a partir do Gambit pede Spotify Premium.',
  reconnect: 'Liga outra vez o Spotify em Definições › Música.',
  failed: 'O Spotify não respondeu. Tenta outra vez.'
}

const ROW_CSS = `
.ag-pl-row{width:100%;display:flex;align-items:center;gap:12px;padding:6px 8px;border-radius:12px;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}
.ag-pl-row:hover,.ag-pl-row:focus-visible{background:var(--ag-pl-hover)}
.ag-pl-row:focus-visible{outline:2px solid var(--ag-eq,#8CA9FF);outline-offset:-2px}
.ag-pl-row .ag-pl-pi{opacity:0;transition:opacity .15s ease}
.ag-pl-row:hover .ag-pl-pi,.ag-pl-row:focus-visible .ag-pl-pi{opacity:1}
.ag-pl-more{width:28px;height:28px;flex:0 0 auto;border-radius:8px;display:flex;align-items:center;justify-content:center;font:inherit;font-size:18px;line-height:1;border:0;background:transparent;cursor:pointer}
.ag-pl-more:hover,.ag-pl-more:focus-visible{background:var(--ag-pl-hover)}
.ag-pl-list{overflow-y:auto;scrollbar-width:thin}
.ag-pl-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,0.25);border-top-color:currentColor;animation:agPlSpin .8s linear infinite;flex:0 0 auto}
@keyframes agPlSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.ag-pl-spin{animation:none}}
`

function PlayDot({ colors }: { colors: IslandColors }): JSX.Element {
  return (
    <span className="ag-pl-pi" aria-hidden="true" style={{ width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: colors.play, color: colors.onPlay, flex: '0 0 auto' }}>
      <svg width={12} height={12} viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
    </span>
  )
}

/**
 * A lista das playlists (com pesquisa) e, ao carregar na seta, as músicas de uma delas.
 * Clicar numa playlist ou numa música põe-na a tocar; com o Spotify fechado, o Gambit abre-o primeiro.
 */
export function PlaylistBrowser({ lib, media, colors, onRetry, maxHeight = 300 }: {
  lib: MusicLibrary | null; media: MediaState | null; colors: IslandColors; onRetry: () => void; maxHeight?: number
}): JSX.Element {
  const [q, setQ] = useState('')
  const [view, setView] = useState<MusicPlaylist | null>(null)
  const [tracks, setTracks] = useState<MusicTrack[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  // passados 2 s ainda à espera: o Spotify estava fechado e o Gambit está a abri-lo
  const [slow, setSlow] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const live = useRef(true)
  useEffect(() => () => { live.current = false }, [])

  useEffect(() => {
    if (!view) return
    setTracks(null)
    let on = true
    void api().getPlaylistTracks(view.id).then((t) => { if (on) setTracks(t) }).catch(() => { if (on) setTracks([]) })
    return () => { on = false }
  }, [view])

  const playlists = lib?.state === 'ok' ? lib.playlists : []
  const shown = useMemo(() => {
    const s = q.trim().toLocaleLowerCase('pt-PT')
    return s ? playlists.filter((p) => p.name.toLocaleLowerCase('pt-PT').includes(s)) : playlists
  }, [playlists, q])

  const play = (key: string, playlist: MusicPlaylist, track: MusicTrack | null) => (e: MouseEvent): void => {
    e.stopPropagation()
    if (busy) return
    setBusy(key)
    setSlow(false)
    setMsg(null)
    const timer = setTimeout(() => { if (live.current) setSlow(true) }, 2000)
    void api().playMusic(playlist.uri, track?.uri ?? null)
      .then((r) => { if (live.current && r !== 'ok') setMsg(PLAY_ERRORS[r]) })
      .catch(() => { if (live.current) setMsg(PLAY_ERRORS.failed) })
      .finally(() => { clearTimeout(timer); if (live.current) { setBusy(null); setSlow(false) } })
  }
  const openApp = (e: MouseEvent): void => { e.stopPropagation(); void api().openMusicApp().catch(() => undefined) }

  const vars = { '--ag-pl-hover': colors.ctl } as CSSProperties
  const ellipsis: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }
  const linkBtn: CSSProperties = { font: 'inherit', fontSize: 12, fontWeight: 600, border: 0, background: 'transparent', color: colors.text, cursor: 'pointer', padding: '4px 6px', borderRadius: 8 }
  const note = (text: string, retry = false): JSX.Element => (
    <div role="status" style={{ padding: '14px 10px', fontSize: 13, color: colors.sub, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
      <span>{text}</span>
      {retry && <button type="button" className="ag-island-btn" onClick={(e) => { e.stopPropagation(); onRetry() }} style={{ ...linkBtn, background: colors.ctl }}>Tentar outra vez</button>}
    </div>
  )

  let body: JSX.Element
  if (!lib) body = note('A carregar as tuas playlists…')
  else if (lib.state === 'reconnect') body = note('Para veres as tuas playlists, carrega em "Ligar outra vez" em Definições › Música e aceita a permissão nova no Spotify.')
  else if (lib.state === 'offline') body = note('O Spotify não respondeu agora.', true)
  else if (lib.state === 'windows') body = note('Liga a tua conta Spotify em Definições › Música para escolheres playlists aqui.')
  else if (view) {
    const viewActive = media?.contextUri === view.uri
    body = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 4px 8px' }}>
          <button type="button" className="ag-island-btn" onClick={(e) => { e.stopPropagation(); setView(null); setMsg(null) }} style={{ ...linkBtn, color: colors.sub }}>‹ Playlists</button>
          <Cover src={view.cover} size={28} radius={6} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, ...ellipsis }}>{view.name}</span>
          <button type="button" className="ag-island-btn" onClick={play(`all:${view.id}`, view, null)}
            style={{ ...linkBtn, background: colors.play, color: colors.onPlay, padding: '5px 12px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 6 }}>
            {busy === `all:${view.id}` && <span className="ag-pl-spin" />}Tocar tudo
          </button>
        </div>
        <div className="ag-pl-list" role="list" aria-label={`Músicas de ${view.name}`} style={{ maxHeight: maxHeight - 50 }}>
          {tracks === null && note('A carregar as músicas…')}
          {tracks?.length === 0 && note('Não conseguimos ler as músicas desta playlist. As do próprio Spotify (Descobertas da Semana, Daily Mix) o Spotify não as mostra a outras apps.')}
          {tracks?.map((s, i) => {
            const on = viewActive && !!media?.itemUri && media.itemUri === s.uri
            const key = `t:${view.id}:${i}`
            return (
              <div role="listitem" key={key}>
                <button type="button" className="ag-pl-row" onClick={play(key, view, s)} aria-label={`Tocar ${s.name}${s.artist ? `, de ${s.artist}` : ''}`}
                  style={{ background: on ? colors.ctl : undefined }}>
                  <span style={{ width: 22, textAlign: 'right', fontSize: 12, color: on ? 'var(--ag-eq, #8CA9FF)' : colors.sub, fontVariantNumeric: 'tabular-nums', flex: '0 0 auto' }}>
                    {busy === key ? <span className="ag-pl-spin" style={{ display: 'inline-block' }} /> : on ? '♪' : i + 1}
                  </span>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: on ? 'var(--ag-eq, #8CA9FF)' : colors.text, ...ellipsis }}>{s.name}</span>
                    <span style={{ fontSize: 11, color: colors.sub, ...ellipsis }}>{s.artist}</span>
                  </span>
                  <span style={{ fontSize: 11, color: colors.sub, fontVariantNumeric: 'tabular-nums' }}>{s.duration ? mmss(s.duration) : ''}</span>
                </button>
              </div>
            )
          })}
        </div>
      </>
    )
  } else {
    body = (
      <>
        {playlists.length > 6 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 30, padding: '0 10px', margin: '0 2px 8px', borderRadius: 999, background: 'rgba(0,0,0,0.18)', color: colors.sub }}>
            <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input aria-label="Procurar nas playlists" placeholder="Procurar nas playlists" value={q} onChange={(e) => setQ(e.target.value)} onClick={(e) => e.stopPropagation()}
              style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 12, color: colors.text }} />
          </div>
        )}
        <div className="ag-pl-list" role="list" aria-label="As tuas playlists" style={{ maxHeight: maxHeight - (playlists.length > 6 ? 38 : 0) }}>
          {playlists.length === 0 && note('Ainda não tens playlists no Spotify.')}
          {playlists.length > 0 && shown.length === 0 && note(`Nenhuma playlist com "${q.trim()}".`)}
          {shown.map((p) => {
            const active = media?.contextUri === p.uri
            const key = `p:${p.id}`
            return (
              <div role="listitem" key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button type="button" className="ag-pl-row" onClick={play(key, p, null)} aria-label={active ? `${p.name}, a tocar` : `Tocar ${p.name}`}
                  style={{ flex: 1, minWidth: 0, background: active ? colors.ctl : undefined }}>
                  <Cover src={p.cover} size={40} radius={8} />
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: active ? 'var(--ag-eq, #8CA9FF)' : colors.text, ...ellipsis }}>{p.name}</span>
                    <span style={{ fontSize: 11, color: colors.sub, ...ellipsis }}>
                      {busy === key ? (slow ? 'A abrir o Spotify…' : 'A pôr a tocar…') : [songs(p.tracks), p.collaborative ? 'colaborativa' : ''].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {busy === key ? <span className="ag-pl-spin" /> : active ? <Eq height={14} /> : <PlayDot colors={colors} />}
                </button>
                <button type="button" className="ag-pl-more" aria-label={`Ver as músicas de ${p.name}`} onClick={(e) => { e.stopPropagation(); setMsg(null); setView(p) }} style={{ color: colors.sub }}>›</button>
              </div>
            )
          })}
        </div>
      </>
    )
  }

  return (
    <div data-testid="playlist-browser" onClick={(e) => e.stopPropagation()} style={{ ...vars, padding: '10px 10px 8px', color: colors.text, display: 'flex', flexDirection: 'column' }}>
      <style>{ROW_CSS}</style>
      {body}
      {msg && <div role="alert" style={{ padding: '8px 8px 0', fontSize: 12, color: colors.sub, lineHeight: 1.4 }}>{msg}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 6 }}>
        <button type="button" className="ag-island-btn" onClick={openApp} style={{ ...linkBtn, color: colors.sub }}>Abrir o Spotify ↗</button>
      </div>
    </div>
  )
}
