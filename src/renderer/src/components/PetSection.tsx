import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { CSSProperties, ReactNode } from 'react'
import type { PetBattleView, PetCardView, PetFighterView, PetLearnView, PetMoveKind, PetMoveView, PetOpponent, PetsView } from '../../../shared/api'
import { ELEMENT_COLORS, ELEMENT_NAMES, isElement } from '../../../shared/pets/elements'
import { SPECIES } from '../../../shared/pets/species'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { pane } from '../glass'
import { PETS_CSS, PetSprite, homeSrc, type PetAction, type PetPhase } from '../pets'
import { useTheme } from '../theme'
import { IconLock } from './Icons'

type Tab = 'golpes' | 'casinhas' | 'colecao' | 'criacao' | 'trocas' | 'lutas'

const MAX_MOVES = 4
const STAGE_LABEL = { atk: 'Ataque', def: 'Defesa', spd: 'Velocidade' } as const
const STAT_LABEL = { hp: 'Vida', atk: 'Ataque', def: 'Defesa', spd: 'Velocidade' } as const
const STATUS_LABEL: Record<NonNullable<PetFighterView['status']>, string> = { queimado: 'Queimado', paralisado: 'Paralisado', congelado: 'Congelado', adormecido: 'A dormir' }
const MOOD_LABEL: Record<PetCardView['mood'], string> = { feliz: 'Está feliz', normal: 'Está bem', triste: 'Está em baixo: precisa de cuidados' }

/** A letra da app (App.tsx): o painel abre num portal fora da app e não a herda sozinho. */
const APP_FONT = 'Inter, system-ui, sans-serif'
/** Cores dos ovos à escolha: só para os distinguir, não dizem nada da espécie. */
const EGG_TINTS = ['none', 'hue-rotate(150deg) saturate(1.2)', 'hue-rotate(260deg) saturate(1.1)']

const elColor = (e: string): string => (isElement(e) ? ELEMENT_COLORS[e] : '#A3A8B5')

function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  return m.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') || 'Não foi possível fazer isso agora.'
}

type PanelTab = 'cuidar' | Tab

const PANEL_TABS: { key: PanelTab; name: string }[] = [
  { key: 'cuidar', name: 'Cuidar' },
  { key: 'lutas', name: 'Lutas' },
  { key: 'golpes', name: 'Golpes' },
  { key: 'casinhas', name: 'Casinhas' },
  { key: 'colecao', name: 'Coleção' },
  { key: 'criacao', name: 'Criação' },
  { key: 'trocas', name: 'Trocas' }
]

/**
 * O pet no perfil: um quadrado pequeno para cuidar dele (comida, água, banho, sono) e, no canto,
 * um botão que abre o painel completo (cuidar, lutas, golpes, casinhas, coleção, criação).
 */
export function PetSection(): JSX.Element | null {
  const { data, reload } = useData((a) => a.getPets(), [])
  const [view, setView] = useState<PetsView | null>(null)
  const [battle, setBattle] = useState<PetBattleView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [anim, setAnim] = useState<PetAction | null>(null)
  const [panel, setPanel] = useState<PanelTab | null>(null)
  const animTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!data) return
    setView(data)
    setBattle(data.battle)
  }, [data])
  // as barras descem com o tempo: atualiza de minuto a minuto
  useEffect(() => {
    const id = setInterval(reload, 60_000)
    return () => clearInterval(id)
  }, [reload])
  useEffect(() => () => { if (animTimer.current) clearTimeout(animTimer.current) }, [])

  if (!view) return null

  const play = (a: PetAction, ms = 2400): void => {
    setAnim(a)
    if (animTimer.current) clearTimeout(animTimer.current)
    animTimer.current = setTimeout(() => setAnim(null), ms)
  }
  const act = (p: Promise<PetsView>, a?: PetAction): void => {
    setBusy(true)
    setError(null)
    p.then((v) => { setView(v); setBattle(v.battle); if (a) play(a) })
      .catch((e) => setError(errorText(e)))
      .finally(() => setBusy(false))
  }
  const fight = (p: Promise<PetBattleView>): void => {
    setBusy(true)
    setError(null)
    p.then(setBattle).catch((e) => setError(errorText(e))).finally(() => setBusy(false))
  }
  const ctx: PetCtx = { view, battle, busy, error, anim, act, fight }

  return (
    <>
      <style>{PETS_CSS + PET_UI_CSS}</style>
      <PetCard ctx={ctx} onOpen={(tab) => setPanel(tab)} />
      {panel && createPortal(<PetPanel ctx={ctx} tab={battle ? 'lutas' : panel} onTab={setPanel} onClose={() => setPanel(null)} />, document.body)}
    </>
  )
}

interface PetCtx {
  view: PetsView
  battle: PetBattleView | null
  busy: boolean
  error: string | null
  anim: PetAction | null
  act: (p: Promise<PetsView>, a?: PetAction) => void
  fight: (p: Promise<PetBattleView>) => void
}

const PET_UI_CSS = `
.ag-need{transition:transform .35s cubic-bezier(.34,1.56,.64,1),background .2s ease}
.ag-need:hover:not(:disabled){transform:scale(1.08)}
.ag-need circle.ag-need-val{transition:stroke-dasharray .6s ease}
.ag-petpanel{animation:agPetPanel .28s cubic-bezier(.2,.8,.3,1)}
.ag-egg{transition:transform .3s cubic-bezier(.34,1.56,.64,1)}
.ag-egg:hover:not(:disabled),.ag-egg:focus-visible{transform:translateY(-6px) scale(1.06)}
@keyframes agPetPanel{from{opacity:0;transform:translateY(12px) scale(.985)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.ag-need{transition:none}.ag-petpanel{animation:none}}
`

const svgProps = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const IconFood = (): JSX.Element => <svg {...svgProps}><path d="M4 11h16a8 8 0 0 1-16 0z" /><path d="M9 7.5c0-1.5 1-2.5 2.5-2.5M13 7c.3-1.6 1.6-2.6 3-2.6" /></svg>
const IconWater = (): JSX.Element => <svg {...svgProps}><path d="M12 3.5c3.4 4 6 7.2 6 10.2a6 6 0 0 1-12 0c0-3 2.6-6.2 6-10.2z" /></svg>
const IconBath = (): JSX.Element => <svg {...svgProps}><circle cx="8.5" cy="14.5" r="4.5" /><circle cx="16.5" cy="8.5" r="3" /><circle cx="17.5" cy="17" r="2" /></svg>
const IconSleep = (): JSX.Element => <svg {...svgProps}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></svg>
const IconExpand = (): JSX.Element => <svg {...svgProps} width={16} height={16}><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" /></svg>
const IconClose = (): JSX.Element => <svg {...svgProps} width={16} height={16}><path d="M6 6l12 12M18 6 6 18" /></svg>

const NEED_COLORS = { food: '#F0A45A', water: '#6FB8F2', clean: '#8FD3E8', energy: '#B6E07E' } as const

/** Anel com o valor da barra à volta do ícone; carregar faz a ação. */
function NeedRing({ label, value, color, icon, onClick, disabled, hint }: {
  label: string; value: number; color: string; icon: ReactNode; onClick: () => void; disabled?: boolean; hint: string
}): JSX.Element {
  const t = useTheme()
  const r = 20
  const c = 2 * Math.PI * r
  const low = value < 20
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 0 }}>
      <button
        type="button" className="ag-need" onClick={onClick} disabled={disabled} aria-label={`${hint}. ${label} a ${Math.round(value)}%`} title={hint}
        style={{ position: 'relative', width: 46, height: 46, padding: 0, borderRadius: '50%', border: 0, background: t.fill, color: low ? t.warn : t.text, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <svg width={46} height={46} viewBox="0 0 46 46" aria-hidden="true" style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
          <circle cx={23} cy={23} r={r} fill="none" stroke={t.sep} strokeWidth={3} />
          <circle className="ag-need-val" cx={23} cy={23} r={r} fill="none" stroke={low ? t.warn : color} strokeWidth={3} strokeLinecap="round" strokeDasharray={`${(c * Math.max(0, Math.min(100, value))) / 100} ${c}`} />
        </svg>
        {icon}
      </button>
      <span style={{ fontSize: 11, color: low ? t.warn : t.sub, whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  )
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <button
      type="button" className="ag-chip" aria-label={label} title={label} onClick={onClick}
      style={{ width: 30, height: 30, flex: '0 0 30px', padding: 0, borderRadius: 9, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
    >
      {children}
    </button>
  )
}

/** As quatro ações de cuidar, como anéis. */
function CareRings({ pet, ctx }: { pet: PetCardView; ctx: PetCtx }): JSX.Element {
  const { view, busy, act } = ctx
  const asleep = pet.sleeping
  const canFeed = view.pool >= view.feedCost
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
      <NeedRing
        label="Comida" value={pet.needs.food} color={NEED_COLORS.food} icon={<IconFood />} disabled={busy || asleep || !canFeed}
        hint={asleep ? 'Está a dormir' : canFeed ? `Dar comida (${view.feedCost} XP)` : `Precisas de ${view.feedCost} XP na reserva`}
        onClick={() => act(api().feedPet(pet.id), 'comer')}
      />
      <NeedRing label="Água" value={pet.needs.water} color={NEED_COLORS.water} icon={<IconWater />} disabled={busy || asleep} hint={asleep ? 'Está a dormir' : 'Dar água'} onClick={() => act(api().waterPet(pet.id), 'comer')} />
      <NeedRing label="Banho" value={pet.needs.clean} color={NEED_COLORS.clean} icon={<IconBath />} disabled={busy || asleep} hint={asleep ? 'Está a dormir' : 'Dar banho'} onClick={() => act(api().bathePet(pet.id), 'banho')} />
      <NeedRing
        label={asleep ? 'Acordar' : 'Sono'} value={pet.needs.energy} color={NEED_COLORS.energy} icon={<IconSleep />} disabled={busy}
        hint={asleep ? 'Acordar' : 'Pôr a dormir'} onClick={() => act(api().setPetSleeping(pet.id, !asleep), asleep ? 'feliz' : 'dormir')}
      />
    </div>
  )
}

/** O nome no quadrado do perfil; sem nome dado, convida a dar um. */
function PetName({ pet, busy, onSave }: { pet: PetCardView; busy: boolean; onSave: (name: string | null) => void }): JSX.Element {
  const t = useTheme()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(pet.nickname ?? '')
  useEffect(() => { setName(pet.nickname ?? ''); setEditing(false) }, [pet.id, pet.nickname])
  const save = (): void => { onSave(name.trim() || null); setEditing(false) }
  if (editing) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); save() }} style={{ display: 'flex', gap: 6 }}>
        <input
          autoFocus value={name} maxLength={16} aria-label="Nome do pet" placeholder={pet.speciesName}
          onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false) }}
          style={{ flex: 1, minWidth: 0, height: 30, padding: '0 8px', borderRadius: 9, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 700 }}
        />
        <Btn primary onClick={save} disabled={busy} style={{ height: 30, padding: '0 10px', fontSize: 12 }}>Guardar</Btn>
      </form>
    )
  }
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}>
        <span style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pet.name}</span>
        <button type="button" onClick={() => setEditing(true)} style={{ border: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0, whiteSpace: 'nowrap' }}>
          {pet.nickname ? 'Mudar nome' : 'Dar nome'}
        </button>
      </span>
      <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap' }}>{pet.phaseName} · Nv. {pet.level}</span>
    </div>
  )
}

/** O quadrado do perfil. */
function PetCard({ ctx, onOpen }: { ctx: PetCtx; onOpen: (tab: PanelTab) => void }): JSX.Element {
  const t = useTheme()
  const { view, battle, busy, error, anim, act } = ctx
  const pet = view.active
  const egg = !!pet && !pet.hatched
  const glow = pet && !egg ? elColor(pet.element) : t.accentText
  const action: PetAction = anim ?? (pet?.sleeping ? 'dormir' : pet?.mood === 'feliz' ? 'feliz' : 'parado')
  return (
    <section aria-labelledby="pet-h" style={{ height: '100%', minHeight: 300, boxSizing: 'border-box', borderRadius: 20, padding: 14, display: 'flex', flexDirection: 'column', gap: 10, ...pane(t) }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <h2 id="pet-h" style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Companheiro</h2>
        {view.started && <IconButton label="Abrir o painel do pet" onClick={() => onOpen('cuidar')}><IconExpand /></IconButton>}
      </div>
      <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 140, borderRadius: 14, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', overflow: 'hidden', background: `radial-gradient(70% 60% at 50% 78%, ${glow}2E 0%, ${glow}00 70%)` }}>
        {!view.started ? (
          <div role="group" aria-label="Ovos à escolha" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 6, paddingBottom: 6 }}>
            {Array.from({ length: Math.max(1, view.eggChoices) }, (_, i) => (
              <button key={i} type="button" className="ag-egg" disabled={busy} onClick={() => act(api().receivePetEgg(i), 'feliz')}
                aria-label={`Escolher o ovo ${i + 1}`}
                style={{ padding: 0, border: 0, background: 'none', cursor: busy ? 'wait' : 'pointer', filter: EGG_TINTS[i % EGG_TINTS.length] }}>
                <PetSprite speciesId="ouro" phase="ovo" size={84} />
              </button>
            ))}
          </div>
        ) : (
          <PetSprite
            speciesId={pet?.speciesId ?? 'ouro'} phase={pet ? (pet.phase as PetPhase) : 'ovo'} action={egg ? 'parado' : action} rare={pet?.rare ?? false} size={150}
            label={!pet ? 'Ovo' : egg ? 'Ovo por chocar' : `${pet.name}, ${pet.speciesName}`}
          />
        )}
        {battle && (
          <button type="button" onClick={() => onOpen('lutas')} style={{ position: 'absolute', top: 8, left: 8, padding: '3px 9px', borderRadius: 999, border: 0, background: t.accentBtn, color: '#FFFFFF', font: 'inherit', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>Luta a decorrer</button>
        )}
      </div>
      {error && <p role="alert" style={{ margin: 0, fontSize: 12, color: t.warn }}>{error}</p>}
      {!view.started ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Escolhe o teu ovo</span>
          <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.45 }}>Cada ovo guarda um de 25 companheiros, mas não sabes qual. Cresce com o XP que ganhas a jogar.</span>
        </div>
      ) : pet && egg ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Ovo misterioso</span>
          <Btn primary onClick={() => act(api().feedPet(pet.id), 'feliz')} disabled={busy || view.pool < view.feedCost}>Chocar · {view.feedCost} XP</Btn>
          <span style={{ fontSize: 11, color: t.sub }}>{fmtNum(view.pool)} XP na reserva</span>
        </div>
      ) : pet ? (
        <>
          <PetName pet={pet} busy={busy} onSave={(n) => act(api().renamePet(pet.id, n))} />
          <CareRings pet={pet} ctx={ctx} />
          <span style={{ fontSize: 11, color: t.sub, textAlign: 'center' }}>{fmtNum(view.pool)} XP na reserva</span>
        </>
      ) : null}
    </section>
  )
}

/** O painel completo, por cima da app. Fecha com Esc, no X ou ao carregar fora. */
function PetPanel({ ctx, tab, onTab, onClose }: { ctx: PetCtx; tab: PanelTab; onTab: (t: PanelTab) => void; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const { view, battle, busy, error, act, fight } = ctx
  const pet = view.active
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const tabsRef = useRef<(HTMLButtonElement | null)[]>([])
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const onTabKey = (e: React.KeyboardEvent, i: number): void => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!d) return
    e.preventDefault()
    const n = (i + d + PANEL_TABS.length) % PANEL_TABS.length
    onTab(PANEL_TABS[n].key)
    tabsRef.current[n]?.focus()
  }
  return (
    <div onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 80, fontFamily: APP_FONT, background: 'rgba(6,8,14,0.5)', WebkitBackdropFilter: 'blur(6px)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, boxSizing: 'border-box' }}>
      <style>{PETS_CSS + PET_UI_CSS}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="petpanel-h" className="ag-petpanel"
        style={{ width: 'min(980px, 100%)', maxHeight: '100%', display: 'flex', flexDirection: 'column', borderRadius: 22, overflow: 'hidden', background: t.solid ? t.surface : t.glassStrong, ...(!t.solid ? { WebkitBackdropFilter: 'blur(30px) saturate(175%)', backdropFilter: 'blur(30px) saturate(175%)' } : {}), border: `1px solid ${t.edge}`, boxShadow: '0 30px 80px rgba(0,0,0,0.45)', color: t.text }}>
        <div style={{ padding: '16px 18px 12px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginRight: 'auto' }}>
            <h2 id="petpanel-h" style={{ margin: 0, fontSize: 17, fontWeight: 700, letterSpacing: '-0.01em' }}>{pet && pet.hatched ? pet.name : 'Companheiro'}</h2>
            <span style={{ fontSize: 12, color: t.sub, display: 'flex', alignItems: 'center', gap: 6 }}>
              {pet && pet.hatched && <><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: 4, background: elColor(pet.element) }} />{pet.elementName} · Nv. {pet.level} · </>}
              {fmtNum(view.pool)} XP na reserva
            </span>
          </div>
          {!battle && (
            <div role="tablist" aria-label="Partes do pet" style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 12, background: t.dark ? 'rgba(0,0,0,0.25)' : 'rgba(20,26,40,0.07)' }}>
              {PANEL_TABS.map((x, i) => {
                const on = tab === x.key
                return (
                  <button
                    key={x.key} ref={(el) => { tabsRef.current[i] = el }} type="button" role="tab" id={`pet-tab-${x.key}`} aria-selected={on} aria-controls="pet-tabpanel"
                    tabIndex={on ? 0 : -1} onClick={() => onTab(x.key)} onKeyDown={(e) => onTabKey(e, i)}
                    style={{ height: 30, padding: '0 12px', border: 0, borderRadius: 9, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer', background: on ? t.accentBtn : 'transparent', color: on ? '#FFFFFF' : t.sub }}
                  >
                    {x.key === 'colecao' ? `Coleção (${view.pets.length})` : x.key === 'trocas' && view.trades.incoming.length > 0 ? `Trocas (${view.trades.incoming.length})` : x.name}
                  </button>
                )
              })}
            </div>
          )}
          <button ref={closeRef} type="button" aria-label="Fechar o painel do pet" onClick={onClose}
            style={{ width: 32, height: 32, borderRadius: 10, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
            <IconClose />
          </button>
        </div>
        <div id="pet-tabpanel" role="tabpanel" aria-labelledby={battle ? 'petpanel-h' : `pet-tab-${tab}`} className="ag-scroll" style={{ overflowY: 'auto', padding: '6px 18px 20px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}
          {battle ? (
            <Battle battle={battle} home={pet?.home ?? 'ninho'} busy={busy} onMove={(slot) => fight(api().petBattleMove(slot))} onLeave={() => act(api().leavePetBattle())} />
          ) : !pet ? null : tab === 'cuidar' ? (
            <PetMain pet={pet} ctx={ctx} />
          ) : tab === 'golpes' ? <Moves pet={pet} busy={busy} onSet={(m) => act(api().setPetMoves(pet.id, m))} />
            : tab === 'casinhas' ? <Homes view={view} pet={pet} busy={busy} onPick={(h) => act(api().setPetHome(pet.id, h), 'feliz')} />
              : tab === 'colecao' ? <Collection view={view} busy={busy} onPick={(id) => act(api().setActivePet(id), 'feliz')} />
                : tab === 'criacao' ? <Breeding view={view} busy={busy} onBreed={(a, b) => act(api().breedPets(a, b))} />
                  : tab === 'trocas' ? <Trades view={view} busy={busy} act={act} />
                  : <Fights view={view} pet={pet} busy={busy} onStart={(o) => fight(api().startPetBattle(o))} />}
        </div>
      </div>
    </div>
  )
}

function Btn({ children, onClick, disabled, primary, title, style }: { children: ReactNode; onClick: () => void; disabled?: boolean; primary?: boolean; title?: string; style?: CSSProperties }): JSX.Element {
  const t = useTheme()
  return (
    <button
      type="button" className="ag-btn" onClick={onClick} disabled={disabled} title={title}
      style={{ height: 36, padding: '0 14px', borderRadius: 10, border: primary ? 0 : `1px solid ${t.edge}`, background: primary ? t.accentBtn : t.fill, color: primary ? '#FFFFFF' : t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1, ...style }}
    >
      {children}
    </button>
  )
}

/** Fundo da casinha com o pet à frente. */
function Room({ home, width, height, children }: { home: string; width: number | string; height: number; children: ReactNode }): JSX.Element {
  const src = homeSrc(home)
  return (
    <div style={{ position: 'relative', width, height, flex: typeof width === 'number' ? `0 0 ${width}px` : undefined, borderRadius: 16, overflow: 'hidden', background: '#141821', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
      {src && <img src={src} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.82) saturate(1.05)' }} />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0) 45%, rgba(0,0,0,0.35) 100%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 6, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 12 }}>{children}</div>
    </div>
  )
}

function Bar({ label, value, color, max = 100, right }: { label: string; value: number; color: string; max?: number; right?: string }): JSX.Element {
  const t = useTheme()
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const low = max === 100 && value < 20
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: low ? t.warn : t.sub }}>
        <span>{label}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{right ?? `${Math.round(value)}%`}</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)} style={{ height: 8, borderRadius: 999, background: t.fill, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: color, transition: 'width .5s ease' }} />
      </div>
    </div>
  )
}

function ElementChip({ element, name }: { element: string; name?: string }): JSX.Element {
  const c = elColor(element)
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, background: `${c}26`, color: c, fontSize: 12, fontWeight: 700 }}>
      <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />{name ?? element}
    </span>
  )
}

function PetMain({ pet, ctx }: { pet: PetCardView; ctx: PetCtx }): JSX.Element {
  const t = useTheme()
  const { view, busy, anim, act } = ctx
  const pool = view.pool
  const feedCost = view.feedCost
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState(pet.nickname ?? '')
  useEffect(() => { setName(pet.nickname ?? ''); setRenaming(false) }, [pet.id, pet.nickname])
  const egg = !pet.hatched
  const action: PetAction = anim ?? (pet.sleeping ? 'dormir' : pet.mood === 'feliz' ? 'feliz' : 'parado')
  const meals = Math.floor(pool / feedCost)
  const into = pet.xp - pet.xpLevelStart
  const span = pet.xpNextLevel !== null ? pet.xpNextLevel - pet.xpLevelStart : 1
  const saveName = (): void => {
    act(api().renamePet(pet.id, name.trim() || null))
    setRenaming(false)
  }
  return (
    <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap', alignItems: 'stretch' }}>
      <Room home={pet.home} width={340} height={240}>
        <PetSprite
          speciesId={pet.speciesId} phase={pet.phase as PetPhase} action={egg ? 'parado' : action} rare={pet.rare} size={220}
          label={egg ? 'Ovo por chocar' : `${pet.name}, ${pet.speciesName}`}
        />
      </Room>
      <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          {renaming ? (
            <form onSubmit={(e) => { e.preventDefault(); saveName() }} style={{ display: 'flex', gap: 8 }}>
              <input
                autoFocus value={name} maxLength={16} aria-label="Nome do pet" placeholder={pet.speciesName}
                onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(false) }}
                style={{ height: 34, padding: '0 10px', borderRadius: 10, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 15, fontWeight: 700, width: 180 }}
              />
              <Btn primary onClick={saveName} disabled={busy}>Guardar</Btn>
            </form>
          ) : (
            <>
              <h3 style={{ margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: '-0.01em' }}>{egg ? 'Ovo misterioso' : pet.name}</h3>
              {!egg && <button type="button" onClick={() => setRenaming(true)} style={{ border: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}>{pet.nickname ? 'Mudar nome' : 'Dar nome'}</button>}
            </>
          )}
        </div>
        {egg ? (
          <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>Dá-lhe {feedCost} XP da reserva para chocar. O que sai lá de dentro é surpresa.</p>
        ) : (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 13, color: t.sub }}>
              <ElementChip element={pet.element} name={pet.elementName} />
              {pet.rare && <span style={{ padding: '3px 10px', borderRadius: 999, background: t.goldSoft, color: t.goldText, fontSize: 12, fontWeight: 700 }}>Raro</span>}
              <span>{pet.speciesName} · {pet.phaseName} · Nível {pet.level}</span>
            </div>
            <Bar
              label={pet.xpNextLevel !== null ? `XP para o nível ${pet.level + 1}` : 'Nível máximo'} color={t.accentBtn}
              value={pet.xpNextLevel !== null ? into : 1} max={span}
              right={pet.xpNextLevel !== null ? `${fmtNum(into)} / ${fmtNum(span)}` : `${fmtNum(pet.xp)} XP`}
            />
            <div style={{ maxWidth: 360 }}><CareRings pet={pet} ctx={ctx} /></div>
            <span style={{ fontSize: 12, color: pet.mood === 'triste' ? t.warn : t.sub }}>{pet.sleeping ? 'A dormir: a energia sobe sozinha.' : MOOD_LABEL[pet.mood]}</span>
          </>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
          {egg ? (
            <Btn primary disabled={busy || meals < 1} onClick={() => act(api().feedPet(pet.id), 'feliz')} title={meals < 1 ? `Precisas de ${feedCost} XP na reserva` : undefined}>Chocar · {feedCost} XP</Btn>
          ) : meals > 1 && (
            <Btn disabled={busy || pet.sleeping} onClick={() => act(api().feedPet(pet.id, true), 'comer')}>Dar a reserva toda ({fmtNum(meals * feedCost)} XP)</Btn>
          )}
        </div>
      </div>
    </div>
  )
}

/** linha pequena com o elemento do golpe */
function MoveMeta({ m }: { m: PetMoveView }): JSX.Element {
  const t = useTheme()
  return (
    <span style={{ fontSize: 11, color: t.sub, fontVariantNumeric: 'tabular-nums', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ color: elColor(m.element), fontWeight: 700 }}>● {m.elementName}</span>
      {m.power > 0 && <span>Poder {m.power}</span>}
      {m.power > 0 && m.accuracy < 100 && <span>Precisão {m.accuracy}%</span>}
      <span>{m.maxPp} usos</span>
    </span>
  )
}

function Moves({ pet, busy, onSet }: { pet: PetCardView; busy: boolean; onSet: (moves: PetMoveKind[]) => void }): JSX.Element {
  const t = useTheme()
  const [hint, setHint] = useState<string | null>(null)
  if (!pet.hatched) return <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Os golpes aparecem quando o ovo chocar.</p>
  const equipped = pet.learnset.filter((m) => m.equipped).map((m) => m.kind)
  const toggle = (m: PetLearnView): void => {
    if (m.equipped) {
      if (equipped.length <= 1) return setHint('Leva pelo menos um golpe para a luta.')
      setHint(null)
      return onSet(equipped.filter((k) => k !== m.kind))
    }
    if (equipped.length >= MAX_MOVES) return setHint(`Já levas ${MAX_MOVES} golpes: tira um primeiro.`)
    setHint(null)
    onSet([...equipped, m.kind])
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Leva até {MAX_MOVES} golpes para a luta ({equipped.length} de {MAX_MOVES}). O golpe rápido aprende-se em Jovem e o de outro elemento em Adulto.
      </p>
      {hint && <p role="status" style={{ margin: 0, fontSize: 13, color: t.warn }}>{hint}</p>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
        {pet.learnset.map((m) => (
          <div key={m.kind} style={{ padding: '12px 14px', borderRadius: 14, border: `1px solid ${m.equipped ? t.accentText : t.sep}`, display: 'flex', flexDirection: 'column', gap: 6, opacity: m.learned ? 1 : 0.55 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline' }}>
              <strong style={{ fontSize: 14 }}>{m.name}</strong>
              <span style={{ fontSize: 11, color: t.sub }}>{m.kindName}</span>
            </div>
            <MoveMeta m={m} />
            <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.4, flex: 1 }}>{m.description}</span>
            {m.learned ? (
              <div>
                <Btn primary={m.equipped} disabled={busy} onClick={() => toggle(m)} title={m.equipped ? 'Deixar este golpe de fora' : 'Levar este golpe para a luta'}>
                  {m.equipped ? 'Vai para a luta' : 'Levar para a luta'}
                </Btn>
              </div>
            ) : (
              <span style={{ fontSize: 12, color: t.sub, display: 'flex', alignItems: 'center', gap: 6 }}><IconLock size={13} /> Aprende em {m.learnPhaseName}</span>
            )}
          </div>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: 12, color: t.sub }}>Os golpes ficam mais fortes quando o pet muda de fase (Jovem no nível 10, Adulto no 25, Lenda no 40).</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
        {(Object.keys(STAT_LABEL) as (keyof typeof STAT_LABEL)[]).map((k) => (
          <div key={k} title={`Genes: ${pet.genes[k]} de 31`} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 12, color: t.sub }}>{STAT_LABEL[k]}</span>
            <span style={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{pet.stats[k]} <span style={{ fontSize: 11, fontWeight: 500, color: t.sub }}>genes {pet.genes[k]}/31</span></span>
          </div>
        ))}
      </div>
      <span style={{ fontSize: 12, color: t.sub }}>{pet.wins} vitórias · {pet.losses} derrotas</span>
    </div>
  )
}

function Homes({ view, pet, busy, onPick }: { view: PetsView; pet: PetCardView; busy: boolean; onPick: (id: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 10 }}>
      {view.homes.map((h) => {
        const on = pet.home === h.id
        return (
          <button
            key={h.id} type="button" disabled={!h.unlocked || busy || on} aria-pressed={on}
            aria-label={h.unlocked ? `Mudar para ${h.name}` : `${h.name}: abre quando um pet chegar ao nível ${h.level}`}
            onClick={() => onPick(h.id)}
            style={{ position: 'relative', height: 104, padding: 0, borderRadius: 14, overflow: 'hidden', border: 0, cursor: h.unlocked && !on ? 'pointer' : 'default', boxShadow: on ? `0 0 0 3px ${t.ring}` : `inset 0 0 0 1px ${t.sep}`, background: '#141821' }}
          >
            {homeSrc(h.id) && <img src={homeSrc(h.id)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: h.unlocked ? 'none' : 'grayscale(1) brightness(0.45)' }} />}
            <span style={{ position: 'absolute', left: 8, bottom: 8, padding: '3px 9px', borderRadius: 999, background: 'rgba(8,9,12,0.65)', color: '#FFFFFF', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {!h.unlocked && <IconLock size={11} />}{h.name}{!h.unlocked && ` · Nv. ${h.level}`}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Coleção à maneira da proposta C: os teus pets em cima e, por baixo, as 25 espécies. As que tens
 * aparecem a cores, as que já viste num amigo aparecem esbatidas e as outras são silhuetas com "?".
 */
function Collection({ view, busy, onPick }: { view: PetsView; busy: boolean; onPick: (id: string) => void }): JSX.Element {
  const t = useTheme()
  const owned = new Set(view.pets.filter((p) => p.hatched).map((p) => p.speciesId))
  const seen = new Set(view.friends.map((f) => f.pet.speciesId))
  const found = SPECIES.filter((sp) => owned.has(sp.id)).length
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <section aria-labelledby="pet-col-mine" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <h3 id="pet-col-mine" style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Os teus pets</h3>
          <span style={{ fontSize: 12, color: t.sub }}>{view.pets.length} de 12</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(132px, 1fr))', gap: 10 }}>
          {view.pets.map((p) => {
            const on = view.active?.id === p.id
            return (
              <button
                key={p.id} type="button" aria-pressed={on} disabled={busy || on} onClick={() => onPick(p.id)}
                aria-label={on ? `${p.hatched ? p.name : 'Ovo'}: pet ativo` : `Mostrar ${p.hatched ? p.name : 'o ovo'} no perfil`}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 8px', borderRadius: 14, border: 0, background: on ? t.accentSoft : t.fill, boxShadow: on ? `inset 0 0 0 1px ${t.ring}` : 'none', color: t.text, font: 'inherit', cursor: on ? 'default' : 'pointer' }}
              >
                <PetSprite speciesId={p.speciesId} phase={p.phase as PetPhase} rare={p.rare} size={80} action={p.sleeping ? 'dormir' : 'parado'} />
                <strong style={{ fontSize: 13 }}>{p.hatched ? p.name : 'Ovo'}</strong>
                <span style={{ fontSize: 11, color: t.sub, display: 'flex', alignItems: 'center', gap: 5 }}>
                  {p.hatched && <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, background: elColor(p.element) }} />}
                  {p.hatched ? `${p.speciesName} · Nv. ${p.level}` : 'Por chocar'}
                </span>
              </button>
            )
          })}
        </div>
        <span style={{ fontSize: 12, color: t.sub }}>O pet ativo é o que aparece no teu perfil e o que os teus amigos podem desafiar.</span>
      </section>
      <section aria-labelledby="pet-col-dex" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
          <h3 id="pet-col-dex" style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>Espécies</h3>
          <span style={{ fontSize: 12, color: t.sub }}>{found} de {SPECIES.length} descobertas</span>
        </div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))', gap: 8 }}>
          {SPECIES.map((sp) => {
            const mine = owned.has(sp.id)
            const friend = !mine && seen.has(sp.id)
            const known = mine || friend
            const state = mine ? 'Tens' : friend ? 'Vista num amigo' : 'Por descobrir'
            return (
              <li key={sp.id} aria-label={known ? `${sp.name}: ${state}` : 'Espécie por descobrir'}
                style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, padding: '8px 6px 8px', borderRadius: 12, background: t.fill, boxShadow: mine ? `inset 0 0 0 1px ${t.edge}` : 'none' }}>
                <div aria-hidden="true" style={{ filter: known ? (friend ? 'saturate(0.35) opacity(0.6)' : 'none') : 'brightness(0) opacity(0.35)' }}>
                  <PetSprite speciesId={sp.id} phase="adulto" size={64} />
                </div>
                {!known && <span aria-hidden="true" style={{ position: 'absolute', top: 26, fontSize: 18, fontWeight: 700, color: t.sub }}>?</span>}
                <span style={{ fontSize: 12, fontWeight: 600, color: known ? t.text : t.sub, display: 'flex', alignItems: 'center', gap: 5 }}>
                  {known && <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, background: elColor(sp.element) }} />}
                  {known ? sp.name : '???'}
                </span>
                <span style={{ fontSize: 10.5, color: t.sub }}>{state}</span>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}

function Breeding({ view, busy, onBreed }: { view: PetsView; busy: boolean; onBreed: (a: string, b: string) => void }): JSX.Element {
  const t = useTheme()
  const ready = view.pets.filter((p) => p.hatched && p.level >= view.breedMinLevel && p.breedReadyAt === null)
  const [a, setA] = useState<string>('')
  const [b, setB] = useState<string>('')
  useEffect(() => {
    if (!ready.some((p) => p.id === a)) setA(ready[0]?.id ?? '')
    if (!ready.some((p) => p.id === b) || b === a) setB(ready.find((p) => p.id !== (ready.some((x) => x.id === a) ? a : ready[0]?.id))?.id ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])
  const select: CSSProperties = { height: 36, padding: '0 10px', borderRadius: 10, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Dois pets no nível {view.breedMinLevel} ou mais podem ter um ovo. Sai da espécie de um dos pais, cada gene vem de um deles com uma pequena mutação, e um pai raro dá mais hipóteses de cores raras. Custa {fmtNum(view.breedCost)} XP da reserva e cada pai descansa 7 dias.
      </p>
      {ready.length < 2 ? (
        <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Ainda não tens dois pets prontos ({ready.length} de 2).</p>
      ) : (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select aria-label="Primeiro pai" value={a} onChange={(e) => setA(e.target.value)} style={select}>
            {ready.map((p) => <option key={p.id} value={p.id}>{p.name} · Nv. {p.level}</option>)}
          </select>
          <span style={{ color: t.sub }}>+</span>
          <select aria-label="Segundo pai" value={b} onChange={(e) => setB(e.target.value)} style={select}>
            {ready.filter((p) => p.id !== a).map((p) => <option key={p.id} value={p.id}>{p.name} · Nv. {p.level}</option>)}
          </select>
          <Btn primary disabled={busy || !a || !b || a === b || view.pool < view.breedCost} onClick={() => onBreed(a, b)}>
            Ter um ovo · {fmtNum(view.breedCost)} XP
          </Btn>
        </div>
      )}
      <span style={{ fontSize: 12, color: t.sub }}>Para trocar um pet ou um ovo com um amigo, vai a Trocas.</span>
    </div>
  )
}

function TradePetLine({ pet, label }: { pet: PetCardView; label: string }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <PetSprite speciesId={pet.speciesId} phase={pet.phase as PetPhase} rare={pet.rare} size={64} />
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pet.hatched ? pet.name : 'Ovo'}</strong>
        <span style={{ fontSize: 11, color: t.sub, display: 'flex', alignItems: 'center', gap: 5 }}>
          {pet.hatched && <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 4, background: elColor(pet.element) }} />}
          {pet.hatched ? `${pet.speciesName} · Nv. ${pet.level}` : 'Só se sabe o que é ao chocar'}
        </span>
        <span style={{ fontSize: 11, color: t.sub }}>{label}</span>
      </div>
    </div>
  )
}

/** Trocar pets e ovos com amigos: o pet ativo não se troca. */
function Trades({ view, busy, act }: { view: PetsView; busy: boolean; act: PetCtx['act'] }): JSX.Element {
  const t = useTheme()
  const tr = view.trades
  const tradeable = view.pets.filter((p) => p.id !== view.active?.id)
  const [friend, setFriend] = useState('')
  const [mine, setMine] = useState('')
  const [give, setGive] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!view.friends.some((f) => f.friendId === friend)) setFriend(view.friends[0]?.friendId ?? '')
    if (!tradeable.some((p) => p.id === mine)) setMine(tradeable[0]?.id ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])
  const label = (p: PetCardView): string => (p.hatched ? `${p.name} · Nv. ${p.level}` : 'Ovo por chocar')
  const select: CSSProperties = { height: 36, padding: '0 10px', borderRadius: 10, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, maxWidth: 220 }
  const box: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, border: `1px solid ${t.sep}`, flexWrap: 'wrap' }
  const h3: CSSProperties = { margin: '6px 0 0', fontSize: 14, fontWeight: 700 }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Troca um pet ou um ovo com um amigo do Discord. Tu escolhes o que dás e o amigo escolhe o que te dá em troca; só acontece se os dois aceitarem. O pet leva o nível, os golpes e o nome. O teu pet ativo não se troca.
      </p>
      {!tr.available && <p style={{ margin: 0, fontSize: 13, color: t.warn }}>Liga o Discord em Definições, com o perfil partilhado, para trocar pets com amigos.</p>}

      {tr.incoming.length > 0 && (
        <section aria-labelledby="pet-tr-in" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 id="pet-tr-in" style={h3}>Propostas para ti</h3>
          {tr.incoming.map((r) => {
            const chosen = give[r.id] && tradeable.some((p) => p.id === give[r.id]) ? give[r.id] : tradeable[0]?.id ?? ''
            return (
              <div key={r.id} style={box}>
                <div style={{ flex: '1 1 220px', minWidth: 0 }}><TradePetLine pet={r.pet} label={`${r.fromName} propõe-te`} /></div>
                {tradeable.length === 0 ? (
                  <span style={{ fontSize: 12, color: t.sub }}>Precisas de outro pet além do ativo para dar em troca.</span>
                ) : (
                  <select aria-label={`O pet que dás a ${r.fromName}`} value={chosen} onChange={(e) => setGive({ ...give, [r.id]: e.target.value })} style={select}>
                    {tradeable.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
                  </select>
                )}
                <div style={{ display: 'flex', gap: 8 }}>
                  <Btn primary disabled={busy || !tr.available || !chosen} onClick={() => act(api().answerPetTrade(r.id, true, chosen))}>Aceitar</Btn>
                  <Btn disabled={busy || !tr.available} onClick={() => act(api().answerPetTrade(r.id, false))}>Recusar</Btn>
                </div>
              </div>
            )
          })}
        </section>
      )}

      <section aria-labelledby="pet-tr-new" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h3 id="pet-tr-new" style={h3}>Propor uma troca</h3>
        {view.friends.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Quando os teus amigos do Discord tiverem um pet no Gambit, aparecem aqui.</p>
        ) : tradeable.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Precisas de outro pet além do ativo: o ativo não se troca.</p>
        ) : (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <select aria-label="O pet que propões" value={mine} onChange={(e) => setMine(e.target.value)} style={select}>
              {tradeable.map((p) => <option key={p.id} value={p.id}>{label(p)}</option>)}
            </select>
            <span style={{ color: t.sub, fontSize: 13 }}>para</span>
            <select aria-label="O amigo" value={friend} onChange={(e) => setFriend(e.target.value)} style={select}>
              {view.friends.map((f) => <option key={f.friendId} value={f.friendId}>{f.friendName}</option>)}
            </select>
            <Btn primary disabled={busy || !tr.available || !mine || !friend} onClick={() => act(api().proposePetTrade(mine, friend))}>Propor troca</Btn>
          </div>
        )}
      </section>

      {(tr.outgoing.length > 0 || tr.pending.length > 0) && (
        <section aria-labelledby="pet-tr-out" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 id="pet-tr-out" style={h3}>À espera</h3>
          {tr.outgoing.map((o) => (
            <div key={o.id} style={box}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <TradePetLine pet={o.pet} label={o.cancelling ? `A cancelar a proposta a ${o.toName}…` : `Proposto a ${o.toName}, à espera de resposta`} />
              </div>
              <Btn disabled={busy || o.cancelling} onClick={() => act(api().cancelPetTrade(o.id))}>Cancelar</Btn>
            </div>
          ))}
          {tr.pending.map((p) => (
            <span key={p.id} style={{ fontSize: 12, color: t.sub }}>A guardar a tua resposta a {p.fromName}: segue quando houver ligação.</span>
          ))}
          <span style={{ fontSize: 12, color: t.sub }}>Enquanto espera, o pet proposto fica de parte. Se cancelares, volta daqui a 2 minutos.</span>
        </section>
      )}

      {tr.log.length > 0 && (
        <section aria-labelledby="pet-tr-log" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h3 id="pet-tr-log" style={h3}>Últimas trocas</h3>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, color: t.sub }}>
            {tr.log.map((l, i) => <li key={`${l.at}-${i}`}>{l.text}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}

function Fights({ view, pet, busy, onStart }: { view: PetsView; pet: PetCardView; busy: boolean; onStart: (o: PetOpponent) => void }): JSX.Element {
  const t = useTheme()
  const blocked = !pet.hatched ? 'Precisas de um pet já nascido para lutar.' : pet.sleeping ? 'O teu pet está a dormir.' : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Lutas por turnos com os golpes que escolheste em Golpes. Cada elemento ganha a dois e perde com outros dois. Contra amigos a luta é justa: os dois lutam ao nível do mais alto, cada um com os golpes da sua fase. Um pet feliz luta um pouco melhor.
        {' '}{view.battlesWithXpLeft > 0 ? `Hoje ainda ganhas XP em ${view.battlesWithXpLeft} ${view.battlesWithXpLeft === 1 ? 'luta' : 'lutas'}.` : 'Hoje já não ganhas XP nas lutas, mas podes treinar à vontade.'}
      </p>
      {blocked && <p style={{ margin: 0, fontSize: 13, color: t.warn }}>{blocked}</p>}
      <div><Btn primary disabled={busy || !!blocked} onClick={() => onStart({ kind: 'treino' })}>Treinar com um pet selvagem</Btn></div>
      <h3 style={{ margin: '6px 0 0', fontSize: 14, fontWeight: 700 }}>Pets dos amigos</h3>
      {view.friends.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Quando os teus amigos do Discord tiverem um pet no Gambit, aparecem aqui para os desafiares.</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
          {view.friends.map((f) => (
            <div key={f.friendId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, border: `1px solid ${t.sep}` }}>
              <PetSprite speciesId={f.pet.speciesId} phase={f.pet.phase} rare={f.pet.rare} size={64} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.pet.nickname || f.speciesName}</strong>
                <span style={{ fontSize: 11, color: t.sub }}>de {f.friendName} · Nv. {f.pet.level}</span>
              </div>
              <Btn disabled={busy || !!blocked} onClick={() => onStart({ kind: 'amigo', friendId: f.friendId })}>Desafiar</Btn>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function FighterCard({ f, align }: { f: PetFighterView; align: 'left' | 'right' }): JSX.Element {
  const t = useTheme()
  const pct = f.maxHp > 0 ? (f.hp / f.maxHp) * 100 : 0
  const color = pct > 50 ? '#7ED492' : pct > 20 ? '#E8C26A' : '#FF6B6B'
  return (
    <div style={{ width: 230, maxWidth: '100%', padding: '8px 12px', borderRadius: 12, background: 'rgba(8,9,12,0.62)', color: '#FFFFFF', display: 'flex', flexDirection: 'column', gap: 5, textAlign: align }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
        <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</strong>
        <span style={{ opacity: 0.8 }}>Nv. {f.level}</span>
      </div>
      <div role="progressbar" aria-label={`Vida de ${f.name}`} aria-valuemin={0} aria-valuemax={f.maxHp} aria-valuenow={f.hp} style={{ height: 8, borderRadius: 999, background: 'rgba(255,255,255,0.16)', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width .6s ease, background .3s ease' }} />
      </div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11, flexWrap: 'wrap', justifyContent: align === 'right' ? 'flex-end' : 'flex-start' }}>
        <span style={{ fontVariantNumeric: 'tabular-nums', opacity: 0.85 }}>{f.hp}/{f.maxHp}</span>
        <span style={{ color: elColor(f.element), fontWeight: 700 }}>● {isElement(f.element) ? ELEMENT_NAMES[f.element] : f.element}</span>
        {f.status && <span style={{ padding: '1px 7px', borderRadius: 999, background: t.warnSoft, color: t.warn }}>{STATUS_LABEL[f.status]}</span>}
        {f.counter && <span style={{ padding: '1px 7px', borderRadius: 999, background: 'rgba(140,169,255,0.2)', color: '#A9BEFF' }}>Contra-ataque</span>}
        {(Object.keys(STAGE_LABEL) as (keyof typeof STAGE_LABEL)[]).filter((k) => f.stages[k] !== 0).map((k) => (
          <span key={k} style={{ padding: '1px 7px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', fontVariantNumeric: 'tabular-nums' }}>
            {STAGE_LABEL[k]} {f.stages[k] > 0 ? '+' : '−'}{Math.abs(f.stages[k])}
          </span>
        ))}
      </div>
    </div>
  )
}

function Battle({ battle, home, busy, onMove, onLeave }: { battle: PetBattleView; home: string; busy: boolean; onMove: (slot: number) => void; onLeave: () => void }): JSX.Element {
  const t = useTheme()
  const over = battle.winner !== null
  const youAction: PetAction = over ? (battle.winner === 'you' ? 'feliz' : 'dormir') : 'parado'
  const foeAction: PetAction = over ? (battle.winner === 'foe' ? 'feliz' : 'dormir') : 'parado'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Luta: {battle.opponentLabel}</h3>
        <span style={{ fontSize: 12, color: t.sub }}>{battle.fairLevel !== null ? `Luta justa, os dois no nível ${battle.fairLevel} · ` : ''}Turno {battle.turn}</span>
      </div>
      <div style={{ position: 'relative', height: 300, borderRadius: 16, overflow: 'hidden', background: '#141821' }}>
        {homeSrc(home) && <img src={homeSrc(home)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(2px) brightness(0.6)', transform: 'scale(1.05)' }} />}
        <div style={{ position: 'absolute', left: 16, top: 14 }}><FighterCard f={battle.foe} align="left" /></div>
        <div style={{ position: 'absolute', right: '10%', top: 18 }}>
          <PetSprite speciesId={battle.foe.speciesId} phase={battle.foe.phase} rare={battle.foe.rare} action={foeAction} size={190} flip label={battle.foe.name} />
        </div>
        <div style={{ position: 'absolute', left: '8%', bottom: -6 }}>
          <PetSprite speciesId={battle.you.speciesId} phase={battle.you.phase} rare={battle.you.rare} action={youAction} size={230} label={battle.you.name} />
        </div>
        <div style={{ position: 'absolute', right: 16, bottom: 14 }}><FighterCard f={battle.you} align="right" /></div>
      </div>
      <div aria-live="polite" style={{ minHeight: 40, padding: '8px 12px', borderRadius: 12, background: t.fill, fontSize: 13, lineHeight: 1.5 }}>
        {battle.log.length ? battle.log.map((l, i) => <div key={`${battle.turn}-${i}`}>{l}</div>) : <span style={{ color: t.sub }}>Escolhe um golpe.</span>}
      </div>
      {over ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 16 }}>{battle.winner === 'you' ? 'Ganhaste!' : 'Perdeste desta vez.'}</strong>
          {battle.xpGained !== null && <span style={{ fontSize: 13, color: t.sub }}>{battle.xpGained > 0 ? `O teu pet ganhou ${battle.xpGained} XP.` : 'Hoje já não há XP das lutas.'}</span>}
          <Btn primary onClick={onLeave} disabled={busy}>Voltar</Btn>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
            {battle.moves.map((m, slot) => (
              <button
                key={m.name} type="button" className="ag-btn" disabled={busy} onClick={() => onMove(slot)}
                title={m.description}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 12px', borderRadius: 12, border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', textAlign: 'left', cursor: busy ? 'wait' : 'pointer', opacity: m.pp === 0 ? 0.55 : 1 }}
              >
                <strong style={{ fontSize: 14 }}>{m.name}</strong>
                <span style={{ fontSize: 11, color: t.sub, display: 'flex', gap: 6, flexWrap: 'wrap', fontVariantNumeric: 'tabular-nums' }}>
                  <span style={{ color: elColor(m.element), fontWeight: 700 }}>●</span>
                  <span>{m.kindName}{m.power > 0 ? ` · Poder ${m.power}` : ''}</span>
                  <span>{m.pp}/{m.maxPp}</span>
                </span>
              </button>
            ))}
          </div>
          <div><Btn onClick={onLeave} disabled={busy}>Fugir</Btn></div>
        </div>
      )}
    </div>
  )
}
