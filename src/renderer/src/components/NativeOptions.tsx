import { rad } from '../glass'
import { useEffect, useState } from 'react'
import type { GameView } from '../../../shared/api'
import { api, nativeExeMessage } from '../data'
import { useTheme } from '../theme'
import { Panel, SectionTitle } from './ui'

const RENAME_ERRORS = { vazio: 'Escreve um nome.', existe: 'Já tens um jogo com esse nome.', loja: 'Só os jogos sem loja mudam de nome.' } as const

/**
 * Opções de um jogo sem loja: nome, executável, argumentos de arranque, pasta e tirar da biblioteca.
 */
export function NativeOptions({ game, onRemoved }: { game: GameView; onRemoved: () => void }): JSX.Element | null {
  const t = useTheme()
  const native = game.native
  const [name, setName] = useState(game.name)
  const [args, setArgs] = useState(native?.launchArgs ?? '')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => setName(game.name), [game.name])
  useEffect(() => setArgs(native?.launchArgs ?? ''), [native?.launchArgs])
  if (!native) return null

  const input = { height: 38, padding: '0 12px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, minWidth: 0, flex: 1 } as const
  const btn = { height: 38, padding: '0 16px', borderRadius: rad(999), border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' } as const
  const row = { display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' } as const
  const label = { fontSize: 13, color: t.sub, width: 170 } as const

  async function rename(): Promise<void> {
    setMsg(null)
    const r = await api().renameGame(game.id, name).catch(() => null)
    if (!r) setMsg({ ok: false, text: 'Não foi possível mudar o nome.' })
    else if (r.ok) setMsg({ ok: true, text: 'Nome guardado.' })
    else setMsg({ ok: false, text: RENAME_ERRORS[r.error] })
  }
  async function saveArgs(): Promise<void> {
    setMsg(null)
    try {
      await api().setGameLaunchArgs(game.id, args.trim() || null)
      setMsg({ ok: true, text: args.trim() ? 'Argumentos guardados.' : 'Sem argumentos de arranque.' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível guardar os argumentos.' })
    }
  }
  async function chooseExe(): Promise<void> {
    setMsg(null)
    const r = await api().chooseGameExe(game.id).catch(() => null)
    if (!r) setMsg({ ok: false, text: 'Não foi possível escolher o executável.' })
    else if (r.ok) setMsg({ ok: true, text: 'Executável guardado.' })
    else {
      const text = nativeExeMessage(r)
      if (text) setMsg({ ok: false, text })
    }
  }
  async function remove(): Promise<void> {
    try {
      await api().removeNativeGame(game.id)
      onRemoved()
    } catch {
      setMsg({ ok: false, text: 'Não foi possível tirar o jogo da biblioteca.' })
    }
  }

  return (
    <Panel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionTitle>Opções do jogo</SectionTitle>
      <div style={row}>
        <label htmlFor="native-name" style={label}>Nome</label>
        <input id="native-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} style={input} />
        <button type="button" onClick={() => void rename()} disabled={name.trim() === game.name} style={btn}>Guardar nome</button>
      </div>
      <div style={row}>
        <span style={label}>Executável</span>
        <span data-testid="native-exe" style={{ flex: 1, minWidth: 0, fontSize: 13, color: native.exePath ? t.text : t.sub, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={native.exePath ?? undefined}>
          {native.exePath ?? 'Nenhum escolhido'}{native.exeManual ? ' (escolhido por ti)' : native.exePath ? ' (encontrado pela app)' : ''}
        </span>
        <button type="button" onClick={() => void chooseExe()} style={btn}>Escolher executável</button>
      </div>
      <div style={row}>
        <label htmlFor="native-args" style={label}>Argumentos de arranque</label>
        <input id="native-args" value={args} maxLength={500} placeholder="por exemplo -windowed" onChange={(e) => setArgs(e.target.value)} style={input} />
        <button type="button" onClick={() => void saveArgs()} disabled={args.trim() === (native.launchArgs ?? '')} style={btn}>Guardar argumentos</button>
      </div>
      <div style={row}>
        {(native.folder || native.exePath) && (
          <button type="button" onClick={() => void api().openGameFolder(game.id).catch(() => setMsg({ ok: false, text: 'Não foi possível abrir a pasta.' }))} style={btn}>
            Abrir pasta do jogo
          </button>
        )}
        {confirming ? (
          <>
            <span style={{ fontSize: 13, color: t.text }}>Tirar {game.name} da biblioteca? As horas e as conquistas deste jogo também saem.</span>
            <button type="button" onClick={() => void remove()} style={{ ...btn, border: 0, background: t.warn, color: '#FFFFFF' }}>Tirar da biblioteca</button>
            <button type="button" onClick={() => setConfirming(false)} style={btn}>Cancelar</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} style={{ ...btn, color: t.warn }}>Remover da biblioteca</button>
        )}
      </div>
      {msg && <p role="status" style={{ margin: 0, fontSize: 13, color: msg.ok ? t.green : t.warn }}>{msg.text}</p>}
    </Panel>
  )
}
