import { rad } from '../glass'
import { useEffect, useState, type CSSProperties } from 'react'
import type { OuroxApi, GamePricesView, PriceOffer, StoreGameRef } from '../../../shared/api'
import { api, useData } from '../data'
import { capitalize, fmtAgo, fmtDay, fmtPrice } from '../format'
import { PLATFORM_NAMES, useTheme } from '../theme'
import { Empty, Panel } from './ui'

export const RESALE_NOTE = 'Mercado de revenda: keys de terceiros, sem garantia da editora'

const SOURCE_NAMES = { steam: 'Steam', allkeyshop: 'Allkeyshop', ggdeals: 'GG.deals' } as const
const VIA_LABEL = { allkeyshop: 'Ver na Allkeyshop', ggdeals: 'Ver no GG.deals' } as const
const PROBLEM_TEXT = {
  limite: 'pediu para esperar um pouco',
  chave: 'recusou a chave (troca-a em Definições › Preços e imagens)',
  erro: 'não respondeu'
} as const

const list = (xs: string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`)

/**
 * Separador Comprar: preços nas lojas oficiais e nas lojas de keys. Na página do jogo da biblioteca (gameId)
 * ou na página de um jogo da Loja (store).
 */
export function BuyTab({ gameId, store, onOpenSettings }: { gameId?: number; store?: StoreGameRef; onOpenSettings?: () => void }): JSX.Element {
  const t = useTheme()
  const key = store ? `loja:${store.appId}` : `jogo:${gameId}`
  const fetchPrices = (a: OuroxApi, refresh?: boolean): Promise<GamePricesView | null> =>
    store ? a.getStorePrices(store, refresh) : gameId !== undefined ? a.getGamePrices(gameId, refresh) : Promise.resolve(null)
  const loaded = useData((a) => fetchPrices(a).then((v) => ({ v })), [key], undefined, ['loja'])
  const [fresh, setFresh] = useState<GamePricesView | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  useEffect(() => { setFresh(null); setCopied(null) }, [key])

  if (loaded.data === null && !loaded.error) return <Panel><Empty>A procurar preços…</Empty></Panel>
  if (loaded.error) return <Panel><Empty>Não foi possível ler os preços. Tenta mais tarde.</Empty></Panel>
  const v = fresh ?? loaded.data?.v ?? null
  if (!v) return <Panel><Empty>Os preços não estão disponíveis nesta versão.</Empty></Panel>

  const open = (o: { url: string }): void => {
    const call = store ? api().openStoreOffer(store, o.url) : gameId !== undefined ? api().openPriceOffer(gameId, o.url) : null
    void call?.catch(() => undefined)
  }
  const refresh = (): void => {
    if (busy) return
    setBusy(true)
    fetchPrices(api(), true).then((r) => r && setFresh(r), () => undefined).finally(() => setBusy(false))
  }
  const copy = (code: string): void => {
    void navigator.clipboard?.writeText(code).then(() => setCopied(code), () => undefined)
  }

  // colunas fixas: loja, preço e botão alinham de linha para linha
  const row: CSSProperties = { display: 'grid', gridTemplateColumns: 'minmax(140px, 1fr) minmax(160px, 1.2fr) 170px', alignItems: 'center', gap: 12, padding: '10px 0' }
  const btn: CSSProperties = { height: 34, padding: '0 16px', border: 0, borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }
  // sem endereço direto da loja, o botão leva à página do comparador, onde estão os links de cada loja
  const buy = (o: PriceOffer): JSX.Element => {
    const label = o.via ? VIA_LABEL[o.via] : 'Comprar'
    return (
      <button type="button" aria-label={`${label}: ${o.shop}`} onClick={() => open(o)} style={{ ...btn, background: t.accentBtn, color: t.onAccent }}>{label}</button>
    )
  }
  const details = (o: PriceOffer): JSX.Element | null => {
    const bits = [o.edition, o.region ? `ativa em ${o.region}` : null].filter(Boolean)
    return bits.length ? <span style={{ fontSize: 12, color: t.sub }}>{bits.join(' · ')}</span> : null
  }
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
    <span style={{ alignSelf: 'flex-start', fontSize: 12, color: t.warn, border: `1px solid ${t.warn}`, borderRadius: rad(999), padding: '2px 8px', background: 'transparent' }}>{RESALE_NOTE}</span>
  )

  const problems = v.problems.map((p) => `${SOURCE_NAMES[p.source]} ${PROBLEM_TEXT[p.kind]}`)
  const sourceLink = (href: string, label: string): JSX.Element => <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  const lowText = (l: NonNullable<GamePricesView['historyLow']>): string =>
    `${fmtPrice(l.price, l.currency)}${l.shop ? ` na ${l.shop}` : ''}${l.at !== null ? `, a ${fmtDay(l.at)}` : ''}`

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {v.owned.length > 0 && (
        <p role="note" style={{ margin: 0, padding: '10px 14px', borderRadius: rad(12), background: t.greenSoft, color: t.text, fontSize: 14 }}>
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

      {v.status === 'nao-encontrado' && <Panel><Empty>Não encontrei este jogo nas lojas.</Empty></Panel>}
      {v.status === 'sem-ligacao' && <Panel><Empty>Sem ligação e ainda sem preços guardados para este jogo.</Empty></Panel>}

      {v.cheapest && (
        <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', color: t.sub }}>Mais barato agora</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{v.cheapest.shop}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 24, color: t.accentText }}>{fmtPrice(v.cheapest.price, v.cheapest.currency)}</strong>
                {v.cheapest.cut > 0 && <span style={{ fontSize: 13, fontWeight: 700, color: t.green }}>-{v.cheapest.cut}%</span>}
              </span>
              {details(v.cheapest)}
              {voucher(v.cheapest)}
              {v.cheapest.kind === 'keys' && tag}
            </div>
            {buy(v.cheapest)}
          </div>
          {v.cheapest.kind === 'keys' && v.cheapestOfficial && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', paddingTop: 10, borderTop: `1px solid ${t.sep}`, fontSize: 14 }}>
              <span style={{ flex: 1 }}>
                Na loja oficial mais barata: <strong>{v.cheapestOfficial.shop}</strong> a {fmtPrice(v.cheapestOfficial.price, v.cheapestOfficial.currency)}
              </span>
              {buy(v.cheapestOfficial)}
            </div>
          )}
          {(v.historyLow || v.historyLowKeys) && (
            <span style={{ fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
              Mínimo histórico:{' '}
              {[v.historyLow && `lojas oficiais ${lowText(v.historyLow)}`, v.historyLowKeys && `lojas de keys ${lowText(v.historyLowKeys)}`].filter(Boolean).join('; ')}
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
                <li key={`${o.shop}-${i}`} style={{ ...row, borderTop: i ? `1px solid ${t.sep}` : 'none' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{o.shop}</span>
                    {details(o)}
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    {priceLine(o)}
                    {voucher(o)}
                  </span>
                  <span style={{ justifySelf: 'end' }}>{buy(o)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </section>
      )}

      {v.keyshops.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Lojas de keys</h3>
          <Panel style={{ padding: '4px 16px 14px' }}>
            <ul aria-label="Lojas de keys" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {v.keyshops.map((o, i) => (
                <li key={`${o.shop}-${i}`} style={{ ...row, borderTop: i ? `1px solid ${t.sep}` : 'none' }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{o.shop}</span>
                    {details(o)}
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                    {priceLine(o)}
                    {voucher(o)}
                  </span>
                  <span style={{ justifySelf: 'end' }}>{o.via === 'ggdeals' && buy(o)}</span>
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 10, borderTop: `1px solid ${t.sep}` }}>
              <span style={{ flex: 1, minWidth: 220 }}>{tag}</span>
              {v.allkeyshopUrl && (
                <button type="button" onClick={() => open({ url: v.allkeyshopUrl! })} style={{ ...btn, background: t.fill, color: t.text }}>Ver todas na Allkeyshop</button>
              )}
            </div>
          </Panel>
        </section>
      )}

      <p style={{ margin: 0, fontSize: 12, color: t.sub, lineHeight: 1.5 }}>
        Preços da Steam, da {sourceLink('https://www.allkeyshop.com/', 'Allkeyshop')}
        {v.keys.ggdeals ? <> e do {sourceLink('https://gg.deals/', 'GG.deals')}</> : null}. Nas lojas de keys o preço pode não incluir a taxa de pagamento.
        Comprar abre a página da loja no browser (a Steam abre na app); nas outras lojas abre a Allkeyshop, com o link de cada loja.
        O Ourox não ganha nada com as compras.
        {!v.keys.ggdeals && onOpenSettings && (
          <>
            {' '}Para uma segunda opinião, junta a chave gratuita do GG.deals em{' '}
            <button type="button" onClick={onOpenSettings} style={{ padding: 0, border: 0, background: 'none', color: t.accentText, font: 'inherit', cursor: 'pointer' }}>Definições › Preços e imagens</button>.
          </>
        )}
      </p>
    </div>
  )
}
