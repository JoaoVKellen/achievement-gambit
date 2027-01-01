import { useEffect, useRef, useState } from 'react'
import type { BestPrice, DiscoverLink, DiscoverView, PriceOffer, PromoView, WishlistItemView } from '../../../shared/api'
import { useAmbientArt } from '../ambient'
import { IconBell, IconHeart } from '../components/Icons'
import { Empty, PageTitle, Screen, SectionTitle, Segmented } from '../components/ui'
import { Explore } from '../components/Explore'
import { CatalogMatches, Giveaways } from '../components/Giveaways'
import { StoreGame, type StoreGameOpen, type StoreTab } from './StoreGame'
import { api, useData } from '../data'
import { fmtAgo, fmtNum, fmtPrice } from '../format'
import { glass, pane, rad } from '../glass'
import { Sharper } from '../components/Sharper'
import { useTheme } from '../theme'

type PromoFilter = 'todas' | 'nao-tens' | 'minimo' | 'ate15'
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
/** linhas da lista de desejos antes de "Ver todos" */
const WISH_PREVIEW = 8

const eur = (n: number, currency = 'EUR'): string => fmtPrice(n, currency)
const dayMonth = (sec: number): string => {
  const d = new Date(sec * 1000)
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`
}
const open = (link: DiscoverLink): void => {
  void api().openDiscoverLink(link).catch(() => undefined)
}

/** "19,99" ou "19.99" → 19.99; vazio → null; inválido → undefined */
export function parseTarget(raw: string): number | null | undefined {
  const s = raw.trim().replace('€', '').replace(',', '.').trim()
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) && n >= 0 && n <= 10_000 ? Math.round(n * 100) / 100 : undefined
}

export function filterPromos(promos: PromoView[], f: PromoFilter): PromoView[] {
  return promos.filter((p) =>
    f === 'todas' ? true : f === 'nao-tens' ? !p.owned : f === 'minimo' ? p.atHistoryLow : p.best.currency === 'EUR' && p.best.price <= 15
  )
}

/** nome curto da loja de uma oferta (as do GG.deals trazem uma explicação entre parênteses) */
const shopOf = (o: PriceOffer): string => (o.via === 'ggdeals' ? 'GG.deals' : o.shop)

/** "na Kinguin" com a etiqueta KEY quando é uma loja de revenda */
function Where({ shop, keys, color }: { shop: string; keys: boolean; color?: string }): JSX.Element {
  const t = useTheme()
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, color }}>
      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>na {shop}</span>
      {keys && (
        <span title="Loja de keys (revenda)" style={{ flex: '0 0 auto', fontSize: 10, fontWeight: 800, letterSpacing: '.06em', padding: '1px 5px', borderRadius: rad(4), border: `1px solid ${color ?? t.sub}`, opacity: 0.85 }}>
          KEY
        </span>
      )}
    </span>
  )
}

const isSteam = (b: BestPrice): boolean => b.shop === 'Steam'

const WISH_STATUS: Record<DiscoverView['wishlistStatus'], string | null> = {
  ok: null,
  'sem-chave': 'Para importar a tua lista da Steam, guarda a chave da Steam em Definições. Podes juntar jogos aqui pela pesquisa.',
  'sem-conta': 'Abre a Steam neste PC com a tua conta para a lista de desejos ser importada.',
  privada: 'A lista de desejos da Steam veio vazia. Se tens jogos lá, põe os "Detalhes do jogo" como públicos na privacidade do perfil da Steam.',
  offline: 'Não foi possível ler a lista da Steam agora. Volta a tentar mais tarde.'
}

/** A barra de pesquisa grande: procura qualquer jogo à venda; os resultados aparecem no Explorar. */
function SearchBar({ value, onChange }: { value: string; onChange: (v: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, height: 52, boxSizing: 'border-box', padding: '0 10px 0 18px', borderRadius: rad(999), color: t.sub, ...glass(t) }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
      <input
        type="text" role="searchbox" enterKeyHint="search" autoComplete="off" spellCheck={false}
        placeholder="Procurar qualquer jogo à venda: nome ou saga" aria-label="Procurar jogos à venda"
        value={value} maxLength={80}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape' && value) { e.preventDefault(); onChange('') } }}
        style={{ flex: 1, minWidth: 0, height: '100%', border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 16, color: t.text }}
      />
      {value && (
        <button
          type="button" onClick={() => onChange('')} aria-label="Limpar a pesquisa"
          style={{ flex: '0 0 auto', width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: rad(999), border: 0, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, cursor: 'pointer' }}
        >
          ✕
        </button>
      )}
      <span style={{ flex: '0 0 auto', fontSize: 11, color: t.sub, padding: '0 8px', whiteSpace: 'nowrap' }}>Steam · Epic · GOG · keys</span>
    </label>
  )
}

/** O texto da pesquisa só segue para as lojas quando se para de escrever (350 ms) e com 2 letras ou mais. */
export function useSearchTerm(value: string): string {
  const [term, setTerm] = useState('')
  useEffect(() => {
    const v = value.replace(/\s+/g, ' ').trim()
    if (v.length < 2) {
      setTerm('')
      return
    }
    const id = window.setTimeout(() => setTerm(v), 350)
    return () => window.clearTimeout(id)
  }, [value])
  return term
}

type OpenStore = (g: StoreGameOpen, tab?: StoreTab) => void

function Featured({ f, onOpen }: { f: NonNullable<DiscoverView['featured']>; onOpen: OpenStore }): JSX.Element {
  const t = useTheme()
  const p = f.promo
  const [imgFailed, setImgFailed] = useState(false)
  const art = `https://cdn.cloudflare.steamstatic.com/steam/apps/${p.appId}/library_hero.jpg`
  const [heroFailed, setHeroFailed] = useState(false)
  const img = !heroFailed ? art : !imgFailed ? p.imageUrl : null
  const best = p.best
  const elsewhere = !isSteam(best)
  return (
    <section
      data-testid="discover-featured"
      style={{ position: 'relative', borderRadius: rad(20), overflow: 'hidden', minHeight: 260, display: 'flex', alignItems: 'flex-end', ...glass(t) }}
    >
      {img && (
        <img
          src={img} alt="" onError={() => (heroFailed ? setImgFailed(true) : setHeroFailed(true))}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      )}
      {!heroFailed && <Sharper key={p.appId} appId={p.appId} kind="hero" />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(8,10,16,0.88) 0%, rgba(8,10,16,0.55) 55%, rgba(8,10,16,0.15) 100%)' }} />
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, padding: '26px 28px', color: '#FFFFFF' }}>
        <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', opacity: 0.85 }}>
            PROMOÇÃO EM DESTAQUE{f.inWishlist ? ' · NA TUA LISTA DE DESEJOS' : ''}
          </span>
          <h2 className="ag-onimg" style={{ margin: 0, fontSize: 34, fontWeight: 800, letterSpacing: '-0.02em' }}>{p.name}</h2>
          <span style={{ fontSize: 14, opacity: 0.85 }}>
            {p.atHistoryLow ? 'O preço mais baixo de sempre na Steam.' : `-${p.cut}% na Steam.`}
            {elsewhere ? (best.kind === 'keys' ? ' Nas lojas de keys está ainda mais barato.' : ` Na ${best.shop} está ainda mais barato.`) : ''}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            <button type="button" onClick={() => onOpen({ appId: p.appId, title: p.name, imageUrl: p.imageUrl })} style={{ height: 38, padding: '0 18px', border: 0, borderRadius: rad(999), background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              Ver jogo
            </button>
            <button
              type="button" onClick={() => onOpen({ appId: p.appId, title: p.name, imageUrl: p.imageUrl }, 'comprar')}
              style={{ height: 38, padding: '0 18px', borderRadius: rad(999), border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.10)', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Comparar preços
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ padding: '3px 10px', borderRadius: rad(999), background: t.green, color: t.dark ? '#0B1A10' : '#FFFFFF', fontSize: 13, fontWeight: 800 }}>-{best.cut || p.cut}%</span>
            {p.atHistoryLow && !elsewhere && <span style={{ padding: '3px 10px', borderRadius: rad(999), background: 'rgba(255,255,255,0.16)', fontSize: 12, fontWeight: 700 }}>▼ Mínimo histórico</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <s style={{ fontSize: 14, opacity: 0.7 }}>{eur(p.regular, p.currency)}</s>
            <span style={{ fontSize: 34, fontWeight: 800 }}>{eur(best.price, best.currency)}</span>
          </div>
          <span style={{ fontSize: 13, opacity: 0.9 }}><Where shop={best.shop} keys={best.kind === 'keys'} color="#FFFFFF" /></span>
          {elsewhere && <span style={{ fontSize: 12, opacity: 0.75 }}>Na Steam: {eur(p.price, p.currency)}</span>}
          {p.endsAt !== null && <span style={{ fontSize: 12, opacity: 0.7 }}>Termina a {dayMonth(p.endsAt)}</span>}
        </div>
      </div>
    </section>
  )
}

function TargetInput({ w }: { w: WishlistItemView }): JSX.Element {
  const t = useTheme()
  const shown = w.target === null ? '' : w.target.toFixed(2).replace('.', ',')
  const [v, setV] = useState(shown)
  const [bad, setBad] = useState(false)
  useEffect(() => setV(shown), [shown])
  const save = (): void => {
    const n = parseTarget(v)
    if (n === undefined) {
      setBad(true)
      return
    }
    setBad(false)
    if (n !== w.target) void api().setWishlistTarget(w.id, n).catch(() => setBad(true))
  }
  return (
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, padding: '0 10px', borderRadius: rad(12), border: `1px solid ${bad ? t.warn : t.edge}`, background: t.fill }}>
      <input
        value={v} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        inputMode="decimal" placeholder="—" aria-label={`Preço alvo de ${w.title}`} aria-invalid={bad}
        style={{ width: 56, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 13, fontWeight: 600, color: t.text, textAlign: 'right' }}
      />
      <span style={{ fontSize: 13, color: t.sub }}>€</span>
    </label>
  )
}

function WishRow({ w, last, onOpen }: { w: WishlistItemView; last: boolean; onOpen: OpenStore }): JSX.Element {
  const t = useTheme()
  const [imgFailed, setImgFailed] = useState(false)
  const off = w.official
  // sem leitura das lojas de keys, o melhor preço conhecido é o oficial
  const best = w.best ?? off
  const cell = { flex: '1 1 120px', minWidth: 0, display: 'flex', flexDirection: 'column' as const, gap: 2, fontSize: 12, color: t.sub }
  return (
    <div data-testid="wish-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px', padding: '12px 18px', borderBottom: last ? undefined : `1px solid ${t.sep}` }}>
      <div style={{ flex: '2 1 260px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button
          type="button" disabled={w.appId === null} aria-label={`Ver ${w.title}`}
          onClick={() => w.appId !== null && onOpen({ appId: w.appId, title: w.title, imageUrl: w.imageUrl })}
          style={{ flex: '0 0 auto', width: 108, height: 50, padding: 0, border: 0, borderRadius: rad(12), overflow: 'hidden', background: t.fill, cursor: w.appId !== null ? 'pointer' : 'default' }}
        >
          {w.imageUrl && !imgFailed && <img src={w.imageUrl} alt="" width={108} height={50} onError={() => setImgFailed(true)} style={{ display: 'block', width: 108, height: 50, objectFit: 'cover' }} />}
        </button>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.title}</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: rad(999), background: t.fill, color: t.sub }}>{w.source === 'steam' ? 'Lista da Steam' : 'Juntado aqui'}</span>
            {w.owned && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: rad(999), background: t.fill, color: t.sub }}>Já tens</span>}
            {w.atTarget && !w.owned && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: rad(999), background: t.greenSoft, color: t.green, whiteSpace: 'nowrap' }}>✓ No teu alvo</span>}
          </div>
        </div>
      </div>
      <div style={cell}>
        <span style={{ fontSize: 14, fontWeight: 800, color: best ? t.accentText : t.text }}>{best ? eur(best.price, best.currency) : '—'}</span>
        {best ? <Where shop={shopOf(best)} keys={best.kind === 'keys'} /> : <span>{w.soon ? 'ainda não saiu' : w.fetchedAt === null ? 'a procurar…' : 'sem preço'}</span>}
      </div>
      <div style={cell}>
        {!off && w.soon ? (
          <>
            <span style={{ fontSize: 13, fontWeight: 700, color: t.text }}>Ainda não saiu</span>
            <span>{w.soon.date ? `Previsto: ${w.soon.date}` : 'Data por anunciar'}</span>
          </>
        ) : (
          <>
            <span style={{ fontSize: 14, fontWeight: 700, color: t.text }}>{off ? eur(off.price, off.currency) : '—'}</span>
            <span>{off ? (off.cut > 0 ? `-${off.cut}% · ${shopOf(off)}` : `sem promoção · ${shopOf(off)}`) : 'sem preço'}</span>
          </>
        )}
      </div>
      <div style={cell}>
        <span style={{ fontSize: 14, fontWeight: 700, color: t.text }}>{w.historyLow ? eur(w.historyLow.price, w.historyLow.currency) : '—'}</span>
        <span>{w.historyLow ? [w.historyLow.shop, w.historyLow.at !== null ? dayMonth(w.historyLow.at) : null].filter(Boolean).join(', ') : 'por saber'}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '0 0 auto' }}>
        <TargetInput w={w} />
        <button
          type="button" aria-pressed={w.alert} aria-label={w.alert ? `Desligar o alerta de ${w.title}` : `Ligar o alerta de ${w.title}`}
          onClick={() => void api().setWishlistAlert(w.id, !w.alert).catch(() => undefined)}
          style={{ width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: w.alert ? t.accentSoft : 'transparent', color: w.alert ? t.accentText : t.sub, cursor: 'pointer' }}
        >
          <IconBell off={!w.alert} />
        </button>
        <button
          type="button" aria-label={`Ver ofertas de ${w.title}`}
          onClick={() => (w.appId !== null ? onOpen({ appId: w.appId, title: w.title, imageUrl: w.imageUrl }, 'comprar') : open({ to: 'ofertas', wishlistId: w.id }))}
          style={{ height: 32, padding: '0 10px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
        >
          Ofertas
        </button>
        <button
          type="button" aria-label={`Tirar ${w.title} da lista`} onClick={() => void api().removeFromWishlist(w.id).catch(() => undefined)}
          style={{ width: 32, height: 32, borderRadius: rad(12), border: 0, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 16, cursor: 'pointer' }}
        >
          ×
        </button>
      </div>
    </div>
  )
}

/** Promoções da Steam no separador Destaques: a imagem e o preço mais baixo; abrir leva à página do jogo. */
function PromoCard({ p, onOpen }: { p: PromoView; onOpen: OpenStore }): JSX.Element {
  const t = useTheme()
  const [imgFailed, setImgFailed] = useState(false)
  const best = p.best
  const toggle = (): void => {
    const call = p.wishlistId !== null ? api().removeFromWishlist(p.wishlistId) : api().addToWishlist({ appId: p.appId, title: p.name, imageUrl: p.imageUrl })
    void call.catch(() => undefined)
  }
  return (
    <div data-testid="promo-card" className="ag-lift" style={{ position: 'relative', borderRadius: rad(20), overflow: 'hidden', display: 'flex', flexDirection: 'column', ...glass(t) }}>
      <button
        type="button" onClick={() => onOpen({ appId: p.appId, title: p.name, imageUrl: p.imageUrl })} aria-label={`Ver ${p.name}`}
        style={{ display: 'block', padding: 0, border: 0, background: t.fill, cursor: 'pointer', aspectRatio: '460 / 215', width: '100%', overflow: 'hidden' }}
      >
        {p.imageUrl && !imgFailed && <img src={p.imageUrl} alt="" loading="lazy" onError={() => setImgFailed(true)} style={{ display: 'block', width: '100%', height: '100%', objectFit: 'cover', opacity: p.owned ? 0.55 : 1 }} />}
      </button>
      {p.owned ? (
        <span style={{ position: 'absolute', top: 8, right: 8, height: 20, padding: '0 7px', display: 'inline-flex', alignItems: 'center', borderRadius: rad(999), background: 'rgba(8,10,16,0.72)', color: '#D6DAE3', fontSize: 10, fontWeight: 700 }}>Já tens</span>
      ) : (
        <button
          type="button" onClick={toggle} aria-pressed={p.wishlistId !== null}
          aria-label={p.wishlistId !== null ? `Tirar ${p.name} da lista de desejos` : `Juntar ${p.name} à lista de desejos`}
          style={{ position: 'absolute', top: 8, right: 8, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: rad(999), border: 0, background: 'rgba(8,10,16,0.55)', color: p.wishlistId !== null ? '#FF7A93' : '#FFFFFF', cursor: 'pointer' }}
        >
          <IconHeart filled={p.wishlistId !== null} />
        </button>
      )}
      <div style={{ padding: '10px 12px 12px', display: 'flex', flexDirection: 'column', gap: 5, flex: 1 }}>
        <span title={p.name} style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
        <span style={{ fontSize: 12, color: t.sub }}>{p.endsAt !== null ? `Termina a ${dayMonth(p.endsAt)}` : 'Promoção da Steam'}</span>
        <div style={{ flex: 1, minHeight: 2 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ padding: '2px 6px', borderRadius: rad(6), background: t.green, color: '#0B1A10', fontSize: 11, fontWeight: 800 }}>-{best.cut || p.cut}%</span>
          <s style={{ fontSize: 12, color: t.sub }}>{eur(p.regular, p.currency)}</s>
          <span style={{ marginLeft: 'auto', fontSize: 16, fontWeight: 800 }}>{eur(best.price, best.currency)}</span>
        </div>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 12, color: t.sub, minWidth: 0 }}>
          <Where shop={best.shop} keys={best.kind === 'keys'} color={best.kind === 'keys' ? t.accentText : undefined} />
          {p.atHistoryLow && isSteam(best) && <span style={{ flex: '0 0 auto', color: t.green, fontWeight: 700 }}>▼ Mínimo</span>}
        </span>
      </div>
    </div>
  )
}

const PROMO_FILTERS: { value: PromoFilter; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'nao-tens', label: 'Que não tens' },
  { value: 'minimo', label: 'Mínimo histórico' },
  { value: 'ate15', label: 'Até 15 €' }
]
/** promoções antes de "Ver mais" */
const PROMO_PAGE = 12

function Highlights({ data, onOpen, onCatalog }: { data: DiscoverView | null; onOpen: OpenStore; onCatalog: () => void }): JSX.Element {
  const t = useTheme()
  const [f, setF] = useState<PromoFilter>('todas')
  const [count, setCount] = useState(PROMO_PAGE)
  useEffect(() => setCount(PROMO_PAGE), [f])
  const promos = filterPromos(data?.promos ?? [], f)
  const shown = promos.slice(0, count)
  return (
    <>
      {data?.featured && <Featured f={data.featured} onOpen={onOpen} />}
      <section aria-label="Promoções da Steam" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
          <SectionTitle>Promoções da Steam</SectionTitle>
          <span style={{ fontSize: 12, color: t.sub }}>
            {data?.promosAt ? `Vistas ${fmtAgo(data.promosAt)} · ` : ''}com o preço mais baixo entre a Steam e as lojas de keys
          </span>
        </div>
        <Segmented label="Filtrar promoções" value={f} onChange={setF} options={PROMO_FILTERS} />
        {!data ? null : promos.length === 0 ? (
          <div style={{ borderRadius: rad(20), ...glass(t) }}>
            <Empty>{(data.promos.length === 0 ? 'Ainda não há promoções guardadas. Aparecem quando a app as ler da Steam.' : 'Nenhuma promoção neste filtro.')}</Empty>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 14 }}>
            {shown.map((p) => <PromoCard key={p.appId} p={p} onOpen={onOpen} />)}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {promos.length > count && (
            <button type="button" onClick={() => setCount((c) => c + PROMO_PAGE)} style={{ height: 36, padding: '0 18px', borderRadius: rad(999), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              Ver mais promoções
            </button>
          )}
          <button type="button" onClick={onCatalog} style={{ border: 0, padding: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Ver o catálogo todo (Steam, Epic e GOG)
          </button>
        </div>
      </section>
    </>
  )
}

function Wishlist({ data, onOpen }: { data: DiscoverView | null; onOpen: OpenStore }): JSX.Element {
  const t = useTheme()
  const [all, setAll] = useState(false)
  const wish = data?.wishlist ?? []
  const shown = all ? wish : wish.slice(0, WISH_PREVIEW)
  const atTarget = wish.filter((w) => w.atTarget && !w.owned).length
  const status = data ? WISH_STATUS[data.wishlistStatus] : null
  return (
    <section aria-label="Lista de desejos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
        <SectionTitle>A tua lista de desejos</SectionTitle>
        <span style={{ fontSize: 12, color: t.sub }}>
          {data?.refreshing ? 'A atualizar preços… · ' : ''}
          {fmtNum(wish.length)} {wish.length === 1 ? 'jogo' : 'jogos'}{atTarget > 0 ? ` · ${fmtNum(atTarget)} no teu alvo` : ''}
          {data?.wishlistStatus === 'ok' && data.wishlistSyncedAt !== null ? ` · importada da Steam ${fmtAgo(data.wishlistSyncedAt)}` : ''}
        </span>
      </div>
      {status && <div role="note" style={{ padding: '10px 14px', borderRadius: rad(12), fontSize: 13, color: t.sub, ...pane(t) }}>{status}</div>}
      <div style={{ borderRadius: rad(20), overflow: 'hidden', ...glass(t) }}>
        {!data ? null : wish.length === 0 ? (
          <Empty>A tua lista está vazia. Procura um jogo na barra de cima e toca no coração para o juntar.</Empty>
        ) : (
          <>
            <div aria-hidden="true" style={{ display: 'flex', gap: 16, padding: '10px 18px', fontSize: 11, fontWeight: 700, letterSpacing: '.04em', color: t.sub, borderBottom: `1px solid ${t.sep}`, textTransform: 'uppercase' }}>
              <span style={{ flex: '2 1 260px' }}>Jogo</span>
              <span style={{ flex: '1 1 120px' }}>Melhor preço</span>
              <span style={{ flex: '1 1 120px' }}>Preço oficial</span>
              <span style={{ flex: '1 1 120px' }}>Mínimo histórico</span>
              <span style={{ flex: '0 0 220px' }}>O teu alvo</span>
            </div>
            {shown.map((w, i) => <WishRow key={w.id} w={w} last={i === shown.length - 1} onOpen={onOpen} />)}
          </>
        )}
      </div>
      {wish.length > WISH_PREVIEW && (
        <button type="button" onClick={() => setAll((a) => !a)} style={{ alignSelf: 'flex-start', border: 0, padding: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          {all ? 'Mostrar menos' : `Ver todos (${fmtNum(wish.length)})`}
        </button>
      )}
      <span style={{ fontSize: 12, color: t.sub }}>Com o sino ligado e um preço alvo, avisamos com um pop-up quando o melhor preço chegar lá. Os preços são vistos de 6 em 6 horas.</span>
    </section>
  )
}

export type LojaTab = 'destaques' | 'catalogo' | 'gratis' | 'desejos'

/** a zona que desliza (a da App): para voltar da página de um jogo ao mesmo sítio da Loja */
const contentEl = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-testid="content"]')

/**
 * Loja (antes Descobrir): Destaques (promoção em destaque e promoções da Steam), Catálogo (Steam, Epic e GOG com
 * filtros), Jogos grátis (ofertas por tempo limitado) e Lista de desejos. Os jogos abrem numa página dentro da app, com o comparador de preços e
 * "Adicionar à biblioteca". A Loja fica montada por baixo, para voltar ao mesmo separador, filtros e sítio.
 */
export function Discover({ onOpenGame, onOpenSettings, start }: { onOpenGame?: (id: number) => void; onOpenSettings?: () => void; /** abre logo na página deste jogo */ start?: StoreGameOpen | null } = {}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getDiscover(), [], 'discover', ['loja'])
  const [tab, setTab] = useState<LojaTab>('destaques')
  const [q, setQ] = useState('')
  const [opened, setOpened] = useState<{ game: StoreGameOpen; tab: StoreTab } | null>(start ? { game: start, tab: 'acerca' } : null)
  const [catalogSeen, setCatalogSeen] = useState(false)
  const scrollAt = useRef(0)
  const term = useSearchTerm(q)
  const searching = term !== ''
  const view: LojaTab = searching ? 'catalogo' : tab
  useEffect(() => { if (view === 'catalogo') setCatalogSeen(true) }, [view])
  useAmbientArt(data?.featured ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${data.featured.promo.appId}/header.jpg` : undefined)
  const wishCount = data?.wishlist.length ?? 0

  const openStore: OpenStore = (game, storeTab = 'acerca') => {
    const el = contentEl()
    scrollAt.current = el?.scrollTop ?? 0
    setOpened({ game, tab: storeTab })
    el?.scrollTo?.({ top: 0 })
  }
  const closeStore = (): void => {
    setOpened(null)
    const top = scrollAt.current
    window.setTimeout(() => contentEl()?.scrollTo?.({ top }), 0)
  }

  return (
    <>
      {opened && (
        <StoreGame game={opened.game} initialTab={opened.tab} onBack={closeStore} onOpenGame={onOpenGame} onOpenSettings={onOpenSettings} />
      )}
      <div data-testid="loja" style={{ display: opened ? 'none' : 'contents' }}>
        <Screen gap={24}>
          <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <PageTitle>Loja</PageTitle>
              <p style={{ margin: 0, fontSize: 14, color: t.sub }}>Os jogos da Steam, Epic e GOG com o preço mais baixo entre as lojas oficiais e as de keys. Preços em euros, região Europa.</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
              {(['allkeyshop', 'ggdeals'] as const).map((s) => (
                <button
                  key={s} type="button" onClick={() => open({ to: s })} className="ag-chip"
                  style={{ height: 40, padding: '0 14px', borderRadius: rad(999), color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', ...glass(t) }}
                >
                  {s === 'allkeyshop' ? 'Allkeyshop' : 'GG.deals'} ↗
                </button>
              ))}
            </div>
          </header>

          <SearchBar value={q} onChange={setQ} />

          {!searching && (
            <Segmented
              label="Separadores da Loja" value={tab} onChange={setTab}
              options={[
                { value: 'destaques', label: 'Destaques' },
                { value: 'catalogo', label: 'Catálogo' },
                { value: 'gratis', label: 'Jogos grátis' },
                { value: 'desejos', label: wishCount > 0 ? `Lista de desejos (${fmtNum(wishCount)})` : 'Lista de desejos' }
              ]}
            />
          )}

          {view === 'destaques' && <Highlights data={data} onOpen={openStore} onCatalog={() => setTab('catalogo')} />}
          {view === 'gratis' && <Giveaways />}
          {view === 'desejos' && <Wishlist data={data} onOpen={openStore} />}
          {/* o catálogo fica montado depois de aberto: os filtros e as páginas lidas não se perdem ao trocar de separador */}
          {catalogSeen && (
            <div style={{ display: view === 'catalogo' ? 'contents' : 'none' }}>
              <Explore term={term} onOpenGame={openStore} />
            </div>
          )}
          {searching && <CatalogMatches term={term} />}
        </Screen>
      </div>
    </>
  )
}
