import { rad } from '../glass'
import { useState, type ReactNode } from 'react'
import type { PriceSourceId, SetPriceKeyResult } from '../../../shared/api'
import { api } from '../data'
import { useTheme } from '../theme'
import { Panel, SectionTitle } from '../components/ui'

const NAMES: Record<PriceSourceId, string> = { ggdeals: 'GG.deals' }

type Failure = Extract<SetPriceKeyResult, { ok: false }>['error']
const ERRORS: Record<Failure | 'erro', (name: string, art: string) => string> = {
  formato: () => 'A chave parece incompleta: confirma que a copiaste toda.',
  cifra: () => 'O Windows não permitiu guardar a chave de forma segura.',
  invalida: (n, art) => `${art.toUpperCase()} ${n} recusou esta chave. Confirma que a copiaste completa e que é a tua.`,
  erro: () => 'Algo correu mal. Tenta outra vez.'
}

/** Uma chave gratuita de um serviço, guardada cifrada só neste PC: passos para a obter, guardar, trocar e tirar. */
export function KeyCard({ name, feminine = false, saved, steps, onSave, onClear, uncheckedNote }: {
  name: string; saved: boolean; steps: ReactNode[]
  /** "a SteamGridDB", "o GG.deals" */
  feminine?: boolean
  onSave: (key: string) => Promise<SetPriceKeyResult>
  onClear: () => Promise<void>
  /** o que dizer quando a chave ficou guardada mas não deu para a confirmar */
  uncheckedNote: string
}): JSX.Element {
  const t = useTheme()
  const art = feminine ? 'a' : 'o'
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
      r = await onSave(value.trim())
    } catch {
      r = { ok: false, error: 'erro' }
    }
    setBusy(false)
    setValue('')
    setShown(false)
    if (r.ok) {
      setEditing(false)
      setNote({ ok: true, text: r.checked ? 'Chave guardada e confirmada.' : uncheckedNote })
    } else {
      setNote({ ok: false, text: ERRORS[r.error](name, art) })
    }
  }

  const btn = { height: 36, padding: '0 14px', border: 0, borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
  return (
    <Panel style={{ padding: 18, borderRadius: rad(16), display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{name}</h3>
      {/* com a chave guardada, os passos só voltam para a trocar */}
      {showForm && (
        <ol style={{ margin: 0, paddingLeft: 22, fontSize: 13, lineHeight: 1.7 }}>
          {steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
      )}
      {saved && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: t.green }}>Chave guardada neste PC</span>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} style={{ ...btn, height: 32, background: t.fill, color: t.text }}>Trocar chave</button>
          )}
          <button
            type="button" aria-label={`Tirar a chave d${art} ${name}`}
            onClick={() => { setNote(null); setEditing(false); void onClear().catch(() => undefined) }}
            style={{ ...btn, height: 32, background: 'transparent', border: `1px solid ${t.edge}`, color: t.text }}
          >
            Tirar chave
          </button>
        </div>
      )}
      {showForm && (
        <form onSubmit={(e) => { e.preventDefault(); void save() }} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub }}>
            Chave d{art} {name}
            <input
              type={shown ? 'text' : 'password'} value={value} onChange={(e) => setValue(e.target.value)}
              autoComplete="off" spellCheck={false} disabled={busy}
              style={{ width: 300, maxWidth: '100%', height: 36, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 14 }}
            />
          </label>
          <button type="button" onClick={() => setShown((s) => !s)} style={{ ...btn, background: t.fill, color: t.text }}>{shown ? 'Esconder' : 'Mostrar'}</button>
          <button type="submit" aria-label={`Guardar a chave d${art} ${name}`} disabled={busy || !value.trim()} style={{ ...btn, background: t.accentBtn, color: t.onAccent, opacity: busy || !value.trim() ? 0.5 : 1 }}>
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
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        O separador Comprar de cada jogo compara os preços para Portugal. A Steam e a {link('https://www.allkeyshop.com/', 'Allkeyshop')} funcionam sem chave:
        a Allkeyshop dá as lojas oficiais e as lojas de keys, loja a loja, com códigos de desconto e mínimos históricos. A chave gratuita do GG.deals
        é opcional e junta uma segunda opinião. Fica cifrada só neste PC.
      </p>
      <KeyCard
        name={NAMES.ggdeals} saved={keys.ggdeals}
        onSave={(k) => api().setPriceKey('ggdeals', k)} onClear={() => api().clearPriceKey('ggdeals')}
        uncheckedNote="Chave guardada. Não consegui confirmá-la agora; volto a tentar quando abrires o separador Comprar."
        steps={[
          <>Cria uma conta em {link('https://gg.deals/', 'gg.deals')}.</>,
          <>Abre {link('https://gg.deals/api/', 'gg.deals/api')} e carrega em "Get your API key". A chave fica nas definições da tua conta.</>,
          <>Copia a chave e cola-a aqui em baixo.</>,
          <>É grátis para uso pessoal.</>
        ]}
      />
    </section>
  )
}

/** Definições › Imagens dos jogos: a chave gratuita da SteamGridDB, para os jogos que a Steam não tem (World of Warcraft…). */
export function ImageKeySection({ saved }: { saved: boolean }): JSX.Element {
  const t = useTheme()
  const link = (href: string, label: string): ReactNode => <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  return (
    <section id="imagens" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Imagens dos jogos</SectionTitle>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Os jogos sem imagem vão buscá-la à Steam quando também lá estão. Para os outros (World of Warcraft e outros da Battle.net,
        jogos antigos ou sem loja), a chave gratuita da {link('https://www.steamgriddb.com/', 'SteamGridDB')} junta as imagens feitas
        pela comunidade. Fica cifrada só neste PC. Em qualquer jogo podes sempre escolher outra imagem em "Mudar imagem".
      </p>
      <KeyCard
        name="SteamGridDB" feminine saved={saved}
        onSave={(k) => api().setImageKey(k)} onClear={() => api().clearImageKey()}
        uncheckedNote="Chave guardada. Não consegui confirmá-la agora; as imagens aparecem quando a SteamGridDB responder."
        steps={[
          <>Entra em {link('https://www.steamgriddb.com/', 'steamgriddb.com')} com a tua conta da Steam (canto de cima, "Login").</>,
          <>Abre {link('https://www.steamgriddb.com/profile/preferences/api', 'Preferências › API')} e carrega em "Generate API Key".</>,
          <>Copia a chave e cola-a aqui em baixo. Os jogos sem imagem são procurados logo a seguir.</>,
          <>É grátis.</>
        ]}
      />
    </section>
  )
}
