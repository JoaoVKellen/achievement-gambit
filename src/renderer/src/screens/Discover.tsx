import { useEffect, useRef, useState } from 'react'
import type { BestPrice, DiscoverLink, DiscoverView, PriceOffer, PromoView, StoreSearchResult, WishlistItemView } from '../../../shared/api'
import { useAmbientArt } from '../ambient'
import { IconBell, IconHeart } from '../components/Icons'
import { Chips, Empty, PageTitle, Screen, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { fmtAgo, fmtNum, fmtPrice } from '../format'
import { glass, pane } from '../glass'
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
        <span title="Loja de keys (revenda)" style={{ flex: '0 0 auto', fontSize: 9, fontWeight: 800, letterSpacing: '.06em', padding: '1px 5px', borderRadius: 4, border: `1px solid ${color ?? t.sub}`, opacity: 0.85 }}>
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

function Search(): JSX.Element {
  const t = useTheme()
  const [q, setQ] = useState('')
  const [res, setRes] = useState<StoreSearchResult[] | null>(null)
  const [busy, setBusy] = useState(false)
  const seq = useRef(0)
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      setRes(null)
      return
    }
    const n = ++seq.current
    const id = window.setTimeout(() => {
      setBusy(true)
      api()
        .searchStore(term)
        .then((r) => { if (n === seq.current) setRes(r) })
        .catch(() => { if (n === seq.current) setRes([]) })
        .finally(() => { if (n === seq.current) setBusy(false) })
    }, 350)
    return () => window.clearTimeout(id)
  }, [q])
  const add = (r: StoreSearchResult): void => {
    void api()
      .addToWishlist({ appId: r.appId, title: r.name, imageUrl: r.imageUrl })
      .then(() => setRes((xs) => xs?.map((x) => (x.appId === r.appId ? { ...x, wishlistId: -1 } : x)) ?? null))
      .catch(() => undefined)
  }
  return (
    <div style={{ position: 'relative', width: 320, maxWidth: '100%' }}>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40, boxSizing: 'border-box', padding: '0 14px', borderRadius: 999, color: t.sub, ...glass(t) }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          type="search" placeholder="Procurar na Steam para juntar à lista" aria-label="Procurar na Steam para juntar à lista" value={q} onChange={(e) => setQ(e.target.value)}
          style={{ flex: 1, minWidth: 0, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 14, color: t.text }}
        />
      </label>
      {res !== null && (
        <div
          role="listbox" aria-label="Resultados da pesquisa"
          style={{ position: 'absolute', zIndex: 5, top: 46, right: 0, width: 400, maxWidth: '90vw', borderRadius: 16, padding: 6, ...glass(t, true) }}
        >
          {res.length === 0 ? (
            <div style={{ padding: 12, fontSize: 13, color: t.sub }}>{busy ? 'A procurar…' : 'Nada encontrado na Steam.'}</div>
          ) : (
            res.map((r) => (
              <div key={r.appId} role="option" aria-selected={false} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 8px', borderRadius: 10 }}>
                {r.imageUrl ? <img src={r.imageUrl} alt="" width={64} height={24} style={{ width: 64, height: 24, objectFit: 'cover', borderRadius: 4 }} /> : <span style={{ width: 64 }} />}
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</span>
                <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <span style={{ color: t.text, fontWeight: 600 }}>{r.best ? eur(r.best.price, r.best.currency) : r.price !== null ? eur(r.price) : ''}</span>
                  {r.best && !isSteam(r.best) && <Where shop={r.best.shop} keys={r.best.kind === 'keys'} />}
                </span>
                {r.owned ? (
                  <span style={{ fontSize: 12, color: t.sub }}>Já tens</span>
                ) : r.wishlistId !== null ? (
                  <span style={{ fontSize: 12, color: t.green, fontWeight: 600 }}>Na lista</span>
                ) : (
                  <button
                    type="button" onClick={() => add(r)} aria-label={`Juntar ${r.name} à lista de desejos`}
                    style={{ height: 28, padding: '0 10px', border: 0, borderRadius: 999, background: t.accentBtn, color: '#FFFFFF', font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}
                  >
                    + Lista
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function Featured({ f }: { f: NonNullable<DiscoverView['featured']> }): JSX.Element {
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
      style={{ position: 'relative', borderRadius: 24, overflow: 'hidden', minHeight: 260, display: 'flex', alignItems: 'flex-end', ...glass(t) }}
    >
      {img && (
        <img
          src={img} alt="" onError={() => (heroFailed ? setImgFailed(true) : setHeroFailed(true))}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      )}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(8,10,16,0.88) 0%, rgba(8,10,16,0.55) 55%, rgba(8,10,16,0.15) 100%)' }} />
      <div style={{ position: 'relative', flex: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 20, padding: '26px 28px', color: '#FFFFFF' }}>
        <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', opacity: 0.85 }}>
            PROMOÇÃO EM DESTAQUE{f.inWishlist ? ' · NA TUA LISTA DE DESEJOS' : ''}
          </span>
          <h2 style={{ margin: 0, fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>{p.name}</h2>
          <span style={{ fontSize: 14, opacity: 0.85 }}>
            {p.atHistoryLow ? 'O preço mais baixo de sempre na Steam.' : `-${p.cut}% na Steam.`}
            {elsewhere ? (best.kind === 'keys' ? ' Nas lojas de keys está ainda mais barato.' : ` Na ${best.shop} está ainda mais barato.`) : ''}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            <button type="button" onClick={() => open({ to: 'steam', appId: p.appId })} style={{ height: 38, padding: '0 18px', border: 0, borderRadius: 999, background: t.accentBtn, color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              Ver na Steam
            </button>
            <button
              type="button" onClick={() => open(f.inWishlist && p.wishlistId !== null ? { to: 'ofertas', wishlistId: p.wishlistId } : { to: 'allkeyshop' })}
              style={{ height: 38, padding: '0 18px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.10)', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Comparar preços
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ padding: '3px 10px', borderRadius: 999, background: t.green, color: '#0B1A10', fontSize: 13, fontWeight: 800 }}>-{best.cut || p.cut}%</span>
            {p.atHistoryLow && !elsewhere && <span style={{ padding: '3px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', fontSize: 12, fontWeight: 700 }}>▼ Mínimo histórico</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <s style={{ fontSize: 14, opacity: 0.7 }}>{eur(p.regular, p.currency)}</s>
            <span style={{ fontSize: 30, fontWeight: 800 }}>{eur(best.price, best.currency)}</span>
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
    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, padding: '0 10px', borderRadius: 10, border: `1px solid ${bad ? t.warn : t.edge}`, background: t.fill }}>
      <input
        value={v} onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
        inputMode="decimal" placeholder="—" aria-label={`Preço alvo de ${w.title}`} aria-invalid={bad}
        style={{ width: 56, border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: 13, fontWeight: 600, color: t.text, textAlign: 'right' }}
      />
      <span style={{ fontSize: 13, color: t.sub }}>€</span>
    </label>
  )
}

function WishRow({ w, last }: { w: WishlistItemView; last: boolean }): JSX.Element {
  const t = useTheme()
  const [imgFailed, setImgFailed] = useState(false)
  const off = w.official
  // sem leitura das lojas de keys, o melhor preço conhecido é o oficial
  const best = w.best ?? off
  const cell = { flex: '1 1 120px', minWidth: 0, display: 'flex', flexDirection: 'column' as const, gap: 2, fontSize: 12, color: t.sub }
  return (
    <div data-testid="wish-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 16px', padding: '12px 18px', borderBottom: last ? undefined : `1px solid ${t.sep}` }}>
      <div style={{ flex: '2 1 260px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: '0 0 auto', width: 108, height: 50, borderRadius: 10, overflow: 'hidden', background: t.fill }}>
          {w.imageUrl && !imgFailed && <img src={w.imageUrl} alt="" width={108} height={50} onError={() => setImgFailed(true)} style={{ display: 'block', width: 108, height: 50, objectFit: 'cover' }} />}
        </div>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.title}</span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: t.fill, color: t.sub }}>{w.source === 'steam' ? 'Lista da Steam' : 'Juntado aqui'}</span>
            {w.owned && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 999, background: t.fill, color: t.sub }}>Já tens</span>}
            {w.atTarget && !w.owned && <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: t.greenSoft, color: t.green, whiteSpace: 'nowrap' }}>✓ No teu alvo</span>}
          </div>
        </div>
      </div>
      <div style={cell}>
        <span style={{ fontSize: 15, fontWeight: 800, color: best ? t.accentText : t.text }}>{best ? eur(best.price, best.currency) : '—'}</span>
        {best ? <Where shop={shopOf(best)} keys={best.kind === 'keys'} /> : <span>{w.fetchedAt === null ? 'a procurar…' : 'sem preço'}</span>}
      </div>
      <div style={cell}>
        <span style={{ fontSize: 14, fontWeight: 700, color: t.text }}>{off ? eur(off.price, off.currency) : '—'}</span>
        <span>{off ? (off.cut > 0 ? `-${off.cut}% · ${shopOf(off)}` : `sem promoção · ${shopOf(off)}`) : 'sem preço'}</span>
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
          style={{ width: 32, height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 10, border: `1px solid ${t.edge}`, background: w.alert ? t.accentSoft : 'transparent', color: w.alert ? t.accentText : t.sub, cursor: 'pointer' }}
        >
          <IconBell off={!w.alert} />
        </button>
        <button
          type="button" aria-label={`Ver ofertas de ${w.title}`} onClick={() => open({ to: 'ofertas', wishlistId: w.id })}
          style={{ height: 32, padding: '0 10px', borderRadius: 10, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
        >
          Ofertas
        </button>
        <button
          type="button" aria-label={`Tirar ${w.title} da lista`} onClick={() => void api().removeFromWishlist(w.id).catch(() => undefined)}
          style={{ width: 32, height: 32, borderRadius: 10, border: 0, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 16, cursor: 'pointer' }}
        >
          ×
        </button>
      </div>
    </div>
  )
}

function PromoCard({ p }: { p: PromoView }): JSX.Element {
  const t = useTheme()
  const [imgFailed, setImgFailed] = useState(false)
  const toggle = (): void => {
    const call = p.wishlistId !== null ? api().removeFromWishlist(p.wishlistId) : api().addToWishlist({ appId: p.appId, title: p.name, imageUrl: p.imageUrl })
    void call.catch(() => undefined)
  }
  return (
    <div data-testid="promo" className="ag-lift" style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', display: 'flex', flexDirection: 'column', ...glass(t) }}>
      <button type="button" onClick={() => open({ to: 'steam', appId: p.appId })} aria-label={`Ver ${p.name} na Steam`} style={{ display: 'block', padding: 0, border: 0, background: t.fill, cursor: 'pointer', aspectRatio: '460 / 215', width: '100%', overflow: 'hidden' }}>
        {p.imageUrl && !imgFailed && <img src={p.imageUrl} alt="" onError={() => setImgFailed(true)} style={{ display: 'block', width: '100%', height: 'auto', aspectRatio: '460 / 215', objectFit: 'cover', opacity: p.owned ? 0.55 : 1 }} />}
      </button>
      <span style={{ position: 'absolute', top: 10, left: 10, padding: '3px 9px', borderRadius: 999, background: t.green, color: '#0B1A10', fontSize: 12, fontWeight: 800 }}>-{p.best.cut || p.cut}%</span>
      {!p.owned && (
        <button
          type="button" onClick={toggle} aria-pressed={p.wishlistId !== null}
          aria-label={p.wishlistId !== null ? `Tirar ${p.name} da lista de desejos` : `Juntar ${p.name} à lista de desejos`}
          style={{ position: 'absolute', top: 8, right: 8, width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, border: 0, background: 'rgba(8,10,16,0.55)', color: p.wishlistId !== null ? '#FF7A93' : '#FFFFFF', cursor: 'pointer' }}
        >
          <IconHeart filled={p.wishlistId !== null} />
        </button>
      )}
      <div style={{ padding: '10px 14px 14px', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <s style={{ fontSize: 12, color: t.sub }}>{eur(p.regular, p.currency)}</s>
          <span style={{ fontSize: 16, fontWeight: 800 }}>{eur(p.best.price, p.best.currency)}</span>
        </div>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: t.sub, minWidth: 0 }}>
          <Where shop={p.best.shop} keys={p.best.kind === 'keys'} color={isSteam(p.best) ? undefined : t.accentText} />
          {!isSteam(p.best) && <span style={{ whiteSpace: 'nowrap' }}>· Steam {eur(p.price, p.currency)}</span>}
        </span>
        <span style={{ fontSize: 12, color: p.owned ? t.sub : p.atHistoryLow ? t.green : t.sub, fontWeight: p.atHistoryLow ? 700 : 400 }}>
          {p.owned
            ? 'Já tens na biblioteca'
            : p.atHistoryLow
              ? isSteam(p.best) ? '▼ Mínimo histórico' : '▼ Steam no mínimo histórico'
              : p.historyLow !== null ? `Mínimo oficial: ${eur(p.historyLow, p.currency)}` : p.endsAt !== null ? `Até ${dayMonth(p.endsAt)}` : ' '}
        </span>
      </div>
    </div>
  )
}

/** Descobrir: promoções, mínimos históricos e a lista de desejos com alertas de preço. */
export function Discover(): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getDiscover(), [])
  const [filter, setFilter] = useState<PromoFilter>('todas')
  const [all, setAll] = useState(false)
  useAmbientArt(data?.featured ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${data.featured.promo.appId}/header.jpg` : null)
  const wish = data?.wishlist ?? []
  const shown = all ? wish : wish.slice(0, WISH_PREVIEW)
  const atTarget = wish.filter((w) => w.atTarget && !w.owned).length
  const promos = data ? filterPromos(data.promos, filter) : []
  const status = data ? WISH_STATUS[data.wishlistStatus] : null
  return (
    <Screen gap={24}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <PageTitle>Descobrir</PageTitle>
          <p style={{ margin: 0, fontSize: 15, color: t.sub }}>Promoções e preços dos jogos que queres. Preços em euros, região Europa.</p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <Search />
          {(['allkeyshop', 'ggdeals'] as const).map((s) => (
            <button
              key={s} type="button" onClick={() => open({ to: s })} className="ag-chip"
              style={{ height: 40, padding: '0 14px', borderRadius: 999, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', ...glass(t) }}
            >
              {s === 'allkeyshop' ? 'Allkeyshop' : 'GG.deals'} ↗
            </button>
          ))}
        </div>
      </header>

      {data?.featured && <Featured f={data.featured} />}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
          <SectionTitle>A tua lista de desejos</SectionTitle>
          <span style={{ fontSize: 12, color: t.sub }}>
            {data?.refreshing ? 'A atualizar preços… · ' : ''}
            {fmtNum(wish.length)} {wish.length === 1 ? 'jogo' : 'jogos'}{atTarget > 0 ? ` · ${fmtNum(atTarget)} no teu alvo` : ''}
            {data?.wishlistStatus === 'ok' && data.wishlistSyncedAt !== null ? ` · importada da Steam ${fmtAgo(data.wishlistSyncedAt)}` : ''}
          </span>
        </div>
        {status && <div role="note" style={{ padding: '10px 14px', borderRadius: 14, fontSize: 13, color: t.sub, ...pane(t) }}>{status}</div>}
        <div style={{ borderRadius: 20, overflow: 'hidden', ...glass(t) }}>
          {!data ? null : wish.length === 0 ? (
            <Empty>A tua lista está vazia. Procura um jogo na Steam (em cima) ou toca no coração de uma promoção para o juntar.</Empty>
          ) : (
            <>
              <div aria-hidden="true" style={{ display: 'flex', gap: 16, padding: '10px 18px', fontSize: 11, fontWeight: 700, letterSpacing: '.04em', color: t.sub, borderBottom: `1px solid ${t.sep}`, textTransform: 'uppercase' }}>
                <span style={{ flex: '2 1 260px' }}>Jogo</span>
                <span style={{ flex: '1 1 120px' }}>Melhor preço</span>
                <span style={{ flex: '1 1 120px' }}>Preço oficial</span>
                <span style={{ flex: '1 1 120px' }}>Mínimo histórico</span>
                <span style={{ flex: '0 0 220px' }}>O teu alvo</span>
              </div>
              {shown.map((w, i) => <WishRow key={w.id} w={w} last={i === shown.length - 1} />)}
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

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '4px 12px' }}>
          <SectionTitle>Promoções do momento</SectionTitle>
          <span style={{ fontSize: 12, color: t.sub }}>Da Steam, com o preço mais baixo entre lojas · de 6 em 6 h{data?.promosAt ? ` · ${fmtAgo(data.promosAt)}` : ''}</span>
        </div>
        <Chips
          label="Filtrar promoções" value={filter} onChange={setFilter}
          options={[{ value: 'todas', label: 'Todas' }, { value: 'nao-tens', label: 'Só o que não tens' }, { value: 'minimo', label: 'Mínimo histórico' }, { value: 'ate15', label: 'Até 15 €' }]}
        />
        {!data ? null : data.promos.length === 0 ? (
          <div style={{ borderRadius: 20, ...glass(t) }}><Empty>{data.refreshing ? 'A ler as promoções da Steam…' : 'Sem promoções para mostrar. Precisas de internet para as ver.'}</Empty></div>
        ) : promos.length === 0 ? (
          <div style={{ borderRadius: 20, ...glass(t) }}><Empty>Nenhuma promoção com este filtro.</Empty></div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
            {promos.map((p) => <PromoCard key={p.appId} p={p} />)}
          </div>
        )}
      </section>
    </Screen>
  )
}
