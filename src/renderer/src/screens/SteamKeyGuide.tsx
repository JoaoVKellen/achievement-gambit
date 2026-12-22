import { rad } from '../glass'
import { useState, type ReactNode } from 'react'
import type { SetSteamKeyResult } from '../../../shared/api'
import { api } from '../data'
import { useTheme } from '../theme'

export const PRIVATE_PROFILE_MESSAGE =
  'O teu perfil Steam é privado, por isso a Steam não me deixa ler as conquistas. Para o resolver, abre o teu perfil na Steam e segue: Perfil Steam › Editar perfil › Privacidade › Detalhes de jogo: Público.'

type ErrorCode = NonNullable<SetSteamKeyResult['error']>

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  chave: 'A Steam recusou esta chave. Confirma que a copiaste completa e que é a tua.',
  formato: 'A chave tem de ter 32 caracteres (letras e números).',
  'perfil-privado': PRIVATE_PROFILE_MESSAGE,
  'sem-conta': 'Guardei a chave, mas não encontrei a Steam com sessão iniciada neste PC.',
  offline: 'Guardei a chave. Sem ligação à Steam agora; vou tentar outra vez.',
  cifra: 'O Windows não permitiu guardar a chave de forma segura.',
  erro: 'Algo correu mal. Tenta outra vez.'
}

interface Feedback { ok: boolean; text: string }

export function SteamKeyGuide({ hasKey, steamName }: { hasKey: boolean; steamName: string | null }): JSX.Element {
  const t = useTheme()
  const [value, setValue] = useState('')
  const [shown, setShown] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  const connectedName = feedback?.ok ? feedback.text : hasKey ? (steamName ? `Ligado como ${steamName}` : 'Chave guardada') : null
  const showForm = !connectedName || editing

  async function save(): Promise<void> {
    if (busy || !value.trim()) return
    setBusy(true)
    let result: SetSteamKeyResult
    try {
      result = await api().setSteamKey(value.trim())
    } catch {
      result = { ok: false, error: 'erro' }
    }
    setValue('')
    setShown(false)
    setBusy(false)
    if (result.ok) {
      setFeedback({ ok: true, text: result.name ? `Ligado como ${result.name}` : 'Chave guardada' })
      setEditing(false)
    } else {
      setFeedback({ ok: false, text: ERROR_MESSAGES[result.error ?? 'erro'] ?? ERROR_MESSAGES.erro })
    }
  }

  const link = (href: string, label: string): ReactNode => (
    <a href={href} target="_blank" rel="noreferrer" style={{ color: t.accentText }}>{label}</a>
  )
  const btn = { height: 36, padding: '0 16px', border: 0, borderRadius: rad(12), font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <ol style={{ margin: 0, paddingLeft: 22, fontSize: 14, lineHeight: 1.7, color: t.text }}>
        <li>Abre {link('https://steamcommunity.com/dev/apikey', 'steamcommunity.com/dev/apikey')} com a tua conta Steam.</li>
        <li>Em "Domain Name", escreve <code>localhost</code>, aceita os termos e carrega em "Register".</li>
        <li>Copia a chave de 32 caracteres e cola-a aqui em baixo.</li>
        <li>Em Perfil Steam › Editar perfil › Privacidade, põe "Detalhes de jogo" em Público.</li>
        <li>A chave é pessoal: não a partilhes. Cada amigo regista a sua.</li>
      </ol>

      {connectedName && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: t.green }}>{connectedName}</span>
          {!editing && (
            <button type="button" onClick={() => setEditing(true)} style={{ ...btn, height: 30, padding: '0 12px', fontSize: 13, background: t.fill, color: t.text }}>
              Trocar chave
            </button>
          )}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={(e) => { e.preventDefault(); void save() }}
          style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub }}>
            Chave da Steam
            <input
              type={shown ? 'text' : 'password'} value={value} onChange={(e) => setValue(e.target.value)}
              autoComplete="off" spellCheck={false} disabled={busy}
              style={{ width: 300, maxWidth: '100%', height: 36, boxSizing: 'border-box', padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 14 }}
            />
          </label>
          <button type="button" onClick={() => setShown((s) => !s)} style={{ ...btn, background: t.fill, color: t.text }}>
            {shown ? 'Esconder' : 'Mostrar'}
          </button>
          <button type="submit" disabled={busy || !value.trim()} style={{ ...btn, background: t.accentBtn, color: t.onAccent, opacity: busy || !value.trim() ? 0.5 : 1 }}>
            Guardar
          </button>
        </form>
      )}

      {feedback && !feedback.ok && (
        <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: t.warn }}>{feedback.text}</p>
      )}
    </div>
  )
}
