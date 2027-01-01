import { useState } from 'react'
import type { CopySaveResult, ChooseSaveFolderResult, RestoreSaveResult, SaveCopyView, SaveProblem, SavesView } from '../../../shared/api'
import { api } from '../data'
import { capitalize, fmtBytes, fmtDay, fmtTime } from '../format'
import { useTheme } from '../theme'
import { Row, Rows, rowButton } from './SettingRows'
import { Empty, Panel, SectionTitle } from './ui'

const PROBLEMS: Record<SaveProblem, string> = {
  grande: 'O save deste jogo é grande demais para guardar (mais de 1 GB).',
  cheio: 'Já não há espaço para cópias novas. Aumenta-o em Definições › Geral.',
  'a-mudar': 'O save estava a mudar durante a cópia. O Ourox tenta outra vez quando voltares a fechar o jogo.',
  'sem-pasta': 'A pasta das cópias não está ligada. Liga o disco onde as guardaste.',
  falhou: 'A última cópia não se fez: o Ourox não conseguiu ler ou guardar o save.'
}
const COPIED: Record<Exclude<CopySaveResult, SaveProblem>, string> = {
  ok: 'Cópia guardada.',
  igual: 'O save está igual à última cópia.',
  'sem-save': 'Este jogo ainda não tem save neste aparelho.',
  aberto: 'Fecha o jogo primeiro.'
}
const RESTORE_ERRORS: Record<Extract<RestoreSaveResult, { ok: false }>['error'], string> = {
  aberto: 'O jogo está aberto ou o save acabou de mudar. Fecha o jogo e tenta outra vez.',
  'sem-copia': 'Essa cópia já não existe.',
  estragada: 'Essa cópia está incompleta, por isso não se mexeu no save. Escolhe outra.',
  'por-ver': 'Não deu para confirmar que o jogo está fechado. Fecha-o e tenta outra vez.',
  'sem-lugar': 'Essa cópia é de um sítio que já não está em uso. Instala o jogo na mesma loja, ou escolhe outra vez a pasta de onde ela veio.',
  'sem-pasta': PROBLEMS['sem-pasta'],
  grande: PROBLEMS.grande,
  falhou: 'Não foi possível repor. O save ficou como estava.'
}
const FOLDER_ERRORS: Record<Extract<ChooseSaveFolderResult, { ok: false }>['error'], string | null> = {
  cancelado: null,
  proibida: 'Essa pasta é de um crack ou de um emulador da Steam. O Ourox não a lê.',
  larga: 'Essa pasta tem muito mais do que o save. Escolhe só a pasta do jogo.',
  ilegivel: 'Não foi possível ler essa pasta.'
}
const KINDS: Record<SaveCopyView['kind'], string> = { sessao: 'Ao fechar o jogo', pedida: 'Guardada por ti', antes: 'O que estava antes de repores' }

const when = (c: SaveCopyView): string => `${capitalize(fmtDay(c.at))}, ${fmtTime(c.at)}`

/** Os saves de um jogo: onde estão, as cópias guardadas e repor. */
export function SavesTab({ gameId, view, reload }: { gameId: number; view: SavesView; reload: () => void }): JSX.Element {
  const t = useTheme()
  const [asking, setAsking] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ text: string; bad?: boolean; undo?: string } | null>(null)

  const run = (work: () => Promise<typeof note>): void => {
    setBusy(true)
    setNote(null)
    void work().then(setNote, () => setNote({ text: 'Não foi possível.', bad: true })).finally(() => { setBusy(false); setAsking(null); reload() })
  }
  const copy = (): void => run(async () => {
    const r = await api().copySave(gameId)
    return r in COPIED ? { text: COPIED[r as keyof typeof COPIED], bad: r === 'aberto' } : { text: PROBLEMS[r as SaveProblem], bad: true }
  })
  const restore = (id: string, undoing = false): void => run(async () => {
    const r = await api().restoreSave(gameId, id)
    if (!r.ok) return { text: RESTORE_ERRORS[r.error], bad: true }
    if (r.same) return { text: 'O save já está igual a esta cópia.' }
    return { text: undoing ? 'Voltou o save que estava.' : 'Save reposto.', undo: undoing ? undefined : r.undo ?? undefined }
  })
  const folder = (how: 'escolher' | 'lista'): void => run(async () => {
    const r = await api().setSaveFolder(gameId, how)
    if (r.ok) return null
    const text = FOLDER_ERRORS[r.error]
    return text ? { text, bad: true } : null
  })

  const where = view.status === 'desconhecido' ? 'Não sei onde este jogo guarda o save. Escolhe a pasta e o Ourox passa a guardar cópias.'
    : view.status === 'sem-save' ? 'Ainda não há save neste aparelho.'
      : view.folders.join(' · ')
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Saves</SectionTitle>
      <Rows>
        <Row title="Onde estão" help={<span style={{ overflowWrap: 'anywhere' }}>{where}</span>}>
          {view.chosen && <button type="button" className="ag-btn" disabled={busy} onClick={() => folder('lista')} style={rowButton(t, 'texto')}>Voltar ao automático</button>}
          <button type="button" className="ag-btn" disabled={busy} onClick={() => folder('escolher')} style={rowButton(t)}>Escolher pasta</button>
          {view.status === 'ok' && <button type="button" className="ag-btn" disabled={busy} onClick={copy} style={rowButton(t, 'principal')}>Guardar cópia agora</button>}
        </Row>
      </Rows>
      {view.problem && !note && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>{PROBLEMS[view.problem]}</p>}
      {note && (
        <p role={note.bad ? 'alert' : 'status'} style={{ margin: 0, fontSize: 13, color: note.bad ? t.warn : t.sub, display: 'flex', alignItems: 'center', gap: 10 }}>
          {note.text}
          {note.undo && <button type="button" className="ag-btn" disabled={busy} onClick={() => restore(note.undo as string, true)} style={rowButton(t)}>Anular</button>}
        </p>
      )}
      {view.copies.length === 0 ? <Panel><Empty>Ainda não há cópias. A primeira faz-se quando fechares o jogo.</Empty></Panel> : (
        <Rows>
          {view.copies.map((c) => (
            <Row
              key={c.id} title={when(c)}
              help={`${KINDS[c.kind]} · ${c.files === 0 ? 'sem save' : `${c.files} ${c.files === 1 ? 'ficheiro' : 'ficheiros'}, ${fmtBytes(c.bytes)}`}`}
              below={asking === c.id && (
                <div role="group" aria-label="Confirmar reposição" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <span style={{ flex: '1 1 260px', fontSize: 13, lineHeight: 1.45, color: t.sub }}>
                    {c.files === 0 ? 'O jogo volta a ficar sem save.' : 'O save atual é trocado por este.'} O atual fica guardado 90 dias, para poderes voltar atrás.
                    {view.cloud && ' Ao abrir o jogo, a loja pode perguntar que save usar: escolhe o deste computador.'}
                  </span>
                  <button type="button" className="ag-btn" disabled={busy} onClick={() => setAsking(null)} style={rowButton(t, 'texto')}>Cancelar</button>
                  <button type="button" className="ag-btn" disabled={busy} onClick={() => restore(c.id)} style={rowButton(t, 'principal')}>{busy ? 'A repor…' : 'Repor este save'}</button>
                </div>
              )}
            >
              {asking !== c.id && <button type="button" className="ag-btn" aria-label={`${c.kind === 'antes' ? 'Anular, voltando a' : 'Repor'} ${when(c)}`} disabled={busy} onClick={() => { setNote(null); setAsking(c.id) }} style={rowButton(t)}>{c.kind === 'antes' ? 'Anular' : 'Repor'}</button>}
            </Row>
          ))}
        </Rows>
      )}
    </section>
  )
}
