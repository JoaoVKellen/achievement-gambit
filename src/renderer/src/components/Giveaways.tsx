import { useEffect, useState } from 'react'
import type { CatalogMatch, Giveaway, GiveawayStore } from '../../../shared/api'
import { api, useData } from '../data'
import { glass } from '../glass'
import { useTheme } from '../theme'
import { Empty, SectionTitle } from './ui'

export const GIVEAWAY_STORE_NAMES: Record<GiveawayStore, string> = {
  epic: 'Epic Games', steam: 'Steam', gog: 'GOG', ubisoft: 'Ubisoft', itch: 'itch.io', battlenet: 'Battle.net', ea: 'EA', prime: 'Prime Gaming', outra: 'Outra loja'
}

const fmtEnd = (endsAt: number | null, nowSec: number): string => {
  if (endsAt === null) return 'Sem data de fim'
  const left = endsAt - nowSec
  if (left < 24 * 3600) return `Acaba em ${Math.max(1, Math.round(left / 3600))} h`
  return `Até ${new Date(endsAt * 1000).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' })}`
}

function GiveawayCard({ g, nowSec }: { g: Giveaway; nowSec: number }): JSX.Element {
  const t = useTheme()
  const [err, setErr] = useState(false)
  return (
    <article className="ag-lift" style={{ display: 'flex', flexDirection: 'column', borderRadius: 20, overflow: 'hidden', ...glass(t, false, false) }}>
      <div style={{ position: 'relative', aspectRatio: '16 / 9', background: t.fill }}>
        {g.imageUrl && <img src={g.imageUrl} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
        <span style={{ position: 'absolute', top: 10, left: 10, padding: '4px 10px', borderRadius: 999, background: 'rgba(18,20,26,0.6)', color: '#fff', fontSize: 11, fontWeight: 700 }}>{GIVEAWAY_STORE_NAMES[g.store]}</span>
      </div>
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
        <span style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>{g.title}</span>
        <span style={{ fontSize: 13, color: t.sub }}>
          {fmtEnd(g.endsAt, nowSec)}{g.worth !== null ? ` · valia ${g.worth.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $` : ''}
        </span>
        <span style={{ flex: 1 }} />
        <button
          type="button" className="ag-btn" onClick={() => void api().openGiveaway(g.id).then(() => setErr(false), () => setErr(true))}
          style={{ height: 36, border: 0, borderRadius: 999, background: t.accentBtn, color: '#fff', font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
        >
          Obter na {GIVEAWAY_STORE_NAMES[g.store]} ↗
        </button>
        {err && <span role="status" style={{ fontSize: 12, color: t.warn }}>Não foi possível abrir a oferta.</span>}
      </div>
    </article>
  )
}

/** Loja › Grátis para ficar: jogos de PC oferecidos por tempo limitado; ficam teus depois de os resgatares. */
export function Giveaways(): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getGiveaways(), [])
  const nowSec = Math.floor(Date.now() / 1000)
  return (
    <section aria-label="Grátis para ficar" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
        Jogos oferecidos pelas lojas por tempo limitado. Resgatas na loja e ficam na tua conta para sempre. A lista vem da GamerPower e atualiza de hora a hora.
      </p>
      {data?.problem && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>A lista de ofertas não respondeu. {data.items.length > 0 ? 'Mostramos a última que lemos.' : 'Tenta daqui a pouco.'}</p>}
      {!data ? null : data.items.length === 0 ? (
        !data.problem && <Empty>Não há jogos grátis para ficar neste momento.</Empty>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 16 }}>
          {data.items.map((g) => <GiveawayCard key={g.id} g={g} nowSec={nowSec} />)}
        </div>
      )}
    </section>
  )
}

/** Pesquisa: jogos do catálogo da Allkeyshop que as lojas da pesquisa não trazem (exclusivos da Epic, EA, Ubisoft…). */
export function CatalogMatches({ term }: { term: string }): JSX.Element | null {
  const t = useTheme()
  const [items, setItems] = useState<CatalogMatch[]>([])
  useEffect(() => {
    let live = true
    if (!term) { setItems([]); return }
    void api().searchCatalog(term).then((r) => { if (live) setItems(r) }, () => undefined)
    return () => { live = false }
  }, [term])
  if (items.length === 0) return null
  return (
    <section aria-label="Mais jogos com este nome" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <SectionTitle>Mais jogos com este nome</SectionTitle>
      <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Do catálogo da Allkeyshop, com jogos de todas as lojas. Abre a comparação de preços.</p>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {items.map((m) => (
          <a key={m.url} href={m.url} target="_blank" rel="noreferrer" className="ag-chip"
            style={{ display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 999, color: t.text, textDecoration: 'none', fontSize: 13, fontWeight: 600, ...glass(t) }}>
            {m.name} ↗
          </a>
        ))}
      </div>
    </section>
  )
}
