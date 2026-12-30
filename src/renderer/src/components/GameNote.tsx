import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { GameNote } from '../../../shared/api'
import { NOTE_MAX, cleanNote } from '../../../shared/notes'
import { api, useData } from '../data'
import { fmtDay } from '../format'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { rowButton } from './SettingRows'
import { Panel } from './ui'

/** A nota "Onde fiquei" de um jogo; null se não tem. */
export function useNote(gameId: number | null): GameNote | null {
  const { data } = useData((a) => a.getGameNotes(), [], 'notes', ['notas'])
  return gameId === null ? null : data?.[gameId] ?? null
}

/** A nota, para ler por cima da arte ou num painel. As medidas seguem `size`, para servir a janela e o Big Picture. */
export function NoteLine({ gameId, size = 14, color = 'currentColor', lines = 2, style }: { gameId: number | null; size?: number | string; color?: string; lines?: number; style?: CSSProperties }): JSX.Element | null {
  const note = useNote(gameId)
  if (!note) return null
  return (
    <div className="ag-nota" data-testid="game-note" style={{ fontSize: size, borderLeft: `.2em solid ${color}`, paddingLeft: '.75em', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', textAlign: 'left', ...style }}>
      <div style={{ fontSize: '.85em', fontWeight: 700, lineHeight: 1.35, color }}>Onde ficaste · {fmtDay(note.at)}</div>
      <div style={{ lineHeight: 1.35, overflowWrap: 'anywhere', display: '-webkit-box', WebkitLineClamp: lines, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{note.text}</div>
    </div>
  )
}

/**
 * O campo onde se escreve. O que ficou por guardar guarda-se ao sair (fechar o resumo, mudar de ecrã);
 * só Cancelar ou Esc o deitam fora.
 */
export function NoteField({ gameId, start = '', focus = false, onSaved, onCancel, onPress }: {
  gameId: number; start?: string; focus?: boolean; onSaved: () => void; onCancel?: () => void
  /** carregar no campo (na Steam Deck, abre o teclado) */
  onPress?: () => void
}): JSX.Element {
  const t = useTheme()
  const [text, setText] = useState(start)
  const [state, setState] = useState<'' | 'a-guardar' | 'erro'>('')
  const input = useRef<HTMLInputElement>(null)
  const draft = useRef(start)
  const kept = useRef(start)
  useEffect(() => { if (focus) input.current?.focus({ preventScroll: true }) }, [focus])
  useEffect(() => () => {
    if (cleanNote(draft.current) !== cleanNote(kept.current)) void api().setGameNote(gameId, draft.current).catch(() => undefined)
  }, [gameId])
  const write = (v: string): void => { draft.current = v; setText(v) }
  const cancel = (): void => { write(start); onCancel?.() }
  const save = (): void => {
    if (state === 'a-guardar') return
    const sent = draft.current
    // vazio e nunca houve nota: não há nada para guardar
    if (cleanNote(sent) === cleanNote(start)) { onCancel?.(); return }
    const before = kept.current
    kept.current = sent
    setState('a-guardar')
    api().setGameNote(gameId, sent).then(() => { setState(''); onSaved() }, () => { kept.current = before; setState('erro') })
  }
  const left = NOTE_MAX - [...text].length
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input
        ref={input} type="text" value={text} aria-label="Onde ficaste?" placeholder="Ex.: falta a chave da torre" autoComplete="off"
        onClick={onPress}
        onChange={(e) => write([...e.target.value].slice(0, NOTE_MAX).join(''))}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Enter') { e.preventDefault(); save() }
          else if (e.key === 'Escape') { e.preventDefault(); cancel(); input.current?.blur() }
        }}
        style={{ width: '100%', boxSizing: 'border-box', height: 40, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>
        <span role={state === 'erro' ? 'alert' : undefined} style={{ flex: 1, minWidth: 0, fontSize: 12, color: state === 'erro' ? t.warn : t.sub }}>
          {state === 'erro' ? 'Não foi possível guardar. Tenta outra vez.' : text === '' ? 'Só tu vês esta nota.' : `${left} ${left === 1 ? 'letra' : 'letras'} por usar`}
        </span>
        {onCancel && <button type="button" className="ag-btn" data-cancelar="" onClick={cancel} style={rowButton(t)}>Cancelar</button>}
        {(onCancel || text !== '') && <button type="button" className="ag-btn" disabled={state === 'a-guardar'} onClick={save} style={rowButton(t, 'principal')}>Guardar</button>}
      </div>
    </div>
  )
}

/** Na página do jogo: ler, escrever, mudar e apagar, mesmo sem ter jogado. */
export function NotePanel({ gameId }: { gameId: number }): JSX.Element {
  const t = useTheme()
  const note = useNote(gameId)
  const [writing, setWriting] = useState(false)
  const [error, setError] = useState(false)
  const remove = (): void => { setError(false); void api().setGameNote(gameId, '').catch(() => setError(true)) }
  return (
    <section aria-label="Onde fiquei">
      <Panel>
        <div style={{ padding: '14px 18px' }}>
          {writing
            ? <NoteField gameId={gameId} start={note?.text ?? ''} focus onSaved={() => setWriting(false)} onCancel={() => setWriting(false)} />
            : (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px 12px' }}>
                {note
                  ? <NoteLine gameId={gameId} size={15} color={t.accentText} lines={3} style={{ flex: '1 1 260px' }} />
                  : <span style={{ flex: '1 1 260px', fontSize: 14, color: t.sub }}>Deixa uma frase sobre o ponto em que ficaste. Aparece quando voltares.</span>}
                {error && <span role="alert" style={{ fontSize: 13, color: t.warn }}>Não foi possível apagar.</span>}
                {note && <button type="button" className="ag-btn" onClick={remove} style={rowButton(t)}>Apagar nota</button>}
                <button type="button" className="ag-btn" onClick={() => { setError(false); setWriting(true) }} style={rowButton(t)}>{note ? 'Mudar nota' : 'Escrever nota'}</button>
              </div>
            )}
        </div>
      </Panel>
    </section>
  )
}
