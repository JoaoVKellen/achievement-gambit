import { useEffect, useState, type CSSProperties } from 'react'
import type { GamePricesView, PriceOffer } from '../../../shared/api'
import { api, useData } from '../data'
import { capitalize, fmtAgo, fmtDay, fmtPrice } from '../format'
import { PLATFORM_NAMES, useTheme } from '../theme'
import { Empty, Panel } from './ui'

export const RESALE_NOTE = 'Mercado de revenda: keys de terceiros, sem garantia da editora'

const SOURCE_NAMES = { steam: 'Steam', itad: 'IsThereAnyDeal', ggdeals: 'GG.deals' } as const
const PROBLEM_TEXT = {
  limite: 'pediu para esperar um pouco',
  chave: 'recusou a chave (troca-a em Definições › Preços)',
  erro: 'não respondeu'
} as const

const list = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/** Separador Comprar da página do jogo: preços nas lojas oficiais e nas lojas de keys. */
export function BuyTab({ gameId, onOpenSettings }: { gameId: number; onOpenSettings?: () => void }): JSX.Element {
  const t = useTheme()
  const loaded = useData((a) => a.getGamePrices(gameId).then((v) => ({ v })), [gameId])
  const [fresh, setFresh] = useState<GamePricesView | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => { setFresh(null); setCopied(null) }, [gameId])

  if (loaded.data === null && !loaded.error) return <Panel><Empty>A procurar preços…</Empty></Panel>
  if (loaded.error) return <Panel><Empty>Não foi possível ler os preços. Tenta mais tarde.</Empty></Panel>
  const v = fresh ?? loaded.data?.v ?? null
  if (!v) return <Panel><Empty>Os preços não estão disponíveis nesta versão.</Empty></Panel>

  const open = (o: { url: string }): void => void api().openPriceOffer(gameId, o.url).catch(() => undefined)
  const refresh = (): void => {
    if (busy) return
    setBusy(true)
    api().getGamePrices(gameId, true).then((r) => r && setFresh(r), () => undefined).finally(() => setBusy(false))
  }
  const copy = (code: string): void => {
    void navigator.clipboard?.writeText(code).then(() => setCopied(code), () => undefined)
  }

  const btn: CSSProperties = { height: 34, padding: '0 16px', border: 0, borderRadius: 10, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }
  const buy = (o: PriceOffer, label = 'Comprar'): JSX.Element => (
    <button type="button" aria-label={o.kind === 'keys' ? `${label} nas lojas de keys` : `${label} na ${o.shop}`} onClick={() => open(o)} style={{ ...btn, background: t.accentBtn, color: '#fff' }}>{label}</button>
  )
  const priceLine = (o: PriceOffer): JSX.Element => (
    <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
      <strong style={{ fontSize: 16 }}>{fmtPrice(o.price, o.currency)}</strong>
      {o.regular !== null && o.regular > o.price && (
        <s style={{ fontSize: 13, color: t.sub }}>{fmtPrice(o.regular, o.currency)}</s>
      )}
      {o.cut > 0 && <span style={{ fontSize: 12, fontWeight: 700, color: t.green }}>-{o.cut}%</span>}
    </span>
  )
  const voucher = (o: PriceOffer): JSX.Element | null =>
    o.voucher ? (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub }}>
        com o código <code style={{ fontSize: 13, color: t.text }}>{o.voucher}</code>
        <button type="button" aria-label={`Copiar o código ${o.voucher}`} onClick={() => copy(o.voucher!)} style={{ ...btn, height: 26, padding: '0 10px', fontSize: 12, background: t.fill, color: t.text }}>
          {copied === o.voucher ? 'Copiado' : 'Copiar'}
        </button>
      </span>
    ) : null
  const tag = (
    <span style={{ alignSelf: 'flex-start', fontSize: 12, color: t.warn, border: `1px solid ${t.warn}`, borderRadius: 999, padding: '2px 8px', background: 'transparent' }}>{RESALE_NOTE}</span>
  )

  const problems = v.problems.map((p) => `${SOURCE_NAMES[p.source]} ${PROBLEM_TEXT[p.kind]}`)
  const noKeys = !v.keys.itad && !v.keys.ggdeals
  const sources = ['da Steam', ...(v.keys.itad ? ['do IsThereAnyDeal'] : [])]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {v.owned.length > 0 && (
        <p role="note" style={{ margin: 0, padding: '10px 14px', borderRadius: 12, background: t.greenSoft, color: t.text, fontSize: 14 }}>
          Já tens este jogo na {list(v.owned.map((p) => PLATFORM_NAMES[p]))}.
        </p>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: 13, color: t.sub }}>
        <span style={{ flex: 1, minWidth: 200 }}>
          {v.fetchedAt !== null ? `Preços para Portugal, atualizados ${fmtAgo(v.fetchedAt)}.` : 'Ainda sem preços guardados.'}
          {problems.length > 0 && ` ${capitalize(list(problems))}: mostro os últimos preços guardados.`}
        </span>
        <button type="button" onClick={refresh} disabled={busy} style={{ ...btn, background: t.fill, color: t.text, opacity: busy ? 0.6 : 1 }}>
          {busy ? 'A atualizar…' : 'Atualizar preços'}
        </button>
      </div>

      {noKeys && (
        <Panel style={{ padding: 16 }}>
          <p style={{ margin: '0 0 10px', fontSize: 14, lineHeight: 1.5 }}>
            Para comparar todas as lojas, com códigos de desconto e lojas de keys, junta as chaves gratuitas do IsThereAnyDeal e do GG.deals em Definições › Preços. Sem elas, mostro só o preço da Steam.
          </p>
          {onOpenSettings && (
            <button type="button" onClick={onOpenSettings} style={{ ...btn, background: t.accentBtn, color: '#fff' }}>Abrir Definições › Preços</button>
          )}
        </Panel>
      )}

      {v.status === 'nao-encontrado' && <Panel><Empty>Não encontrei este jogo nas lojas.</Empty></Panel>}
      {v.status === 'sem-ligacao' && <Panel><Empty>Sem ligação e ainda sem preços guardados para este jogo.</Empty></Panel>}

      {v.cheapest && (
        <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: t.sub }}>Mais barato agora</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>{v.cheapest.shop}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 26, color: t.accentText }}>{fmtPrice(v.cheapest.price, v.cheapest.currency)}</strong>
                {v.cheapest.cut > 0 && <span style={{ fontSize: 13, fontWeight: 700, color: t.green }}>-{v.cheapest.cut}%</span>}
              </span>
              {voucher(v.cheapest)}
              {v.cheapest.kind === 'keys' && tag}
            </div>
            {buy(v.cheapest, v.cheapest.kind === 'keys' ? 'Ver ofertas' : 'Comprar')}
          </div>
          {v.cheapest.kind === 'keys' && v.cheapestOfficial && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: `1px solid ${t.sep}`, fontSize: 14 }}>
              <span style={{ flex: 1 }}>
                Na loja oficial mais barata: <strong>{v.cheapestOfficial.shop}</strong> a {fmtPrice(v.cheapestOfficial.price, v.cheapestOfficial.currency)}
              </span>
              {buy(v.cheapestOfficial)}
            </div>
          )}
          {v.historyLow && (
            <span style={{ fontSize: 13, color: t.sub }}>
              Mínimo histórico: {fmtPrice(v.historyLow.price, v.historyLow.currency)}
              {v.historyLow.shop && ` na ${v.historyLow.shop}`}
              {v.historyLow.at !== null && `, a ${fmtDay(v.historyLow.at)}`}
            </span>
          )}
        </Panel>
      )}

      {v.official.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Lojas oficiais</h3>
          <Panel style={{ padding: '4px 16px' }}>
            <ul aria-label="Lojas oficiais" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {v.official.map((o, i) => (
                <li key={`${o.shop}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '10px 0', borderTop: i ? `1px solid ${t.sep}` : 'none' }}>
                  <span style={{ flex: '1 1 160px', fontSize: 14, fontWeight: 600 }}>{o.shop}</span>
                  <span style={{ flex: '2 1 220px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {priceLine(o)}
                    {voucher(o)}
                  </span>
                  {buy(o)}
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      )}

      {v.keyshop && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Lojas de keys</h3>
          <Panel style={{ padding: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ flex: 1, minWidth: 220, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 14 }}>
                Mais barato: <strong style={{ fontSize: 16 }}>{fmtPrice(v.keyshop.price, v.keyshop.currency)}</strong>
              </span>
              {tag}
            </span>
            <button type="button" onClick={() => open(v.keyshop!)} style={{ ...btn, background: t.fill, color: t.text }}>Ver todas as ofertas</button>
          </Panel>
        </section>
      )}

      <p style={{ margin: 0, fontSize: 12, color: t.sub, lineHeight: 1.5 }}>
        Preços{' '}
        {v.keys.ggdeals
          ? <>{sources.join(', ')} e do <a href="https://gg.deals/" target="_blank" rel="noreferrer" style={{ color: t.accentText }}>GG.deals</a></>
          : list(sources)}. Comprar abre a
        página da loja no browser (a Steam abre na app). A Gambit não ganha nada com as compras.
      </p>
    </div>
  )
}
