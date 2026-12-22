import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { ExploreGenre, ExploreItem, ExplorePage, ExplorePreset, ExploreQuery, ExploreSort, ExploreStore } from '../../../shared/api'
import { IconHeart } from './Icons'
import { usePlatformNode } from './PlatformLabel'
import { Slider, usePop } from './motion'
import { Empty, SectionTitle } from './ui'
import { api } from '../data'
import { fmtNum, fmtPrice } from '../format'
import { glass, rad } from '../glass'
import { useTheme } from '../theme'
import type { StoreGameOpen } from '../screens/StoreGame'

/**
 * Loja › Catálogo: o catálogo das lojas com as predefinições da Allkeyshop, às páginas de 24.
 * Ao chegar ao fim carrega a página seguinte sozinho; o botão "Ver mais" faz o mesmo.
 */

type Filters = Omit<ExploreQuery, 'page'>

/** Texto quando não aparece nada: com pesquisa, diz o que se procurou e se há filtros a cortar. */
export function emptyText(f: Filters): string {
  const term = (f.term ?? '').trim()
  if (!term) return 'Nenhum jogo com estes filtros. Tira um dos filtros acima.'
  const filtered = f.preset !== 'pop' || f.genre !== null || f.notOwned || f.withAch
  return filtered
    ? `Nenhum jogo com «${term}» com estes filtros. Tira um filtro ou volta a Populares, que tem todos.`
    : `Nenhum jogo com «${term}» na Steam, Epic ou GOG. Confirma o nome.`
}

export const PRESET_NAMES: Record<ExplorePreset, string> = {
  promo: 'Promoções',
  pop: 'Populares',
  new: 'Novidades',
  soon: 'Em breve',
  deckv: 'Steam Deck verificado',
  deckp: 'Steam Deck jogável',
  u5: 'Até 5 €',
  u10: 'Até 10 €',
  free: 'Grátis',
  pre: 'Pré-compras',
  low: 'Mínimo histórico'
}
const CHIPS: ExplorePreset[] = ['promo', 'pop', 'new', 'soon', 'deckv', 'deckp', 'u5', 'u10', 'free']
export const GENRE_NAMES: Record<ExploreGenre, string> = {
  acao: 'Ação',
  aventura: 'Aventura',
  rpg: 'RPG',
  estrategia: 'Estratégia',
  indie: 'Indie',
  corrida: 'Corrida',
  desporto: 'Desporto',
  simulacao: 'Simulação'
}
const STORES: { value: ExploreStore; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'steam', label: 'Steam' },
  { value: 'epic', label: 'Epic' },
  { value: 'gog', label: 'GOG' }
]
const SORTS: { value: ExploreSort; label: string }[] = [
  { value: 'pop', label: 'Popularidade' },
  { value: 'cut', label: 'Maior desconto' },
  { value: 'price', label: 'Preço mais baixo' },
  { value: 'date', label: 'Mais recentes' }
]
const STORE_NAMES = { steam: 'Steam', epic: 'Epic', gog: 'GOG' } as const
export const DEFAULT_FILTERS: Filters = { preset: 'promo', store: 'all', sort: 'pop', genre: null, notOwned: false, withAch: false }

const SV = { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
function PresetIcon({ p }: { p: ExplorePreset }): JSX.Element | null {
  switch (p) {
    case 'promo':
      return <svg {...SV}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="8" cy="8" r="1.4" /></svg>
    case 'pop':
      return <svg {...SV}><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" /></svg>
    case 'new':
      return <svg {...SV}><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18" /></svg>
    case 'soon':
      return <svg {...SV}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
    case 'deckv':
      return <svg {...SV} stroke="#4FC98A"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>
    case 'deckp':
      return <svg {...SV} stroke="#E8B04B"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>
    case 'u5':
    case 'u10':
      return <svg {...SV}><path d="M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9" /></svg>
    case 'free':
      return <svg {...SV}><rect x="3" y="8" width="18" height="13" rx="1.5" /><path d="M12 8v13M3 12.5h18M12 8c-1-3-4.5-4.5-5.5-2.5S9 8 12 8zm0 0c1-3 4.5-4.5 5.5-2.5S15 8 12 8z" /></svg>
    default:
      return null
  }
}

const open = (key: string): void => {
  void api().openDiscoverLink({ to: 'explorar', key }).catch(() => undefined)
}

/** Preço a mostrar e de onde vem. */
export function priceLine(it: ExploreItem): { price: string; shop: string | null; keys: boolean; official: string | null } {
  if (it.free) return { price: 'Grátis', shop: STORE_NAMES[it.stores[0]], keys: false, official: null }
  const b = it.best
  if (!b) return { price: '—', shop: null, keys: false, official: null }
  const other = it.official && b.shop !== it.official.shop
  return {
    price: fmtPrice(b.price, b.currency),
    shop: b.shop,
    keys: b.kind === 'keys',
    official: other && it.official ? `${it.official.shop} ${fmtPrice(it.official.price, it.official.currency)}` : null
  }
}

function Card({ it, onOpenGame }: { it: ExploreItem; onOpenGame?: (g: StoreGameOpen) => void }): JSX.Element {
  const t = useTheme()
  const [imgFailed, setImgFailed] = useState(false)
  const line = priceLine(it)
  const cut = it.best?.cut || it.official?.cut || 0
  const tag = it.preorder ? ['PRÉ-COMPRA', '#B9A6F7'] : it.soon ? ['EM BREVE', '#8CC8FF'] : it.isNew ? ['NOVO', '#7EE0A8'] : null
  const toggle = (): void => {
    if (it.appId === null) return
    const call = it.wishlistId !== null ? api().removeFromWishlist(it.wishlistId) : api().addToWishlist({ appId: it.appId, title: it.name, imageUrl: it.imageUrl })
    void call.catch(() => undefined)
  }
  // os jogos com página na Steam abrem a página da Loja dentro da app; os outros abrem a loja deles
  const inApp = it.appId !== null && onOpenGame !== undefined
  const badge = { display: 'inline-flex', alignItems: 'center', gap: 4, height: 20, padding: '0 7px', borderRadius: rad(999), background: 'rgba(8,10,16,0.72)', color: '#FFFFFF', fontSize: 10, fontWeight: 700 }
  return (
    <div data-testid="explore-card" className="ag-lift" style={{ position: 'relative', borderRadius: rad(20), overflow: 'hidden', display: 'flex', flexDirection: 'column', ...glass(t) }}>
      <button
        type="button"
        onClick={() => (inApp && onOpenGame ? onOpenGame({ appId: it.appId as number, title: it.name, imageUrl: it.imageUrl }) : open(it.key))}
        aria-label={inApp ? `Ver ${it.name}` : `Ver ${it.name} na ${STORE_NAMES[it.stores[0]]}`}
        style={{ display: 'block', padding: 0, border: 0, background: t.fill, cursor: 'pointer', aspectRatio: '460 / 215', width: '100%', overflow: 'hidden' }}
      >
        {it.imageUrl && !imgFailed && (
          <img src={it.imageUrl} alt="" loading="lazy" onError={() => setImgFailed(true)} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', opacity: it.owned ? 0.55 : 1 }} />
        )}
      </button>
      <div style={{ position: 'absolute', top: 8, left: 8, right: 44, display: 'flex', flexWrap: 'wrap', gap: 4, pointerEvents: 'none' }}>
        {it.deck === 'verificado' && <span style={badge} title="Steam Deck: verificado"><svg {...SV} width={12} height={12} stroke="#4FC98A"><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></svg>Deck</span>}
        {it.deck === 'jogavel' && <span style={badge} title="Steam Deck: jogável"><svg {...SV} width={12} height={12} stroke="#E8B04B"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" /></svg>Deck</span>}
        {tag && <span style={{ ...badge, background: tag[1], color: '#14110A', fontWeight: 800, letterSpacing: '.04em' }}>{tag[0]}</span>}
      </div>
      {it.owned ? (
        <span style={{ ...badge, position: 'absolute', top: 8, right: 8, color: '#D6DAE3' }}>Já tens</span>
      ) : it.appId !== null ? (
        <button
          type="button" onClick={toggle} aria-pressed={it.wishlistId !== null}
          aria-label={it.wishlistId !== null ? `Tirar ${it.name} da lista de desejos` : `Juntar ${it.name} à lista de desejos`}
          style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: rad(999), border: 0, background: 'rgba(8,10,16,0.55)', color: it.wishlistId !== null ? '#FF7A93' : '#FFFFFF', cursor: 'pointer' }}
        >
          <IconHeart filled={it.wishlistId !== null} />
        </button>
      ) : null}
      <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
        <span title={it.name} style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.name}</span>
        <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {[it.soon || it.isNew ? it.released : null, it.stores.map((s) => STORE_NAMES[s]).join(', ')].filter(Boolean).join(' · ')}
        </span>
        <div style={{ flex: 1, minHeight: 2 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {cut > 0 && <span style={{ padding: '2px 6px', borderRadius: rad(6), background: t.green, color: '#0B1A10', fontSize: 11, fontWeight: 800 }}>-{cut}%</span>}
          {it.official && it.official.cut > 0 && <s style={{ fontSize: 12, color: t.sub }}>{fmtPrice(it.official.regular, it.official.currency)}</s>}
          <span style={{ marginLeft: 'auto', fontSize: 16, fontWeight: 800, color: it.free ? t.green : t.text }}>{line.price}</span>
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: t.sub, minWidth: 0, minHeight: 16 }}>
          {line.shop ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0, color: line.keys ? t.accentText : undefined }}>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>na {line.shop}</span>
              {line.keys && <span title="Loja de keys (revenda)" style={{ flex: '0 0 auto', fontSize: 10, fontWeight: 800, letterSpacing: '.06em', padding: '1px 5px', borderRadius: rad(4), border: '1px solid currentColor', opacity: 0.85 }}>KEY</span>}
            </span>
          ) : (
            <span>{it.soon ? 'Preço ainda por anunciar' : 'Sem preço'}</span>
          )}
          {line.official && <span style={{ marginLeft: 'auto', whiteSpace: 'nowrap' }}>{line.official}</span>}
        </span>
        {it.atHistoryLow && <span style={{ fontSize: 12, color: t.green, fontWeight: 700 }}>▼ Mínimo histórico</span>}
      </div>
    </div>
  )
}

function Seg<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string; node?: ReactNode }[]; value: T; onChange: (v: T) => void }): JSX.Element {
  const t = useTheme()
  return (
    <div role="group" aria-label={label} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 3, padding: 3, borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill }}>
      <Slider style={{ borderRadius: rad(999), background: t.accentSoft }} />
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value} type="button" aria-pressed={on} onClick={() => onChange(o.value)}
            {...(o.node ? { 'aria-label': o.label, title: o.label } : {})}
            style={{ position: 'relative', height: 26, padding: '0 11px', borderRadius: rad(999), border: 0, background: 'transparent', color: on ? t.accentText : t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
          >
            {o.node ?? o.label}
          </button>
        )
      })}
    </div>
  )
}

function MoreMenu({ f, set, onClose }: { f: Filters; set: (x: Partial<Filters>) => void; onClose: () => void }): JSX.Element {
  const pop = usePop()
  const t = useTheme()
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose() }
    const click = (e: MouseEvent): void => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('[data-more-toggle]')) onClose() }
    window.addEventListener('keydown', key)
    window.addEventListener('mousedown', click)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('mousedown', click) }
  }, [onClose])
  const item = (on: boolean, label: string, onClick: () => void): JSX.Element => (
    <button
      type="button" role="menuitemcheckbox" aria-checked={on} onClick={onClick}
      style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', height: 32, padding: '0 10px', borderRadius: rad(8), border: 0, background: on ? t.accentSoft : 'transparent', color: on ? t.accentText : t.text, font: 'inherit', fontSize: 13, textAlign: 'left', cursor: 'pointer' }}
    >
      <span style={{ flex: 1 }}>{label}</span>
      {on && <span aria-hidden="true">✓</span>}
    </button>
  )
  const cap = { fontSize: 10, fontWeight: 700, letterSpacing: '.08em', color: t.sub, padding: '0 4px' }
  return (
    <div ref={(el) => { ref.current = el; pop(el) }} role="menu" aria-label="Mais filtros" style={{ position: 'absolute', left: 0, top: 40, zIndex: 20, width: 340, maxWidth: '90vw', borderRadius: rad(16), padding: 12, display: 'flex', flexDirection: 'column', gap: 8, ...glass(t, true) }}>
      <span style={cap}>LISTAS</span>
      {item(f.preset === 'pre', 'Pré-compras', () => set({ preset: f.preset === 'pre' ? 'promo' : 'pre' }))}
      {item(f.preset === 'low', 'Mínimo histórico', () => set({ preset: f.preset === 'low' ? 'promo' : 'low' }))}
      {item(f.notOwned, 'Só o que não tens', () => set({ notOwned: !f.notOwned }))}
      {item(f.withAch, 'Com conquistas', () => set({ withAch: !f.withAch }))}
      <span style={cap}>GÉNERO</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(Object.keys(GENRE_NAMES) as ExploreGenre[]).map((g) => {
          const on = f.genre === g
          return (
            <button
              key={g} type="button" aria-pressed={on} onClick={() => set({ genre: on ? null : g })}
              style={{ height: 28, padding: '0 11px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: on ? t.accentSoft : 'transparent', color: on ? t.accentText : t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
            >
              {GENRE_NAMES[g]}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const PROBLEM_NAMES = { steam: 'A Steam', epic: 'A Epic', gog: 'A GOG' } as const

/**
 * term: o que está na barra de pesquisa da Descobrir. Ao começar a procurar passa para Populares (tem todos os jogos);
 * ao limpar volta à predefinição que estava.
 */
export function Explore({ term = '', onOpenGame }: { term?: string; onOpenGame?: (g: StoreGameOpen) => void }): JSX.Element {
  const t = useTheme()
  const platformNode = usePlatformNode()
  const storeOptions = STORES.map((o) => (o.value === 'all' ? o : { ...o, node: platformNode(o.value) }))
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS)
  const before = useRef<ExplorePreset | null>(null)
  useEffect(() => {
    setF((cur) => {
      const had = !!(cur.term ?? '')
      if (!term && !had) return cur
      if (term === (cur.term ?? '')) return cur
      if (term && !had) {
        before.current = cur.preset
        return { ...cur, term, preset: 'pop' }
      }
      if (!term) {
        const preset = before.current ?? cur.preset
        before.current = null
        const { term: _drop, ...rest } = cur
        return { ...rest, preset }
      }
      return { ...cur, term }
    })
  }, [term])
  const [pages, setPages] = useState<ExplorePage[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [more, setMore] = useState(false)
  const seq = useRef(0)
  const pagesRef = useRef<ExplorePage[]>([])
  pagesRef.current = pages
  const loadingRef = useRef(false)
  const sentinel = useRef<HTMLDivElement>(null)

  const set = (x: Partial<Filters>): void => setF((cur) => ({ ...cur, ...x }))

  const load = useCallback((page: number, filters: Filters) => {
    const n = seq.current
    loadingRef.current = true
    setLoading(true)
    api()
      .getExplore({ ...filters, page })
      .then((p) => {
        if (n !== seq.current) return
        setFailed(false)
        setPages((cur) => [...cur.slice(0, page), p])
      })
      .catch(() => { if (n === seq.current) setFailed(true) })
      .finally(() => {
        if (n !== seq.current) return
        loadingRef.current = false
        setLoading(false)
      })
  }, [])

  // filtros novos: começa da primeira página
  useEffect(() => {
    seq.current++
    setPages([])
    load(0, f)
  }, [f, load])

  // preços novos das keys: volta a ler as páginas já mostradas (estão guardadas no núcleo, é rápido)
  useEffect(() => {
    return api().onDataChanged(() => {
      const n = seq.current
      const count = pagesRef.current.length
      if (count === 0 || loadingRef.current) return
      void Promise.all(Array.from({ length: count }, (_, i) => api().getExplore({ ...f, page: i })))
        // uma página que chegou entretanto (a descer) fica: só as relidas são trocadas
        .then((ps) => { if (n === seq.current) setPages((cur) => [...ps, ...cur.slice(ps.length)]) })
        .catch(() => undefined)
    })
  }, [f])

  const last = pages[pages.length - 1]
  const hasMore = !!last?.hasMore
  const next = useCallback(() => {
    if (loadingRef.current || !pagesRef.current[pagesRef.current.length - 1]?.hasMore) return
    load(pagesRef.current.length, f)
  }, [f, load])

  // ao chegar ao fim, a página seguinte carrega sozinha
  useEffect(() => {
    const el = sentinel.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) next() }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [next, pages.length])

  const items = pages.flatMap((p) => p.items)
  const seen = new Set<string>()
  const unique = items.filter((i) => (seen.has(i.key) ? false : (seen.add(i.key), true)))
  const problems = [...new Set(pages.flatMap((p) => p.problems))]
  const note = pages[0]?.note ?? null
  const extra = (f.genre ? 1 : 0) + (f.notOwned ? 1 : 0) + (f.withAch ? 1 : 0) + (f.preset === 'pre' || f.preset === 'low' ? 1 : 0)
  const pills: { label: string; clear: () => void }[] = [
    ...(f.preset === 'pre' || f.preset === 'low' ? [{ label: PRESET_NAMES[f.preset], clear: () => set({ preset: 'promo' }) }] : []),
    ...(f.genre ? [{ label: GENRE_NAMES[f.genre], clear: () => set({ genre: null }) }] : []),
    ...(f.notOwned ? [{ label: 'Só o que não tens', clear: () => set({ notOwned: false }) }] : []),
    ...(f.withAch ? [{ label: 'Com conquistas', clear: () => set({ withAch: false }) }] : [])
  ]
  const chip = (on: boolean) => ({
    display: 'inline-flex', alignItems: 'center', gap: 6, height: 32, padding: '0 13px', borderRadius: rad(999), border: `1px solid ${t.edge}`,
    position: 'relative' as const, background: on ? 'transparent' : t.glass, color: on ? t.accentText : t.text, ...(on ? {} : { WebkitBackdropFilter: 'blur(20px)', backdropFilter: 'blur(20px)' }),
    font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' as const
  })

  const searching = !!(f.term ?? '')
  return (
    <section aria-label={searching ? 'Resultados da pesquisa' : 'Catálogo'} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
        <SectionTitle>{searching ? 'Resultados' : 'Catálogo'}</SectionTitle>
        <span style={{ fontSize: 12, color: t.sub }}>
          {searching ? `«${f.term}» na Steam, Epic e GOG, com o preço mais baixo entre a loja e as keys` : 'Steam, Epic e GOG, com o preço mais baixo entre a loja e as keys'}
        </span>
      </div>
      <div role="group" aria-label="Predefinições" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, position: 'relative' }}>
        <Slider style={{ borderRadius: rad(999), background: t.accentSoft }} />
        {CHIPS.map((p) => (
          <button key={p} type="button" aria-pressed={f.preset === p} onClick={() => set({ preset: p })} className="ag-chip" style={chip(f.preset === p)}>
            <PresetIcon p={p} />
            {PRESET_NAMES[p]}
          </button>
        ))}
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <button type="button" data-more-toggle="" aria-expanded={more} aria-haspopup="menu" onClick={() => setMore((m) => !m)} className="ag-chip" style={{ ...chip(more || extra > 0), ...(more || extra > 0 ? { background: t.accentSoft } : {}) }}>
            <svg {...SV}><path d="M12 5v14M5 12h14" /></svg>
            Mais
            {extra > 0 && <span style={{ minWidth: 16, height: 16, borderRadius: rad(999), background: t.accentBtn, color: t.onAccent, fontSize: 10, fontWeight: 800, lineHeight: '16px', textAlign: 'center' }}>{extra}</span>}
          </button>
          {more && <MoreMenu f={f} set={set} onClose={() => setMore(false)} />}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span aria-live="polite" style={{ fontSize: 13, color: t.sub }}>
          {pages.length === 0 ? (loading ? 'A procurar…' : '') : `A mostrar ${fmtNum(unique.length)} de ${fmtNum(Math.max(unique.length, last?.total ?? 0))}`}
        </span>
        {pills.map((p) => (
          <button
            key={p.label} type="button" onClick={p.clear} aria-label={`Tirar o filtro ${p.label}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 8px 0 11px', borderRadius: rad(999), border: 0, background: t.fill, color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          >
            {p.label} <span aria-hidden="true" style={{ opacity: 0.7 }}>✕</span>
          </button>
        ))}
        <div style={{ flex: 1 }} />
        <Seg label="Loja" options={storeOptions} value={f.store} onChange={(store) => set({ store })} />
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 6px 0 12px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill, fontSize: 12, color: t.sub }}>
          Ordenar
          <select
            value={f.sort} onChange={(e) => set({ sort: e.target.value as ExploreSort })} aria-label="Ordenar"
            style={{ border: 0, outline: 0, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
          >
            {SORTS.map((s) => <option key={s.value} value={s.value} style={{ color: '#111' }}>{s.label}</option>)}
          </select>
        </label>
      </div>
      {note && <div role="note" style={{ padding: '10px 14px', borderRadius: rad(12), fontSize: 13, color: t.sub, ...glass(t) }}>{note}</div>}
      {problems.length > 0 && (
        <div role="note" style={{ padding: '10px 14px', borderRadius: rad(12), fontSize: 13, color: t.sub, ...glass(t) }}>
          {problems.map((p) => PROBLEM_NAMES[p]).join(' e ')} não {problems.length === 1 ? 'respondeu' : 'responderam'} agora. Mostramos o resto e voltamos a tentar daqui a pouco.
        </div>
      )}
      {failed && pages.length === 0 ? (
        <div style={{ borderRadius: rad(20), ...glass(t) }}><Empty>Não foi possível ler as lojas agora. Precisas de internet para explorar.</Empty></div>
      ) : pages.length > 0 && unique.length === 0 && !hasMore && !note ? (
        <div style={{ borderRadius: rad(20), ...glass(t) }}><Empty>{emptyText(f)}</Empty></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
          {unique.map((it) => <Card key={it.key} it={it} onOpenGame={onOpenGame} />)}
          {loading && Array.from({ length: pages.length === 0 ? 8 : 4 }, (_, i) => (
            <div key={`s${i}`} aria-hidden="true" style={{ borderRadius: rad(20), overflow: 'hidden', ...glass(t) }}>
              <div className="ag-skel" style={{ aspectRatio: '460 / 215', background: t.fill }} />
              <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ height: 12, width: '70%', borderRadius: rad(6), background: t.fill }} />
                <div style={{ height: 10, width: '45%', borderRadius: rad(6), background: t.fill }} />
                <div style={{ height: 16, borderRadius: rad(6), background: t.fill, marginTop: 8 }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <div ref={sentinel} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '4px 0' }}>
        {hasMore && !loading && (
          <button type="button" onClick={next} style={{ height: 38, padding: '0 22px', borderRadius: rad(999), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            Ver mais
          </button>
        )}
        <span style={{ fontSize: 12, color: t.sub }}>
          {loading && pages.length > 0 ? 'A carregar…' : hasMore ? 'Ou continua a descer: a página seguinte carrega sozinha.' : unique.length > 0 ? 'Chegaste ao fim.' : ''}
        </span>
      </div>
    </section>
  )
}
