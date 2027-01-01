import { useEffect, useRef, useState } from 'react'
import type { OwnerCode, OwnerPanel as Panel } from '../../../shared/api'
import { PET_IDS, PETS } from '../../../shared/pet/settings'
import { ITEMS, petKey } from '../../../shared/pet/unlocks'
import { api } from '../data'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { Dropdown, Row, Rows, rowButton } from './SettingRows'
import { SectionTitle } from './ui'

const GIFTS = PET_IDS.filter((id) => ITEMS[petKey(id)].by !== 'livre').map((id) => ({ key: petKey(id) as string, name: `Pet ${PETS[id].name}`, max: null as number | null, people: 0 }))
const people = (n: number): string => (n === 1 ? '1 pessoa' : `${n} pessoas`)
const errorText = (e: unknown, other: string): string => (e instanceof Error && e.message ? e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, '') : other)

function CodeRow({ code, name, onCancel }: { code: OwnerCode; name: string; onCancel: () => Promise<void> }): JSX.Element {
  const t = useTheme()
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  return (
    <Row
      title={name} dim={code.cancelled}
      help={`${code.cancelled ? 'Cancelado' : `Usado por ${code.used} de ${people(code.max)}`} · ${new Date(code.createdAt).toLocaleDateString('pt-PT')}${ask && code.used > 0 ? '. Quem o abriu com este código deixa de o ter.' : ''}`}
    >
      {!code.cancelled && (ask
        ? <span style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ag-btn" disabled={busy} style={rowButton(t, 'principal')} onClick={() => { setBusy(true); void onCancel().finally(() => { setBusy(false); setAsk(false) }) }}>Cancelar o código</button>
            <button type="button" className="ag-btn" disabled={busy} style={rowButton(t, 'texto')} onClick={() => setAsk(false)}>Voltar</button>
          </span>
        : <button type="button" className="ag-btn" style={rowButton(t)} onClick={() => setAsk(true)}>Cancelar</button>)}
    </Row>
  )
}

/** Definições › Discord: criar e cancelar os códigos dos temas fechados. O servidor só o mostra ao dono. */
export function OwnerPanel({ connected }: { connected: boolean }): JSX.Element | null {
  const t = useTheme()
  const [panel, setPanel] = useState<Panel | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [max, setMax] = useState(1)
  const [busy, setBusy] = useState(false)
  const [made, setMade] = useState<{ code: string; copied: boolean } | null>(null)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const file = useRef<HTMLInputElement>(null)
  const load = (): Promise<void> => api().getOwnerPanel().then(setPanel, () => undefined)
  useEffect(() => { if (connected) void load(); else setPanel(null) }, [connected])
  if (!panel) return null
  // os pets também se dão com código; não têm ficheiro nem limite de pessoas
  const sets = [...panel.sets, ...GIFTS]
  const set = sets.find((s) => s.key === chosen) ?? sets[0]
  const limit = set.max ?? 1000
  const run = async (work: () => Promise<void>, failed: string): Promise<void> => {
    setBusy(true)
    setNote(null)
    try { await work() } catch (e) { setNote({ ok: false, text: errorText(e, failed) }) }
    await load()
    setBusy(false)
  }
  const create = (): Promise<void> => run(async () => { setMade({ code: await api().createCode(set.key, Math.min(max, limit)), copied: false }) }, 'O código não foi criado.')
  const upload = (f: File | undefined): void => {
    if (f) void run(async () => { await api().uploadSecretSet(await f.text()); setNote({ ok: true, text: 'Tema carregado.' }) }, 'O tema não seguiu.')
  }
  return (
    <section id="codigos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Códigos</SectionTitle>
      <Rows>
        <Row title="Temas fechados" help={panel.sets.length === 0 ? 'Ainda não há nenhum. Carrega o ficheiro do tema para poderes criar códigos.' : panel.sets.map((s) => `${s.name}: ${people(s.people)}${s.max === null ? '' : ` de ${s.max}`}`).join(' · ')}>
          <input ref={file} type="file" accept=".json,application/json" aria-label="Ficheiro do tema" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
          <button type="button" className="ag-btn" disabled={busy} style={rowButton(t)} onClick={() => file.current?.click()}>Carregar tema</button>
        </Row>
        {set && (
          <Row title="Criar um código" help={set.max === null ? 'Escolhe o tema ou o pet, e quantas pessoas podem usar este código.' : `${set.name} só aceita ${people(set.max)} ao todo, seja qual for o código.`}>
            <Dropdown label="O que abre" value={set.key} options={sets.map((s) => ({ value: s.key, label: s.name }))} onChange={setChosen} width={170} />
            <input type="number" aria-label="Quantas pessoas" min={1} max={limit} value={Math.min(max, limit)} disabled={limit === 1} onChange={(e) => setMax(Math.max(1, Math.min(limit, Math.floor(Number(e.target.value)) || 1)))}
              style={{ width: 64, height: 34, boxSizing: 'border-box', padding: '0 8px', borderRadius: rad(10), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }} />
            <button type="button" className="ag-btn" disabled={busy} style={rowButton(t, 'principal')} onClick={() => void create()}>Criar</button>
          </Row>
        )}
        {made && (
          <Row title={<span data-testid="codigo-novo" style={{ fontFamily: 'ui-monospace, Consolas, monospace', letterSpacing: '0.08em', userSelect: 'text' }}>{made.code}</span>} help="Guarda-o agora: não volta a aparecer.">
            <button type="button" className="ag-btn" style={rowButton(t)} onClick={() => void navigator.clipboard.writeText(made.code).then(() => setMade({ ...made, copied: true }), () => undefined)}>{made.copied ? 'Copiado' : 'Copiar'}</button>
          </Row>
        )}
        {[...panel.codes].reverse().map((c) => (
          <CodeRow key={c.id} code={c} name={sets.find((s) => s.key === c.set)?.name ?? c.set} onCancel={() => run(() => api().cancelCode(c.id), 'O código não foi cancelado.')} />
        ))}
      </Rows>
      {note && <p role={note.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 13, color: note.ok ? t.green : t.warn }}>{note.text}</p>}
    </section>
  )
}
