import { useState, type ReactNode } from 'react'
import type { PriceSourceId, SetPriceKeyResult } from '../../../shared/api'
import { api } from '../data'
import { useTheme } from '../theme'
import { Panel, SectionTitle } from '../components/ui'

const NAMES: Record<PriceSourceId, string> = { itad: 'IsThereAnyDeal', ggdeals: 'GG.deals' }

type Failure = Extract<SetPriceKeyResult, { ok: false }>['error']
const ERRORS: Record<Failure | 'erro', (name: string) => string> = {
  formato: () => 'A chave parece incompleta: confirma que a copiaste toda.',
  cifra: () => 'O Windows não permitiu guardar a chave de forma segura.',
  invalida: (n) => `O ${n} recusou esta chave. Confirma que a copiaste completa e que é a tua.`,
  erro: () => 'Algo correu mal. Tenta outra vez.'
}

function KeyCard({ source, saved, steps }: { source: PriceSourceId; saved: boolean; steps: ReactNode[] }): JSX.Element {
  const t = useTheme()
  const name = NAMES[source]
  const [value, setValue] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const showForm = !saved || editing

  async function save(): Promise<void> {
    if (busy || !value.trim()) return
    setBusy(true)
    let r: SetPriceKeyResult | { ok: false; error: 'erro' }
    try {
      r = await api().setPriceKey(source, value.trim())
    } catch {
      r = { ok: false, error: 'erro' }
    }
    setBusy(false)
    setValue('')
    setShown(false)
    if (r.ok) {
      setEditing(false)
      setNote({ ok: true, text: r.checked ? 'Chave guardada e confirmada.' : 'Chave guardada. Não consegui confirmá-la agora; volto a tentar quando abrires o separador Comprar.' })
    } else {
      setNote({ ok: false, text: ERRORS[r.error](name) })
    }
  }

  const btn = { height: 34, padding: '0 14px', border: 0, borderRadius: 10, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
  return (
    <Panel style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{name}</h3>
      <ol style={{ margin: 0, paddingLeft: 22, fontSize: 14, lineHeight: 1.7 }}>
        {steps.map((s, i) => <li key={i}>{s}</li>)}
      </ol>
      {saved && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: t.green }}>Chave guardada neste PC</span>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} style={{ ...btn, height: 28, fontSize: 12, background: t.fill, color: t.text }}>Trocar chave</button>
          )}
          <button
            type="button" aria-label={`Tirar a chave do ${name}`}
            onClick={() => { setNote(null); setEditing(false); void api().clearPriceKey(source).catch(() => undefined) }}
            style={{ ...btn, height: 28, fontSize: 12, background: 'transparent', border: `1px solid ${t.edge}`, color: t.text }}
          >
            Tirar chave
          </button>
        </div>
      )}
      {showForm && (
        <form onSubmit={(e) => { e.preventDefault(); void save() }} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub }}>
            Chave do {name}
            <input
              type={shown ? 'text' : 'password'} value={value} onChange={(e) => setValue(e.target.value)}
              autoComplete="off" spellCheck={false} disabled={busy}
              style={{ width: 300, maxWidth: '100%', height: 34, boxSizing: 'border-box', padding: '0 12px', borderRadius: 10, border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 14 }}
            />
          </label>
          <button type="button" onClick={() => setShown((s) => !s)} style={{ ...btn, background: t.fill, color: t.text }}>{shown ? 'Esconder' : 'Mostrar'}</button>
          <button type="submit" aria-label={`Guardar a chave do ${name}`} disabled={busy || !value.trim()} style={{ ...btn, background: t.accentBtn, color: '#fff', opacity: busy || !value.trim() ? 0.5 : 1 }}>
            {busy ? 'A confirmar…' : 'Guardar'}
          </button>
        </form>
      )}
      {note && <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: note.ok ? t.green : t.warn }}>{note.text}</p>}
    </Panel>
  )
}

/** Definições › Preços: chaves gratuitas das fontes do separador Comprar, guardadas cifradas só neste PC. */
export function PriceKeysSection({ keys }: { keys: Record<PriceSourceId, boolean> }): JSX.Element {
  const t = useTheme()
  const link = (href: string, label: string): ReactNode => <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  return (
    <section id="precos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Preços</SectionTitle>
      <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
        O separador Comprar de cada jogo compara os preços para Portugal. O preço da Steam aparece sempre. Com estas duas chaves gratuitas
        aparecem também as outras lojas oficiais, os códigos de desconto, o mínimo histórico e as lojas de keys. As chaves ficam cifradas só neste PC.
      </p>
      <KeyCard
        source="itad" saved={keys.itad}
        steps={[
          <>Cria uma conta em {link('https://isthereanydeal.com/', 'isthereanydeal.com')} e confirma o email.</>,
          <>No menu da tua conta, abre a área de apps para programadores e regista uma app com um nome à tua escolha, por exemplo "Gambit pessoal" ({link('https://docs.isthereanydeal.com/', 'ajuda do IsThereAnyDeal')}).</>,
          <>Copia a "API key" dessa app e cola-a aqui em baixo.</>,
          <>É grátis. A chave é pessoal: cada amigo regista a sua.</>
        ]}
      />
      <KeyCard
        source="ggdeals" saved={keys.ggdeals}
        steps={[
          <>Cria uma conta em {link('https://gg.deals/', 'gg.deals')}.</>,
          <>Abre {link('https://gg.deals/api/', 'gg.deals/api')} e carrega em "Get your API key". A chave fica nas definições da tua conta.</>,
          <>Copia a chave e cola-a aqui em baixo.</>,
          <>É grátis para uso pessoal. É daqui que vêm os preços das lojas de keys.</>
        ]}
      />
    </section>
  )
}
