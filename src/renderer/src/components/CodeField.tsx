import { useState } from 'react'
import type { CodeError, CodeResult } from '../../../shared/api'
import { applyTheme, isOwnTheme } from '../../../shared/appStyle'
import type { CardSceneKey } from '../../../shared/cosmetics'
import { forgetScenes } from '../cartao/ficheiros'
import { forgetSecrets } from '../cosmeticArt'
import { isPiece } from '../../../shared/pet/unlocks'
import { api } from '../data'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { pedirArte } from '../urso/arte'
import { Row, Rows, rowButton } from './SettingRows'
import { SectionTitle } from './ui'

const CODE_ERROR: Record<CodeError, string> = {
  invalido: 'Este código não existe. Vê se está bem escrito.',
  gasto: 'Este código já foi usado por todas as pessoas a que se destinava.',
  espera: 'Tentaste muitos códigos errados. Espera uma hora.',
  'sem-sessao': 'Liga o Discord primeiro: o que abres fica guardado no teu perfil.',
  falhou: 'Não foi possível confirmar o código. Vê a ligação à internet.'
}
export type Opened = Extract<CodeResult, { ok: true }>
type Note = { ok: boolean; text: string } | null

/** Escrever um código e saber o que abriu. O mesmo no editor do perfil e nas Definições. */
export function CodeField({ onOpen, onTry, opened }: { onOpen: (r: Opened) => void; /** ao confirmar um código, antes da resposta */ onTry?: () => void; /** o que se diz quando abre */ opened: (r: Opened) => string }): JSX.Element {
  const t = useTheme()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const submit = async (): Promise<void> => {
    if (busy || !code.trim()) return
    setBusy(true)
    setNote(null)
    onTry?.()
    const r = await api().useCode(code).catch(() => ({ ok: false as const, error: 'falhou' as const }))
    setBusy(false)
    if (!r.ok) { setNote({ ok: false, text: CODE_ERROR[r.error] }); return }
    forgetSecrets()
    forgetScenes()
    setCode('')
    setNote({ ok: true, text: opened(r) })
    onOpen(r)
  }
  return (
    <>
      <form onSubmit={(e) => { e.preventDefault(); void submit() }} style={{ display: 'flex', gap: 8, width: '100%', minWidth: 0 }}>
        <input type="text" aria-label="Código" value={code} maxLength={40} spellCheck={false} autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase())}
          style={{ flex: 1, minWidth: 0, height: 38, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, letterSpacing: '0.06em' }} />
        <button type="submit" disabled={busy || !code.trim()} style={{ height: 38, padding: '0 16px', borderRadius: rad(12), border: 0, background: t.accentBtn, color: t.onAccent, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer', opacity: busy || !code.trim() ? 0.6 : 1 }}>{busy ? 'A confirmar…' : 'Abrir'}</button>
      </form>
      {note && <p role={note.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 12, color: note.ok ? t.green : t.warn }}>{note.text}</p>}
    </>
  )
}

/** Definições › Geral: usar um código. Uma cena do cartão pode ir logo para o cartão. */
export function CodeSection(): JSX.Element {
  const t = useTheme()
  const [scene, setScene] = useState<Opened | null>(null)
  const [done, setDone] = useState<Note>(null)
  /** muda para o campo voltar limpo, sem a mensagem de ter aberto */
  const [turn, setTurn] = useState(0)
  const [theme, setTheme] = useState<Opened | null>(null)
  const dress = async (): Promise<void> => {
    if (!theme || !isOwnTheme(theme.key)) return
    try {
      const { appearance } = await api().getSettings()
      await api().setAppearance(applyTheme(appearance, theme.key))
      setTheme(null)
      setTurn((n) => n + 1)
      setDone({ ok: true, text: 'Já está na app. Podes mudá-lo em Definições, Aparência.' })
    } catch {
      setDone({ ok: false, text: 'Não foi possível mudar o tema. Tenta outra vez.' })
    }
  }
  const wear = async (): Promise<void> => {
    if (!scene) return
    try {
      const { custom } = await api().getProfile()
      await api().setProfileCustom({ ...custom, cardScene: scene.key as CardSceneKey })
      setScene(null)
      setTurn((n) => n + 1)
      setDone({ ok: true, text: 'Já está no teu cartão. Podes trocá-la em Perfil, Editar perfil, Cartão.' })
    } catch {
      setDone({ ok: false, text: 'Não foi possível mudar o cartão. Tenta outra vez.' })
    }
  }
  return (
    <section id="codigos" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Códigos</SectionTitle>
      <Rows>
        <Row title="Usar um código" help="Abre coisas que não estão à vista, como pets, roupas, temas e cenas do cartão. Precisa do Discord ligado."
          below={<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10, maxWidth: 420 }}>
            <CodeField key={turn} onTry={() => { setDone(null); setScene(null); setTheme(null) }} onOpen={(r) => { setScene(r.scene ? r : null); setTheme(r.theme ? r : null); if (r.theme) pedirArte() }}
              opened={(r) => (r.item && isPiece(r.key) ? `Abriste uma roupa: ${r.name}. Veste-a em No jogo, Vestir o pet, ou no teu perfil.` : r.item ? `Abriste um pet: ${r.name}. Escolhe-o em No jogo, Pet no ecrã, ou no teu perfil.` : r.theme ? `Abriste ${r.name}, um tema para a app.` : r.scene ? `Abriste ${r.name}, uma cena para o teu cartão.` : `Abriste ${r.name}. Escolhe-o em Perfil, Editar perfil, Temas.`)} />
            {scene && <button type="button" className="ag-btn" onClick={() => void wear()} style={rowButton(t, 'principal')}>Pôr no meu cartão</button>}
            {theme && <button type="button" className="ag-btn" onClick={() => void dress()} style={rowButton(t, 'principal')}>Usar este tema</button>}
            {done && <p role={done.ok ? 'status' : 'alert'} style={{ margin: 0, fontSize: 12, color: done.ok ? t.green : t.warn }}>{done.text}</p>}
          </div>} />
      </Rows>
    </section>
  )
}
