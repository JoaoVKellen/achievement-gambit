import { useEffect, useState } from 'react'
import { MAX_PET_SIZE, MIN_PET_SIZE, MISCHIEFS, MISCHIEF_TEXT, PETS, PET_IDS, petAsks, petNamed, type Mischief, type PetApp, type PetId, type PetPace, type PetPlace, type PetSettings } from '../../../shared/pet/settings'
import { Dropdown, Fold, Row, Rows, SwitchRow, rowButton } from '../components/SettingRows'
import { SectionTitle } from '../components/ui'
import type { PetUnlock, PieceUnlock } from '../../../shared/pet/unlocks'
import { PetPicture } from '../components/PetPicker'
import { api } from '../data'
import { pane, rad } from '../glass'
import { PET_ICON } from '../pet/art'
import { PetCloset } from '../pet/PetCloset'
import { useTheme } from '../theme'

const PLACES: { value: PetPlace; label: string }[] = [
  { value: 'sempre', label: 'Sempre no ecrã' }, { value: 'jogos', label: 'Só nos jogos' }, { value: 'overlay', label: 'Só com o overlay aberto' }
]
const PACES: { value: PetPace; label: string }[] = [{ value: 'raro', label: 'Raramente' }, { value: 'vontade', label: 'À vontade' }]
const OWNER = Object.fromEntries(PET_IDS.flatMap((id) => (PETS[id].mischief ? [[PETS[id].mischief, id]] : []))) as Record<Mischief, PetId>
const upper = (s: string): string => s[0].toUpperCase() + s.slice(1)

/** Os pets no ecrã: qual, onde, e o que os traquinas podem fazer às janelas do PC. */
export function PetsSection({ value, unlocks, pieces }: { value: PetSettings; unlocks: PetUnlock[]; pieces: PieceUnlock[] }): JSX.Element {
  const t = useTheme()
  const [v, setV] = useState(value)
  const [apps, setApps] = useState<PetApp[]>([])
  useEffect(() => setV(value), [value])
  const save = (p: Partial<PetSettings>): void => {
    setV((cur) => ({ ...cur, ...p }))
    void api().setPet(p).catch(() => setV(value))
  }
  const loadApps = (): void => { void api().getPetApps().then(setApps).catch(() => undefined) }
  useEffect(loadApps, [])
  // os que se abriram com código noutro aparelho
  useEffect(() => { void api().refreshItems().catch(() => undefined) }, [])
  const isOpen = (id: PetId | null): boolean => id === null || !!unlocks.find((u) => u.pet === id)?.open
  const closed = unlocks.filter((u) => !u.open)
  const allow = (m: Mischief, on: boolean): void => save({ allowed: on ? [...v.allowed.filter((x) => x !== m), m] : v.allowed.filter((x) => x !== m), asked: v.asked.includes(m) ? v.asked : [...v.asked, m] })
  const asks = petAsks(v)
  const open = apps.filter((a) => !v.safeApps.includes(a.exe))
  const choice = (id: PetId | null): JSX.Element => (
    <button
      key={id ?? 'nenhum'} type="button" aria-pressed={v.pet === id} className="ag-btn" disabled={!isOpen(id)} onClick={() => save({ pet: id })}
      style={{ flex: '1 0 96px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', gap: 4, minHeight: 124, padding: '10px 6px', borderRadius: rad(14), font: 'inherit', color: t.text, cursor: isOpen(id) ? 'pointer' : 'not-allowed', background: v.pet === id ? t.fill : 'transparent', border: `2px solid ${v.pet === id ? t.accentBtn : 'transparent'}` }}
    >
      {id && <PetPicture pet={id} open={isOpen(id)} size={64} />}
      <span style={{ fontSize: 13, fontWeight: 600 }}>{id ? PETS[id].name : 'Nenhum'}</span>
      <span style={{ fontSize: 12, color: t.sub }}>{id ? (isOpen(id) ? PETS[id].mood : 'Por abrir') : 'Ecrã livre'}</span>
    </button>
  )
  return (
    <section id="pets" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <SectionTitle>Pet no ecrã</SectionTitle>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Passeia no fundo do ecrã e senta-se em cima das janelas. Podes fazer-lhe festas, agarrá-lo e atirá-lo; o botão direito abre o menu dele. Os traquinas mexem nas janelas, mas só com a tua permissão.
      </p>
      <Rows>
        <div data-setting="Escolher o pet" role="group" aria-label="Escolher o pet" style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: 10 }}>
          {[null, ...PET_IDS].map(choice)}
        </div>
        {closed.map((u) => (
          <Row key={u.pet} title={PETS[u.pet].name} help={u.goals.length === 0 ? 'Abre com um código. Escreve-o em Geral, Códigos.' : undefined}
            below={u.goals.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {u.goals.map((g) => (
                  <div key={g.text} style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 13, color: t.sub }}>
                    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span>{g.text}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{g.now} de {g.target}</span></span>
                    <span role="progressbar" aria-label={`${PETS[u.pet].name}: ${g.text}`} aria-valuemin={0} aria-valuemax={g.target} aria-valuenow={g.now} style={{ height: 5, borderRadius: 3, background: t.fill, overflow: 'hidden' }}>
                      <span style={{ display: 'block', height: '100%', width: `${(g.now / g.target) * 100}%`, borderRadius: 3, background: t.accentBtn }} />
                    </span>
                  </div>
                ))}
              </div>
            )}>{null}</Row>
        ))}
      </Rows>
      {asks && v.pet && (
        <div role="alertdialog" aria-label={`${upper(petNamed(v.pet))} quer ${MISCHIEF_TEXT[asks].asks}`} style={{ ...pane(t), borderRadius: rad(16), padding: 18, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 20px' }}>
          <img src={PET_ICON[v.pet]} alt="" width={64} height={65} />
          <div style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            <strong style={{ fontSize: 15 }}>{upper(petNamed(v.pet))} quer {MISCHIEF_TEXT[asks].asks}</strong>
            <span style={{ fontSize: 13, lineHeight: 1.5, color: t.sub }}>{MISCHIEF_TEXT[asks].help} Nunca fecha nada, nem mexe na janela que estás a usar nem nos jogos.</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="ag-btn" onClick={() => allow(asks, false)} style={rowButton(t)}>Agora não</button>
            <button type="button" className="ag-btn" onClick={() => allow(asks, true)} style={rowButton(t, 'principal')}>Deixar</button>
          </div>
        </div>
      )}
      {v.pet && (
        <Rows>
          <Row title="Onde aparece o pet" help="Nos jogos, os cliques passam sempre para o jogo.">
            <Dropdown label="Onde aparece o pet" value={v.place} onChange={(place) => save({ place })} options={PLACES} width={230} />
          </Row>
          <Row title="Tamanho do pet">
            <input type="range" min={MIN_PET_SIZE} max={MAX_PET_SIZE} step={10} value={v.size} aria-label="Tamanho do pet" onChange={(e) => save({ size: Number(e.target.value) })} style={{ width: 200, accentColor: t.accentBtn }} />
            <span style={{ minWidth: 48, textAlign: 'right', fontSize: 13, color: t.sub }}>{v.size} px</span>
          </Row>
          <SwitchRow title="Pet sossegado" help="Vai para um canto e dorme, sem passear nem fazer traquinices." checked={v.quiet} onChange={(quiet) => save({ quiet })} />
        </Rows>
      )}
      {v.pet && <PetCloset key={v.pet} pet={v.pet} wear={v.wear[v.pet] ?? {}} unlocks={pieces} onChange={(w) => save({ wear: { ...v.wear, [v.pet!]: w } })} />}
      <Fold id="pet-permissoes" title="Permissões dos pets" summary={v.allowed.length === 0 ? 'Nenhuma' : `${v.allowed.length} de ${MISCHIEFS.length} dadas`}>
        {MISCHIEFS.map((m) => <SwitchRow key={m} title={MISCHIEF_TEXT[m].title} help={`${PETS[OWNER[m]].name}. ${MISCHIEF_TEXT[m].help}`} checked={v.allowed.includes(m)} onChange={(on) => allow(m, on)} />)}
        <Row title="Frequência das traquinices" help={v.pace === 'raro' ? 'No máximo uma a cada 15 minutos.' : 'No máximo uma a cada 3 minutos.'}>
          <Dropdown label="Frequência das traquinices" value={v.pace} onChange={(pace) => save({ pace })} options={PACES} width={180} />
        </Row>
        <Row
          title="Apps em que nenhum pet mexe" help="Escolhe entre as que estão abertas agora. As que correm como administrador ficam sempre de fora."
          below={v.safeApps.length > 0 && (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {v.safeApps.map((exe) => <li key={exe}><button type="button" className="ag-btn" aria-label={`Tirar ${exe} da lista`} onClick={() => save({ safeApps: v.safeApps.filter((x) => x !== exe) })} style={rowButton(t)}>{exe} ×</button></li>)}
            </ul>
          )}
        >
          <Dropdown
            label="Juntar uma app" value="" disabled={open.length === 0} width={230}
            options={[{ value: '', label: open.length ? 'Juntar uma app' : 'Sem outras apps abertas' }, ...open.map((a) => ({ value: a.exe, label: a.exe }))]}
            onChange={(exe) => { if (exe) save({ safeApps: [...v.safeApps, exe] }) }}
          />
          <button type="button" className="ag-btn" onClick={loadApps} style={rowButton(t, 'texto')}>Atualizar</button>
        </Row>
      </Fold>
    </section>
  )
}
