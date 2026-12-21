import { useState } from 'react'
import type { AddEmulatorResult, AddRomFolderResult, EmulationView } from '../../../shared/api'
import { EMULATORS, SYSTEMS, emulatorInfo, systemInfo, type EmulatorId, type SystemId } from '../../../shared/emulation'
import { Panel, SectionTitle } from '../components/ui'
import { api, useData } from '../data'
import { pane } from '../glass'
import { useTheme } from '../theme'

const KNOWN = EMULATORS.map((e) => e.name).join(', ')

const EMULATOR_ERRORS: Record<Exclude<AddEmulatorResult, { ok: true }>['error'], string | null> = {
  cancelado: null,
  desconhecido: `Esse executável não é de nenhum dos emuladores que a app conhece (${KNOWN}).`,
  'nao-encontrado': 'Não foi possível encontrar esse ficheiro.'
}

const FOLDER_ERRORS: Record<Exclude<AddRomFolderResult, { ok: true }>['error'], string | null> = {
  cancelado: null,
  invalida: 'Escolhe uma pasta dentro de um disco (não a raiz do disco).',
  bloqueada: 'Essa pasta é de BIOS, firmware ou chaves de um emulador. A app nunca lê essas pastas.'
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/**
 * Definições › Emulação: os emuladores que o jogador já tem e as pastas dos jogos dele, por sistema.
 * A app só lê os nomes dos ficheiros; nunca descarrega nem aponta para jogos, BIOS, firmware ou chaves.
 */
export function EmulationSection(): JSX.Element {
  const t = useTheme()
  const { data, reload } = useData((a) => a.getEmulation(), [])
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [newSystem, setNewSystem] = useState<SystemId | ''>('')

  const btn = { height: 32, padding: '0 14px', borderRadius: 999, border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' } as const
  const primary = { height: 36, padding: '0 16px', borderRadius: 999, border: 'none', background: t.accentBtn, color: '#fff', font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
  const mono = { fontSize: 12, color: t.sub, fontFamily: 'ui-monospace, Consolas, monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const
  const select = { height: 32, padding: '0 10px', borderRadius: 10, border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 } as const

  const view: EmulationView = data ?? { emulators: [], folders: [], choices: {}, games: {} }
  const supported = (s: SystemId): EmulatorId[] => [...new Set(view.emulators.filter((e) => e.systems.includes(s)).map((e) => e.id))]
  const systemsWithFolders = SYSTEMS.filter((s) => view.folders.some((f) => f.system === s.id))
  // sugere primeiro um sistema que algum emulador lança e que ainda não tem pasta
  const suggested = SYSTEMS.find((s) => supported(s.id).length > 0 && !view.folders.some((f) => f.system === s.id))?.id ?? SYSTEMS[0].id
  const pick = newSystem || suggested

  async function addEmulator(): Promise<void> {
    setBusy(true)
    setMsg(null)
    try {
      const r = await api().addEmulator()
      if (r.ok) setMsg({ ok: true, text: `${r.name} juntado.` })
      else if (EMULATOR_ERRORS[r.error]) setMsg({ ok: false, text: EMULATOR_ERRORS[r.error] as string })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível juntar o emulador.' })
    } finally {
      setBusy(false)
      reload()
    }
  }
  async function addFolder(system: SystemId): Promise<void> {
    setBusy(true)
    setMsg(null)
    try {
      const r = await api().addRomFolder(system)
      if (r.ok) setMsg({ ok: true, text: `Pasta de ${systemInfo(system).name} juntada. Os jogos aparecem na Biblioteca dentro de momentos.` })
      else if (FOLDER_ERRORS[r.error]) setMsg({ ok: false, text: FOLDER_ERRORS[r.error] as string })
    } catch {
      setMsg({ ok: false, text: 'Não foi possível juntar a pasta.' })
    } finally {
      setBusy(false)
      reload()
    }
  }
  async function choose(system: SystemId, v: string): Promise<void> {
    await api().setSystemEmulator(system, (v || null) as EmulatorId | null).catch(() => setMsg({ ok: false, text: 'Não foi possível guardar o emulador.' }))
    reload()
  }

  return (
    <>
      <section id="emuladores" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Emuladores</SectionTitle>
        <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
          Joga os teus jogos de consola pelos emuladores que já tens. A app encontra sozinha os que estão instalados ou em pastas com o nome
          deles (por exemplo D:\Emuladores\PCSX2). A app nunca descarrega jogos, BIOS, firmware ou chaves, nem lê as pastas onde os emuladores os guardam.
        </p>
        <Panel style={{ padding: '6px 16px 12px', ...pane(t) }}>
          <ul aria-label="Emuladores neste PC" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {view.emulators.map((e) => (
              <li key={e.exePath} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderTop: `1px solid ${t.sep}` }}>
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{e.name}</span>
                  <span style={{ fontSize: 12, color: t.sub }}>
                    {e.systems.length > 0 ? e.systems.map((s) => systemInfo(s).short).join(', ') : e.id === 'retroarch' ? 'Sem núcleos instalados' : ''}
                  </span>
                  <span title={e.exePath} style={mono}>{e.exePath}</span>
                </div>
                {e.manual ? (
                  <button type="button" aria-label={`Tirar ${e.name}`} onClick={() => void api().removeEmulator(e.exePath).catch(() => undefined).finally(reload)} style={btn}>
                    Tirar
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: t.sub }}>Encontrado sozinho</span>
                )}
              </li>
            ))}
            {view.emulators.length === 0 && (
              <li style={{ padding: '10px 0', fontSize: 13, color: t.sub }}>
                {data ? 'Ainda não encontrei nenhum emulador. Se tens um numa pasta só tua, junta-o aqui.' : 'A procurar emuladores…'}
              </li>
            )}
          </ul>
          <button type="button" className="ag-btn" disabled={busy} onClick={() => void addEmulator()} style={{ ...primary, marginTop: 10 }}>
            Juntar emulador
          </button>
        </Panel>
      </section>

      <section id="pastas-emulacao" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Pastas dos jogos</SectionTitle>
        <p style={{ margin: 0, fontSize: 14, color: t.sub, lineHeight: 1.5 }}>
          Escolhe a pasta onde tens os jogos de cada consola. A app lê só os nomes dos ficheiros (até duas subpastas abaixo), e cada jogo
          passa a aparecer na Biblioteca, com a capa da caixa. Jogar abre o jogo no emulador, em ecrã inteiro, e as horas contam enquanto o emulador estiver aberto.
        </p>
        <Panel style={{ padding: '6px 16px 14px', ...pane(t) }}>
          <ul aria-label="Pastas dos jogos por consola" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {systemsWithFolders.map((s) => {
              const ids = supported(s.id)
              const n = view.games[s.id] ?? 0
              return (
                <li key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 0', borderTop: `1px solid ${t.sep}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{s.name}</span>
                    <span style={{ fontSize: 12, color: t.sub }}>{plural(n, 'jogo', 'jogos')}</span>
                    <span style={{ flex: 1 }} />
                    {ids.length === 0 ? (
                      <span style={{ fontSize: 12, color: t.warn }}>Sem emulador para {s.short}</span>
                    ) : ids.length === 1 ? (
                      <span style={{ fontSize: 12, color: t.sub }}>Abre no {emulatorInfo(ids[0]).name}</span>
                    ) : (
                      <select aria-label={`Emulador para ${s.name}`} value={view.choices[s.id] ?? ''} onChange={(e) => void choose(s.id, e.target.value)} style={select}>
                        <option value="">Perguntar ao jogar</option>
                        {ids.map((id) => <option key={id} value={id}>{emulatorInfo(id).name}</option>)}
                      </select>
                    )}
                  </div>
                  {view.folders.filter((f) => f.system === s.id).map((f) => (
                    <div key={f.path} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span title={f.path} style={{ ...mono, flex: 1, minWidth: 0, fontSize: 13, color: t.text }}>{f.path}</span>
                      <button type="button" aria-label={`Tirar ${f.path}`} onClick={() => void api().removeRomFolder(s.id, f.path).catch(() => undefined).finally(reload)} style={btn}>
                        Tirar
                      </button>
                    </div>
                  ))}
                  <div>
                    <button type="button" disabled={busy} onClick={() => void addFolder(s.id)} style={btn}>Juntar outra pasta de {s.short}</button>
                  </div>
                </li>
              )
            })}
          </ul>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
            <label htmlFor="emu-new-system" style={{ fontSize: 13, color: t.sub }}>Consola</label>
            <select id="emu-new-system" value={pick} onChange={(e) => setNewSystem(e.target.value as SystemId)} style={select}>
              {SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <button type="button" className="ag-btn" disabled={busy} onClick={() => void addFolder(pick)} style={primary}>
              Escolher a pasta dos jogos
            </button>
          </div>
        </Panel>
        {msg && <p role="status" style={{ margin: 0, fontSize: 13, color: msg.ok ? t.green : t.warn }}>{msg.text}</p>}
      </section>
    </>
  )
}
