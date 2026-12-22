import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameDetailsView, GameMovie, RequirementLine } from '../../../shared/api'
import { pane, rad } from '../glass'
import { RichText } from '../richText'
import { useTheme } from '../theme'
import { Empty, Panel } from './ui'
import { IconPlay } from './Icons'
import { usePop } from './motion'

const NO_STORE = 'A Steam não tem página para este jogo, por isso não há descrição, galeria nem requisitos.'

function StoreLink({ d }: { d: GameDetailsView }): JSX.Element {
  const t = useTheme()
  return (
    <a href={d.storeUrl} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 500, color: t.accentText, textDecoration: 'none' }}>
      Ver na loja da Steam
    </a>
  )
}

/** Separador "Acerca de": factos do jogo e a descrição da loja. */
export function AboutTab({ details }: { details: GameDetailsView | null }): JSX.Element {
  const t = useTheme()
  if (!details) return <Panel><Empty>{NO_STORE}</Empty></Panel>
  const facts: [string, string][] = []
  if (details.developers.length) facts.push(['Criado por', details.developers.join(', ')])
  if (details.publishers.length) facts.push(['Editora', details.publishers.join(', ')])
  if (details.releaseDate) facts.push([details.comingSoon ? 'Lançamento previsto' : 'Lançamento', details.releaseDate])
  if (details.genres.length) facts.push(['Géneros', details.genres.join(', ')])
  if (details.metacritic) facts.push(['Metacritic', String(details.metacritic.score)])
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 24, alignItems: 'start' }}>
      <Panel style={{ padding: 20, ...pane(t) }}>
        <div className="ag-rich" style={{ fontSize: 14, lineHeight: 1.65, color: t.text, overflowWrap: 'anywhere' }}>
          {details.aboutHtml ? <RichText html={details.aboutHtml} /> : <p style={{ margin: 0, color: t.sub }}>{details.shortDescription ?? 'Sem descrição.'}</p>}
        </div>
      </Panel>
      <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
        {details.shortDescription && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: t.sub }}>{details.shortDescription}</p>}
        <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt style={{ fontSize: 12, color: t.sub }}>{k}</dt>
              <dd style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>{v}</dd>
            </div>
          ))}
        </dl>
        <StoreLink d={details} />
      </Panel>
    </div>
  )
}

type Item = { kind: 'movie'; movie: GameMovie } | { kind: 'shot'; thumb: string; full: string }

export function galleryItems(d: GameDetailsView): Item[] {
  return [...d.movies.map((movie) => ({ kind: 'movie' as const, movie })), ...d.screenshots.map((s) => ({ kind: 'shot' as const, ...s }))]
}

/** Separador "Galeria": vídeos primeiro, depois imagens; abre em grande. */
export function GalleryTab({ details }: { details: GameDetailsView | null }): JSX.Element {
  const t = useTheme()
  const [open, setOpen] = useState<number | null>(null)
  if (!details) return <Panel><Empty>{NO_STORE}</Empty></Panel>
  const items = galleryItems(details)
  if (items.length === 0) return <Panel><Empty>A loja não tem imagens nem vídeos deste jogo.</Empty></Panel>
  return (
    <>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {items.map((it, i) => {
          const thumb = it.kind === 'movie' ? it.movie.thumb : it.thumb
          const label = it.kind === 'movie' ? `Ver vídeo: ${it.movie.name}` : `Ver imagem ${i + 1 - details.movies.length} de ${details.screenshots.length}`
          return (
            <button
              key={i} type="button" aria-label={label} onClick={() => setOpen(i)} className="ag-lift"
              style={{ position: 'relative', aspectRatio: '16 / 9', padding: 0, border: `1px solid ${t.edge}`, borderRadius: rad(12), overflow: 'hidden', cursor: 'pointer', background: `center / cover url("${thumb}") ${t.fill}` }}
            >
              {it.kind === 'movie' && (
                <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.25)', color: '#FFFFFF' }}>
                  <span style={{ width: 46, height: 46, borderRadius: rad(999), background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <IconPlay />
                  </span>
                </span>
              )}
            </button>
          )
        })}
      </div>
      {open !== null && <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} storeUrl={details.storeUrl} />}
    </>
  )
}

function Lightbox({
  items, index, onIndex, onClose, storeUrl
}: { items: Item[]; index: number; onIndex: (i: number) => void; onClose: () => void; storeUrl: string }): JSX.Element {
  const go = useCallback((d: number) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, onClose])
  const it = items[index]
  const pop = usePop()
  const nav = { width: 44, height: 44, borderRadius: rad(999), border: 0, background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', font: 'inherit', fontSize: 24, cursor: 'pointer' } as const
  return (
    <div
      role="dialog" aria-modal="true" aria-label="Galeria" className="ag-scrim"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 80, background: 'rgba(5,6,10,0.88)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, boxSizing: 'border-box' }}
    >
      {items.length > 1 && <button type="button" aria-label="Anterior" onClick={() => go(-1)} style={nav}>‹</button>}
      <div ref={pop} style={{ flex: '0 1 1280px', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center', minWidth: 0 }}>
        {it.kind === 'movie'
          ? <VideoPlayer key={it.movie.id} movie={it.movie} storeUrl={storeUrl} />
          : <img src={it.full} alt="" style={{ maxWidth: '100%', maxHeight: 'calc(100vh - 120px)', borderRadius: rad(12), display: 'block' }} />}
        <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13 }}>
          {index + 1} / {items.length}{it.kind === 'movie' ? ` · ${it.movie.name}` : ''}
        </span>
      </div>
      {items.length > 1 && <button type="button" aria-label="Seguinte" onClick={() => go(1)} style={nav}>›</button>}
      <button type="button" aria-label="Fechar galeria" onClick={onClose} style={{ ...nav, position: 'absolute', top: 48, right: 24 }}>×</button>
    </div>
  )
}

/**
 * Trailers da Steam: ficheiro direto quando existe; senão a lista HLS (os trailers novos só vêm assim),
 * tocada com hls.js, carregado só quando é preciso.
 */
export function VideoPlayer({ movie, storeUrl }: { movie: GameMovie; storeUrl: string }): JSX.Element {
  const t = useTheme()
  const ref = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (movie.file) {
      v.src = movie.file
      return
    }
    const hlsUrl = movie.hls
    if (!hlsUrl) return
    if (v.canPlayType('application/vnd.apple.mpegurl')) {
      v.src = hlsUrl
      return
    }
    let dead = false
    let player: { destroy(): void } | null = null
    void import('hls.js/light')
      .then(({ default: Hls }) => {
        if (dead) return
        if (!Hls.isSupported()) return setFailed(true)
        const h = new Hls({ enableWorker: false })
        player = h
        h.on(Hls.Events.ERROR, (_e, data) => { if (data.fatal) setFailed(true) })
        h.loadSource(hlsUrl)
        h.attachMedia(v)
      })
      .catch(() => setFailed(true))
    return () => {
      dead = true
      player?.destroy()
    }
  }, [movie])
  if (failed) {
    return (
      <div style={{ padding: 24, color: '#FFFFFF', textAlign: 'center' }}>
        Não deu para tocar este vídeo aqui.{' '}
        <a href={storeUrl} target="_blank" rel="noreferrer" style={{ color: t.accentBright }}>Ver na Steam</a>
      </div>
    )
  }
  return (
    <video
      ref={ref} controls autoPlay playsInline poster={movie.thumb} aria-label={movie.name} onError={() => { if (movie.file) setFailed(true) }}
      style={{ width: '100%', maxHeight: 'calc(100vh - 120px)', borderRadius: rad(12), background: '#000', display: 'block' }}
    />
  )
}

function ReqList({ title, lines }: { title: string; lines: RequirementLine[] }): JSX.Element {
  const t = useTheme()
  return (
    <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12, ...pane(t) }}>
      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{title}</h3>
      {lines.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: t.sub }}>A loja não indica.</p>
      ) : (
        <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {lines.map((l, i) => (
            <div key={i}>
              {l.label && <dt style={{ fontSize: 12, color: t.sub }}>{l.label}</dt>}
              <dd style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>{l.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </Panel>
  )
}

/** Separador "Requisitos": mínimos e recomendados lado a lado. */
export function RequirementsTab({ details }: { details: GameDetailsView | null }): JSX.Element {
  if (!details) return <Panel><Empty>{NO_STORE}</Empty></Panel>
  const { minimum, recommended } = details.requirements
  if (minimum.length === 0 && recommended.length === 0) return <Panel><Empty>A loja não indica os requisitos deste jogo.</Empty></Panel>
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'start' }}>
      <ReqList title="Mínimos" lines={minimum} />
      <ReqList title="Recomendados" lines={recommended} />
    </div>
  )
}
