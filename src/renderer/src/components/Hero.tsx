import { rad } from '../glass'
import { useEffect, useRef, useState } from 'react'
import type { ElsewhereView, GameCard, NewsItem } from '../../../shared/api'
import { installedHere, withElsewhere } from '../elsewhere'
import { fmtDay, fmtHours } from '../format'
import { actionLabel, mainPlatform } from '../launch'
import { useAmbientArt } from '../ambient'
import { PLATFORM_NAMES, solidFor, useTheme } from '../theme'
import { useFade } from './motion'
import { useSkin } from '../appStyle'
import { NoteLine } from './GameNote'
import { PlayButton } from './PlayButton'

const steamArt = (appId: number, file: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`

export type HeroSlide =
  /** from: o aparelho onde se abriu, se foi noutro */
  | { kind: 'game'; game: GameCard; from: string | null }
  | { kind: 'news'; news: NewsItem }

/** Últimos jogos jogados (o que se abriu noutro aparelho nunca falta), com a notícia mais recente intercalada depois do primeiro. */
export function heroSlides(recent: GameCard[], news: NewsItem[], elsewhere: ElsewhereView | null = null): HeroSlide[] {
  const games: HeroSlide[] = withElsewhere(recent, elsewhere, 3).map((game) => ({ kind: 'game', game, from: elsewhere?.game.id === game.id ? elsewhere.device : null }))
  const extra: HeroSlide[] = news.slice(0, 2).map((n) => ({ kind: 'news', news: n }))
  const out: HeroSlide[] = []
  games.forEach((g, i) => { out.push(g); if (extra[i]) out.push(extra[i]) })
  return out.concat(extra.slice(games.length))
}

const ROTATE_MS = 8000

const ART_FADE_MS = 700
const ART_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%' } as const

/** A arte do destaque: a nova aparece por cima da anterior, sem passar pela cor lisa. */
function HeroArt({ art, onFail }: { art: string | null; onFail: () => void }): JSX.Element {
  const { shown, under } = useFade(art, ART_FADE_MS, onFail)
  return (
    <>
      {under && <img key={under} src={under} alt="" data-testid="hero-art-old" className="ag-hero-art" style={ART_STYLE} />}
      {art && <img key={art} src={art} alt="" data-testid="hero-art" className="ag-hero-art" onError={onFail} style={{ ...ART_STYLE, opacity: shown ? 1 : 0 }} />}
    </>
  )
}

/** O título em letras recortadas de revistas (tema Fanzine). */
function Ransom({ text }: { text: string }): JSX.Element {
  let at = 0
  return (
    <>
      {text.slice(0, 44).split(' ').map((word, w) => {
        const from = at
        at += [...word].length + 1
        // a palavra não se parte ao meio, a não ser que seja maior do que a linha
        return (
          <span key={w} aria-hidden="true" data-long={word.length > LONG_WORD ? '' : undefined}>
            {[...word].map((c, i) => { const n = from + i + 1; return <i key={i} className={`${n % 3 === 0 ? 'r3 ' : ''}${n % 4 === 2 ? 'r4 ' : ''}${n % 5 === 0 ? 'r5' : ''}`.trim() || undefined}>{c}</i> })}
          </span>
        )
      })}
    </>
  )
}
const LONG_WORD = 11
/** letra mais pequena para títulos compridos ou com uma palavra que não cabia inteira */
const ransomSize = (title: string): number => (title.length > 18 || title.split(' ').some((w) => w.length > 7) ? 24 : 34)

/** Banner grande do Início: roda sozinho, para com o rato ou o foco por cima, e muda pelas setas ou pelos traços. */
export function Hero({ slides, onPlay, onOpenGame, onOpenNews }: {
  slides: HeroSlide[]
  onPlay: (g: GameCard) => void
  onOpenGame: (id: number) => void
  onOpenNews: (n: NewsItem) => void
}): JSX.Element | null {
  const t = useTheme()
  const skin = useSkin()
  const [idx, setIdx] = useState(0)
  const [hold, setHold] = useState(false)
  const [failed, setFailed] = useState<Record<string, boolean>>({})
  /** o primeiro destaque já nasce no sítio; os seguintes entram a deslizar */
  const first = useRef<string | null>(null)
  const fail = (k: string): void => setFailed((f) => (f[k] ? f : { ...f, [k]: true }))
  const reduce = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  const n = slides.length
  useEffect(() => { if (idx >= n) setIdx(0) }, [n, idx])
  useEffect(() => {
    if (hold || n < 2 || reduce.current) return
    const h = setInterval(() => setIdx((i) => (i + 1) % n), ROTATE_MS)
    return () => clearInterval(h)
  }, [hold, n])
  const cur = n > 0 ? slides[Math.min(idx, n - 1)] : null
  const curApp = cur ? (cur.kind === 'game' ? cur.game.steamAppId : cur.news.steamAppId) : null
  // o ambiente da app segue o destaque à vista (header.jpg: mais pequena, as mesmas cores)
  useAmbientArt(curApp !== null ? steamArt(curApp, 'header.jpg') : cur?.kind === 'game' ? cur.game.coverUrl : null)
  if (n === 0) return null
  const s = slides[Math.min(idx, n - 1)]
  const appId = s.kind === 'game' ? s.game.steamAppId : s.news.steamAppId
  const gameId = s.kind === 'game' ? s.game.id : s.news.gameId
  const key = s.kind === 'game' ? `g${s.game.id}` : `n${s.news.id}`
  const heroFailed = failed[key]
  const art = appId !== null && !heroFailed ? steamArt(appId, 'library_hero.jpg')
    : appId !== null ? steamArt(appId, 'header.jpg')
      : s.kind === 'game' ? s.game.coverUrl : null
  const go = (i: number): void => setIdx((i + n) % n)
  if (first.current === null) first.current = key
  if (first.current !== key) first.current = ''

  let tag: string, title: string, line: string, pct: number | null = null
  if (s.kind === 'game') {
    const g = s.game
    const p = mainPlatform(g)
    tag = `${s.from ? `ÚLTIMO JOGO EM ${s.from.toUpperCase()}` : 'ÚLTIMO JOGADO'}${p ? ` · ${PLATFORM_NAMES[p].toUpperCase()}` : ''}`
    title = g.name
    const parts = s.from ? [installedHere(g), fmtHours(g.hoursPlayed)] : [fmtHours(g.hoursPlayed)]
    if (g.achievementsTotal > 0) parts.push(`${g.achievementsUnlocked} de ${g.achievementsTotal} conquistas`)
    if (g.lastPlayedAt) parts.push(`jogado ${fmtDay(g.lastPlayedAt).toLowerCase()}`)
    line = parts.join(' · ')
    pct = g.achievementsTotal > 0 ? Math.round((g.achievementsUnlocked / g.achievementsTotal) * 100) : null
  } else {
    tag = `NOVIDADE · ${s.news.gameName.toUpperCase()}`
    title = s.news.title
    line = s.news.excerpt
  }

  const btn = { height: 40, padding: '0 20px', border: 0, borderRadius: rad(999), font: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer' } as const
  return (
    <section
      className="ag-hero" aria-roledescription="carrossel" aria-label="Destaques" data-game-art={s.kind === 'game' ? s.game.id : undefined}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      style={{ position: 'relative', height: 340, borderRadius: rad(20), overflow: 'hidden', border: `1px solid ${t.edge}`, boxShadow: '0 18px 40px rgba(0,0,0,0.30)', background: solidFor(gameId), color: '#FFFFFF' }}
    >
      <HeroArt art={art} onFail={() => fail(key)} />
      <div aria-hidden="true" className="ag-hero-veil" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(12,13,18,0.92) 0%, rgba(12,13,18,0.74) 36%, rgba(12,13,18,0.12) 70%, rgba(12,13,18,0) 100%), linear-gradient(0deg, rgba(12,13,18,0.55) 0%, rgba(12,13,18,0) 45%)' }} />

      {n > 1 && (
        <>
          <div style={{ position: 'absolute', left: 28, top: 22, display: 'flex', gap: 6 }}>
            {slides.map((_, i) => (
              <button key={i} type="button" aria-label={`Destaque ${i + 1} de ${n}`} aria-current={i === idx ? 'true' : undefined} onClick={() => go(i)}
                style={{ width: i === idx ? 28 : 14, height: 4, padding: 0, border: 0, borderRadius: rad(4), background: i === idx ? '#FFFFFF' : 'rgba(255,255,255,0.38)', cursor: 'pointer', transition: 'width .25s ease' }} />
            ))}
          </div>
          <div style={{ position: 'absolute', right: 18, top: 16, display: 'flex', gap: 6 }}>
            {[['Destaque anterior', -1, '‹'], ['Destaque seguinte', 1, '›']].map(([label, d, ch]) => (
              <button key={label as string} type="button" aria-label={label as string} onClick={() => go(idx + (d as number))}
                style={{ width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(0,0,0,0.42)', color: '#FFFFFF', fontSize: 20, lineHeight: '28px', cursor: 'pointer' }}>{ch as string}</button>
            ))}
          </div>
        </>
      )}

      <div className="ag-hero-box" style={{ position: 'absolute', left: 28, bottom: 26, width: 'min(500px, 56%)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div key={key} className={first.current === key ? undefined : 'ag-hero-text'} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', color: s.kind === 'game' ? t.accentBright : '#8FE3B4' }}>{tag}</span>
        <h2 className={skin === 'fanzine' ? 'ag-ransom' : undefined} aria-label={skin === 'fanzine' ? title : undefined} style={{ margin: 0, fontSize: skin === 'fanzine' ? ransomSize(title) : 34, lineHeight: 1.08, fontWeight: 800, letterSpacing: '-0.02em', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{skin === 'fanzine' ? <Ransom text={title} /> : title}</h2>
        {line && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.45, color: '#D3D7E0', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{line}</p>}
        {pct !== null && (
          <div role="progressbar" aria-label="Conquistas" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} style={{ width: 300, maxWidth: '100%', height: 5, borderRadius: rad(6), background: 'rgba(255,255,255,0.18)' }}>
            <div className="ag-grow" style={{ width: `${pct}%`, height: 5, borderRadius: rad(6), background: t.accentBright }} />
          </div>
        )}
        {s.kind === 'game' && <NoteLine gameId={s.game.id} color={t.accentBright} />}
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          {s.kind === 'game' ? (
            <>
              <PlayButton label={actionLabel(s.game)} onClick={() => onPlay(s.game)} />
              <button type="button" onClick={() => onOpenGame(s.game.id)} style={{ ...btn, fontWeight: 600, padding: '0 16px', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)' }}>Detalhes</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => onOpenNews(s.news)} style={{ ...btn, background: t.accentBtn, color: t.onAccent }}>Ler notícia</button>
              <button type="button" onClick={() => onOpenGame(s.news.gameId)} style={{ ...btn, fontWeight: 600, padding: '0 16px', background: 'rgba(255,255,255,0.14)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.2)' }}>Abrir jogo</button>
            </>
          )}
        </div>
      </div>

      {s.kind === 'game' && appId !== null && (
        <img src={steamArt(appId, 'library_600x900.jpg')} alt="" className="ag-hero-cover ag-art" onError={(e) => { e.currentTarget.style.display = 'none' }}
          style={{ position: 'absolute', right: 30, bottom: 26, width: 150, height: 225, objectFit: 'cover', borderRadius: rad(12), border: '1px solid rgba(255,255,255,0.22)', boxShadow: '0 16px 32px rgba(0,0,0,0.5)' }} />
      )}
    </section>
  )
}

/** Cartão de notícia da secção "Novidades da Steam". */
export function NewsCard({ news, onOpen }: { news: NewsItem; onOpen: (n: NewsItem) => void }): JSX.Element {
  const t = useTheme()
  return (
    <button type="button" className="ag-lift ag-tile" onClick={() => onOpen(news)} aria-label={`${news.gameName}: ${news.title}`}
      style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 10, borderRadius: rad(16), border: `1px solid ${t.edge}`, background: t.glass, boxShadow: t.hi, color: t.text, font: 'inherit', textAlign: 'left', cursor: 'pointer', minWidth: 0 }}>
      <img src={steamArt(news.steamAppId, 'header.jpg')} alt="" className="ag-art" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} style={{ width: 104, height: 48, objectFit: 'cover', borderRadius: rad(12), flex: '0 0 auto', background: solidFor(news.gameId) }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: t.accentText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{news.gameName}</span>
        <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{news.title}</span>
        <span style={{ fontSize: 11, color: t.sub }}>{fmtDay(news.date)}</span>
      </span>
    </button>
  )
}
