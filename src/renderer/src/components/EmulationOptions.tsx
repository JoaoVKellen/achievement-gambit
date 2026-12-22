import { rad } from '../glass'
import { useEffect, useState } from 'react'
import type { ChooseRomResult, GameView } from '../../../shared/api'
import { isRaPath } from '../../../shared/retro'
import { emulatorInfo, systemInfo, type EmulatorId } from '../../../shared/emulation'
import { api, useData } from '../data'
import { useTheme } from '../theme'
import { Panel, SectionTitle } from './ui'

const ROM_ERRORS: Record<Exclude<ChooseRomResult, { ok: true }>['error'], string | null> = {
  cancelado: null,
  'nao-emulacao': 'Este jogo não abre por emulação.',
  extensao: 'Esse ficheiro não é de um jogo desta consola.',
  bloqueada: 'Essa pasta é de BIOS, firmware ou chaves de um emulador. A app nunca lê essas pastas.'
}

const RENAME_ERRORS = { vazio: 'Escreve um nome.', existe: 'Já tens um jogo com esse nome.', loja: 'Este jogo muda de nome na loja onde o tens.' } as const

/**
 * Opções de um jogo de consola aberto por um emulador: nome, ficheiro do jogo e o emulador do sistema.
 */
export function EmulationOptions({ game }: { game: GameView }): JSX.Element | null {
  const t = useTheme()
  const emu = game.emulation
  const [name, setName] = useState(game.name)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const { data, reload } = useData((a) => a.getEmulation(), [])
  useEffect(() => setName(game.name), [game.name])
  if (!emu) return null
  const system = systemInfo(emu.system)
  const options = [...new Set((data?.emulators ?? []).filter((e) => e.systems.includes(emu.system)).map((e) => e.id))]
  const chosen = data?.choices[emu.system] ?? ''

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
  async function choose(v: string): Promise<void> {
    setMsg(null)
    try {
      await api().setSystemEmulator(emu!.system, (v || null) as EmulatorId | null)
      reload()
      setMsg({ ok: true, text: v ? `Os jogos de ${system.name} abrem no ${emulatorInfo(v as EmulatorId).name}.` : 'A app pergunta o emulador quando houver mais do que um.' })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível guardar o emulador.' })
    }
  }

  async function chooseFile(): Promise<void> {
    setMsg(null)
    const r = await api().chooseRomFile(game.id).catch(() => null)
    if (!r) setMsg({ ok: false, text: 'Não foi possível escolher o ficheiro.' })
    else if (r.ok) setMsg({ ok: true, text: 'Ficheiro guardado. Já podes jogar.' })
    else if (ROM_ERRORS[r.error]) setMsg({ ok: false, text: ROM_ERRORS[r.error] as string })
  }
  const noFile = isRaPath(emu.path)
  const onlyEmulation = game.platforms.every((p) => p === 'emulacao' || p === 'native')
  return (
    <Panel style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <SectionTitle>Opções do jogo</SectionTitle>
      {onlyEmulation && (
        <div style={row}>
          <label htmlFor="emu-name" style={label}>Nome</label>
          <input id="emu-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} style={input} />
          <button type="button" onClick={() => void rename()} disabled={name.trim() === game.name} style={btn}>Guardar nome</button>
        </div>
      )}
      <div style={row}>
        <span style={label}>Ficheiro do jogo ({system.name})</span>
        {noFile ? (
          <span data-testid="emu-file" style={{ flex: 1, minWidth: 0, fontSize: 13, color: t.sub }}>Ainda sem ficheiro: este jogo veio do RetroAchievements.</span>
        ) : (
          <span data-testid="emu-file" title={emu.path} style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'ui-monospace, Consolas, monospace' }}>
            {emu.path}
          </span>
        )}
        <button type="button" onClick={() => void chooseFile()} style={btn}>{noFile ? 'Escolher ficheiro' : 'Mudar ficheiro'}</button>
      </div>
      <div style={row}>
        <label htmlFor="emu-choice" style={label}>Emulador para {system.short}</label>
        {options.length === 0 ? (
          <span style={{ fontSize: 13, color: t.sub }}>Nenhum emulador para {system.name} neste PC. Junta um em Definições › Emulação.</span>
        ) : (
          <select id="emu-choice" value={chosen} onChange={(e) => void choose(e.target.value)} style={{ ...input, flex: 'none', minWidth: 200 }}>
            <option value="">{options.length > 1 ? 'Perguntar ao jogar' : `Automático (${emulatorInfo(options[0]).name})`}</option>
            {options.map((id) => <option key={id} value={id}>{emulatorInfo(id).name}</option>)}
          </select>
        )}
      </div>
      {msg && <p role="status" style={{ margin: 0, fontSize: 13, color: msg.ok ? t.green : t.warn }}>{msg.text}</p>}
    </Panel>
  )
}
