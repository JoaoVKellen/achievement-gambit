import { rad } from '../glass'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import type { MediaState, MusicLibrary, MusicPlaylist, MusicSearch, MusicTrack, MusicTracks, PlayResult, SpotifyFailure } from '../../../shared/api'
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

export const PLAY_ERRORS: Record<Exclude<PlayResult, 'ok'>, string> = {
  'no-device': 'Não encontrámos o Spotify aberto. Abre-o e tenta outra vez.',
  premium: 'Pôr a tocar a partir do Ourox pede Spotify Premium.',
  reconnect: 'Liga outra vez o Spotify em Definições › Música e Discord.',
  limited: 'O Spotify está a limitar os pedidos desta app. Tenta daqui a pouco.',
  failed: 'O Spotify não respondeu. Tenta outra vez.'
}

const hhmm = (ms: number): string => new Date(ms).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })

/** O que correu mal com o Spotify, em palavras, com o código e a mensagem dele quando não é um caso conhecido. */
export function spotifyProblem(f: Partial<SpotifyFailure>, what: 'search' | 'tracks' | 'library', now = Date.now()): string {
  const s = f.status ?? 0
  if (s === 429) {
    return f.until && f.until - now > 90_000
      ? `O Spotify pôs a tua app do Spotify em pausa por excesso de pedidos${f.detail ? ` (${f.detail})` : ''}. Volta a funcionar às ${hhmm(f.until)}.`
      : 'O Spotify está a limitar os pedidos desta app. Tenta daqui a um minuto.'
  }
  if (s === 0) return 'Sem ligação ao Spotify. Confirma a internet e tenta outra vez.'
  if (s === 401) return 'O login no Spotify caducou. Carrega em "Ligar outra vez" em Definições › Música e Discord.'
  if (what === 'tracks' && (s === 403 || s === 404)) {
    return 'O Spotify não deixa outras apps lerem as músicas desta playlist (as do próprio Spotify, como as Daily Mix, ficam de fora). O "Tocar tudo" funciona na mesma.'
  }
  if (s === 403) return `O Spotify recusou o pedido${f.detail ? ` (${f.detail})` : ''}. Confirma que a tua conta está na lista de utilizadores da tua app em developer.spotify.com.`
  return `O Spotify recusou o pedido (erro ${s}${f.detail ? `: ${f.detail}` : ''}).`
}

const ROW_CSS = `
.ag-pl-item{position:relative}
.ag-pl-row{width:100%;display:flex;align-items:center;gap:12px;padding:6px 8px;border-radius:12px;box-sizing:border-box;text-align:left;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}
.ag-pl-row:hover,.ag-pl-row:focus-visible,.ag-pl-item:hover .ag-pl-row{background:var(--ag-pl-hover)}
.ag-pl-row:focus-visible{outline:2px solid var(--ag-eq,#8CA9FF);outline-offset:-2px}
.ag-pl-play{position:absolute;left:12px;top:50%;margin-top:-16px;width:32px;height:32px;border-radius:50%;border:0;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;opacity:0;transition:opacity .15s ease,transform .15s ease;box-shadow:0 4px 12px rgba(0,0,0,0.35)}
.ag-pl-item:hover .ag-pl-play,.ag-pl-play:focus-visible,.ag-pl-play.on{opacity:1}
.ag-pl-play:hover{transform:scale(1.06)}
.ag-pl-play:focus-visible{outline:2px solid var(--ag-eq,#8CA9FF);outline-offset:2px}
.ag-pl-list{overflow-y:auto;scrollbar-width:thin}
.ag-pl-h{font-size:11px;font-weight:700;letter-spacing:.06em;padding:8px 8px 4px;text-transform:uppercase}
.ag-pl-spin{width:14px;height:14px;border-radius:50%;border:2px solid rgba(255,255,255,0.25);border-top-color:currentColor;animation:agPlSpin .8s linear infinite;flex:0 0 auto}
@keyframes agPlSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion: reduce){.ag-pl-spin{animation:none}.ag-pl-play{transition:none}}
`

const PLAY_PATH = 'M8 5v14l11-7z'
const ellipsis: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }

/** Linha de uma playlist: clicar abre-a (as músicas); o ▶ por cima da capa põe-na a tocar. */
function PlaylistRow({ p, active, busy, slow, colors, onOpen, onPlay }: {
  p: MusicPlaylist; active: boolean; busy: boolean; slow: boolean; colors: IslandColors; onOpen: () => void; onPlay: (e: MouseEvent) => void
}): JSX.Element {
  const sub = busy
    ? (slow ? 'A abrir o Spotify…' : 'A pôr a tocar…')
    : [songs(p.tracks), p.collaborative ? 'colaborativa' : '', p.owner && p.tracks === null ? `de ${p.owner}` : ''].filter(Boolean).join(' · ')
  return (
    <div role="listitem" className="ag-pl-item">
      <button type="button" className="ag-pl-row" aria-label={`Ver as músicas de ${p.name}`} onClick={(e) => { e.stopPropagation(); onOpen() }}
        style={{ background: active ? colors.ctl : undefined }}>
        <Cover src={p.cover} size={40} radius={8} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: active ? 'var(--ag-eq, #8CA9FF)' : colors.text, ...ellipsis }}>{p.name}</span>
          <span style={{ fontSize: 11, color: colors.sub, ...ellipsis }}>{sub}</span>
        </span>
        {active && !busy && <Eq height={14} />}
        <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, color: colors.sub, padding: '0 2px' }}>›</span>
      </button>
      <button type="button" className={`ag-pl-play${busy ? ' on' : ''}`} aria-label={active ? `${p.name}, a tocar. Tocar outra vez` : `Tocar ${p.name}`} onClick={onPlay}
        style={{ background: colors.play, color: colors.onPlay }}>
        {busy ? <span className="ag-pl-spin" /> : <svg width={13} height={13} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PLAY_PATH} /></svg>}
      </button>
    </div>
  )
}

/** Linha de uma música da pesquisa: clicar põe-na a tocar. */
function TrackRow({ s, on, busy, colors, onPlay }: { s: MusicTrack; on: boolean; busy: boolean; colors: IslandColors; onPlay: (e: MouseEvent) => void }): JSX.Element {
  return (
    <div role="listitem">
      <button type="button" className="ag-pl-row" onClick={onPlay} aria-label={`Tocar ${s.name}${s.artist ? `, de ${s.artist}` : ''}`} style={{ background: on ? colors.ctl : undefined }}>
        <Cover src={s.cover ?? null} size={36} radius={6} />
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 13, fontWeight: 600, color: on ? 'var(--ag-eq, #8CA9FF)' : colors.text, ...ellipsis }}>{s.name}</span>
          <span style={{ fontSize: 11, color: colors.sub, ...ellipsis }}>{s.artist}</span>
        </span>
        {busy ? <span className="ag-pl-spin" /> : on ? <Eq height={14} /> : <span style={{ fontSize: 11, color: colors.sub, fontVariantNumeric: 'tabular-nums' }}>{s.duration ? mmss(s.duration) : ''}</span>}
      </button>
    </div>
  )
}

/** espera depois da última tecla antes de procurar (cada pesquisa gasta quota do Spotify) */
const SEARCH_DELAY_MS = 500

/**
 * As tuas playlists (clicar abre as músicas, o ▶ toca) e uma pesquisa no Spotify inteiro: músicas
 * e playlists, mais as tuas playlists com esse nome. Com o Spotify fechado, o Ourox abre-o primeiro.
 */
export function PlaylistBrowser({ lib, media, colors, onRetry, maxHeight = 300 }: {
  lib: MusicLibrary | null; media: MediaState | null; colors: IslandColors; onRetry: () => void; maxHeight?: number
}): JSX.Element {
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ q: string; r: MusicSearch } | null>(null)
  const [view, setView] = useState<MusicPlaylist | null>(null)
  const [tracks, setTracks] = useState<MusicTracks | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  // passados 2 s ainda à espera: o Spotify estava fechado e o Ourox está a abri-lo
  const [slow, setSlow] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const live = useRef(true)
  useEffect(() => () => { live.current = false }, [])

  useEffect(() => {
    if (!view) return
    setTracks(null)
    let on = true
    void api().getPlaylistTracks(view.id).then((t) => { if (on) setTracks(t) }).catch(() => { if (on) setTracks({ state: 'error', status: 0 }) })
    return () => { on = false }
  }, [view])

  const query = q.trim()
  useEffect(() => {
    if (query.length < 2) return
    let on = true
    const h = setTimeout(() => {
      void api().searchMusic(query)
        .then((r) => { if (on) setFound({ q: query, r }) })
        .catch(() => { if (on) setFound({ q: query, r: { state: 'offline', status: 0 } }) })
    }, SEARCH_DELAY_MS)
    return () => { on = false; clearTimeout(h) }
  }, [query])

  const playlists = lib?.state === 'ok' ? lib.playlists : []
  const mine = useMemo(() => {
    const s = query.toLocaleLowerCase('pt-PT')
    return s ? playlists.filter((p) => p.name.toLocaleLowerCase('pt-PT').includes(s)) : playlists
  }, [playlists, query])

  const play = (key: string, playlistUri: string | null, trackUri: string | null) => (e: MouseEvent): void => {
    e.stopPropagation()
    if (busy) return
    setBusy(key)
    setSlow(false)
    setMsg(null)
    const timer = setTimeout(() => { if (live.current) setSlow(true) }, 2000)
    void api().playMusic(playlistUri, trackUri)
      .then((r) => { if (live.current && r !== 'ok') setMsg(PLAY_ERRORS[r]) })
      .catch(() => { if (live.current) setMsg(PLAY_ERRORS.failed) })
      .finally(() => { clearTimeout(timer); if (live.current) { setBusy(null); setSlow(false) } })
  }
  const open = (p: MusicPlaylist): void => { setMsg(null); setView(p) }
  const openApp = (e: MouseEvent): void => { e.stopPropagation(); void api().openMusicApp().catch(() => undefined) }
  const row = (p: MusicPlaylist, keyPrefix = 'p'): JSX.Element => (
    <PlaylistRow key={`${keyPrefix}:${p.id}`} p={p} active={media?.contextUri === p.uri} busy={busy === `p:${p.id}`} slow={slow} colors={colors}
      onOpen={() => open(p)} onPlay={play(`p:${p.id}`, p.uri, null)} />
  )

  const vars = { '--ag-pl-hover': colors.ctl } as CSSProperties
  const linkBtn: CSSProperties = { font: 'inherit', fontSize: 12, fontWeight: 600, border: 0, background: 'transparent', color: colors.text, cursor: 'pointer', padding: '4px 6px', borderRadius: rad(8) }
  const note = (text: string, retry = false): JSX.Element => (
    <div role="status" style={{ padding: '14px 10px', fontSize: 13, color: colors.sub, lineHeight: 1.5, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
      <span>{text}</span>
      {retry && <button type="button" className="ag-island-btn" onClick={(e) => { e.stopPropagation(); onRetry() }} style={{ ...linkBtn, background: colors.ctl }}>Tentar outra vez</button>}
    </div>
  )
  const heading = (text: string): JSX.Element => <div className="ag-pl-h" style={{ color: colors.sub }}>{text}</div>

  let body: JSX.Element
  if (!lib) body = note('A carregar as tuas playlists…')
  else if (lib.state === 'reconnect') body = note('Para veres as tuas playlists, carrega em "Ligar outra vez" em Definições › Música e Discord e aceita a permissão nova no Spotify.')
  else if (lib.state === 'offline') body = note(spotifyProblem(lib, 'library'), true)
  else if (lib.state === 'windows') body = note('Liga a tua conta Spotify em Definições › Música e Discord para escolheres playlists aqui.')
  else if (view) {
    const viewActive = media?.contextUri === view.uri
    body = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 4px 8px' }}>
          <button type="button" className="ag-island-btn" onClick={(e) => { e.stopPropagation(); setView(null); setMsg(null) }} style={{ ...linkBtn, color: colors.sub }}>
            ‹ {query ? 'Pesquisa' : 'Playlists'}
          </button>
          <Cover src={view.cover} size={28} radius={6} />
          <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 700, ...ellipsis }}>{view.name}</span>
          <button type="button" className="ag-island-btn" onClick={play(`all:${view.id}`, view.uri, null)}
            style={{ ...linkBtn, background: colors.play, color: colors.onPlay, padding: '5px 12px', borderRadius: rad(999), display: 'flex', alignItems: 'center', gap: 6 }}>
            {busy === `all:${view.id}` && <span className="ag-pl-spin" />}Tocar tudo
          </button>
        </div>
        <div className="ag-pl-list" role="list" aria-label={`Músicas de ${view.name}`} style={{ maxHeight: maxHeight - 50 }}>
          {tracks === null && note('A carregar as músicas…')}
          {tracks?.state === 'error' && note(spotifyProblem(tracks, 'tracks'))}
          {tracks?.state === 'ok' && tracks.tracks.length === 0 && note('Esta playlist ainda não tem músicas.')}
          {tracks?.state === 'ok' && tracks.tracks.map((s, i) => {
            const on = viewActive && !!media?.itemUri && media.itemUri === s.uri
            const key = `pt:${view.id}:${i}`
            return (
              <div role="listitem" key={key}>
                <button type="button" className="ag-pl-row" onClick={play(key, view.uri, s.uri)} aria-label={`Tocar ${s.name}${s.artist ? `, de ${s.artist}` : ''}`}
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
    const res = query.length >= 2 && found?.q === query ? found.r : null
    const searching = query.length >= 2 && !res
    body = (
      <>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, height: 32, padding: '0 10px', margin: '0 2px 6px', borderRadius: rad(999), background: 'rgba(0,0,0,0.18)', color: colors.sub }}>
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input aria-label="Procurar músicas e playlists" placeholder="Procurar músicas e playlists no Spotify" value={q} onChange={(e) => setQ(e.target.value)} onClick={(e) => e.stopPropagation()}
            style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 12, color: colors.text }} />
          {searching && <span className="ag-pl-spin" aria-label="A procurar" />}
          {q && (
            <button type="button" className="ag-island-btn" aria-label="Limpar a pesquisa" onClick={(e) => { e.stopPropagation(); setQ('') }}
              style={{ width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', color: colors.sub, fontSize: 14 }}>×</button>
          )}
        </div>
        {!query ? (
          <div className="ag-pl-list" role="list" aria-label="As tuas playlists" style={{ maxHeight: maxHeight - 40 }}>
            {playlists.length === 0 && note('Ainda não tens playlists no Spotify. Procura uma música ou uma playlist em cima.')}
            {playlists.map((p) => row(p))}
          </div>
        ) : (
          <div className="ag-pl-list" data-testid="music-search" style={{ maxHeight: maxHeight - 40 }}>
            {mine.length > 0 && (
              <>
                {heading('As tuas playlists')}
                <div role="list" aria-label="As tuas playlists">{mine.map((p) => row(p, 'mine'))}</div>
              </>
            )}
            {query.length < 2 && mine.length === 0 && note('Escreve mais uma letra para procurar no Spotify.')}
            {searching && note('A procurar no Spotify…')}
            {res?.state === 'offline' && note(spotifyProblem(res, 'search'))}
            {res?.state === 'reconnect' && note('Liga outra vez o Spotify em Definições › Música e Discord para procurar.')}
            {res?.state === 'ok' && (
              <>
                {res.tracks.length > 0 && (
                  <>
                    {heading('Músicas')}
                    <div role="list" aria-label="Músicas encontradas">
                      {res.tracks.map((s) => (
                        <TrackRow key={s.uri} s={s} on={!!media?.itemUri && media.itemUri === s.uri} busy={busy === `t:${s.uri}`} colors={colors} onPlay={play(`t:${s.uri}`, s.album ?? null, s.uri)} />
                      ))}
                    </div>
                  </>
                )}
                {res.playlists.length > 0 && (
                  <>
                    {heading('Playlists no Spotify')}
                    <div role="list" aria-label="Playlists encontradas">{res.playlists.map((p) => row(p, 'sp'))}</div>
                  </>
                )}
                {res.tracks.length === 0 && res.playlists.length === 0 && mine.length === 0 && note(`Nada encontrado para "${query}".`)}
              </>
            )}
          </div>
        )}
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
