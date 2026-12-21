import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { PetBattleView, PetCardView, PetFighterView, PetMoveView, PetOpponent, PetsView } from '../../../shared/api'
import { ELEMENT_COLORS, ELEMENT_NAMES, isElement } from '../../../shared/pets/elements'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { pane } from '../glass'
import { PETS_CSS, PetSprite, homeSrc, type PetAction, type PetPhase } from '../pets'
import { useTheme } from '../theme'
import { Segmented } from './ui'
import { IconLock } from './Icons'

type Tab = 'golpes' | 'casinhas' | 'colecao' | 'criacao' | 'lutas'

const KIND_LABEL: Record<PetMoveView['kind'], string> = { basico: 'Básico', forte: 'Forte', defesa: 'Defesa', apoio: 'Apoio' }
const STAT_LABEL = { hp: 'Vida', atk: 'Ataque', def: 'Defesa', spd: 'Velocidade' } as const
const STATUS_LABEL: Record<NonNullable<PetFighterView['status']>, string> = { queimado: 'Queimado', paralisado: 'Paralisado', congelado: 'Congelado', adormecido: 'A dormir' }
const MOOD_LABEL: Record<PetCardView['mood'], string> = { feliz: 'Está feliz', normal: 'Está bem', triste: 'Está em baixo: precisa de cuidados' }

const elColor = (e: string): string => (isElement(e) ? ELEMENT_COLORS[e] : '#A3A8B5')

function errorText(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e)
  return m.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') || 'Não foi possível fazer isso agora.'
}

/** Secção do perfil com o pet: ovo, cuidados, casinhas, coleção, criação e lutas. */
export function PetSection(): JSX.Element | null {
  const t = useTheme()
  const { data, reload } = useData((a) => a.getPets(), [])
  const [view, setView] = useState<PetsView | null>(null)
  const [battle, setBattle] = useState<PetBattleView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [anim, setAnim] = useState<PetAction | null>(null)
  const [tab, setTab] = useState<Tab>('golpes')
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

  const pet = view.active
  return (
    <section aria-labelledby="pet-h" style={{ borderRadius: 20, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 18, ...pane(t) }}>
      <style>{PETS_CSS}</style>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h2 id="pet-h" style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}>Companheiro</h2>
          <span style={{ fontSize: 13, color: t.sub }}>Alimenta-se do XP das tuas conquistas e dos desafios.</span>
        </div>
        {view.started && (
          <span title="XP ganho desde que recebeste o ovo e ainda não dado aos pets" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, background: t.accentSoft, color: t.accentText, fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            Reserva: {fmtNum(view.pool)} XP
          </span>
        )}
      </div>
      {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{error}</p>}

      {!view.started ? (
        <EggOffer busy={busy} onReceive={() => act(api().receivePetEgg(), 'feliz')} />
      ) : battle ? (
        <Battle
          battle={battle} home={pet?.home ?? 'ninho'} busy={busy}
          onMove={(slot) => fight(api().petBattleMove(slot))}
          onLeave={() => act(api().leavePetBattle())}
        />
      ) : pet ? (
        <>
          <PetMain pet={pet} pool={view.pool} feedCost={view.feedCost} busy={busy} anim={anim} act={act} />
          <Segmented<Tab>
            label="Mais sobre o pet" value={tab} onChange={setTab}
            options={[
              { value: 'golpes', label: 'Golpes' },
              { value: 'casinhas', label: 'Casinhas' },
              { value: 'colecao', label: `Coleção (${view.pets.length})` },
              { value: 'criacao', label: 'Criação' },
              { value: 'lutas', label: 'Lutas' }
            ]}
          />
          {tab === 'golpes' && <Moves pet={pet} />}
          {tab === 'casinhas' && <Homes view={view} pet={pet} busy={busy} onPick={(h) => act(api().setPetHome(pet.id, h), 'feliz')} />}
          {tab === 'colecao' && <Collection view={view} busy={busy} onPick={(id) => act(api().setActivePet(id), 'feliz')} />}
          {tab === 'criacao' && <Breeding view={view} busy={busy} onBreed={(a, b) => act(api().breedPets(a, b))} />}
          {tab === 'lutas' && <Fights view={view} pet={pet} busy={busy} onStart={(o) => fight(api().startPetBattle(o))} />}
        </>
      ) : null}
    </section>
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

function EggOffer({ busy, onReceive }: { busy: boolean; onReceive: () => void }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
      <Room home="ninho" height={190} width={260}>
        <PetSprite speciesId="ouro" phase="ovo" size={170} />
      </Room>
      <div style={{ flex: '1 1 280px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Tens um ovo à tua espera</h3>
        <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
          Sai um de 25 companheiros, ao acaso, e muito raramente um com cores raras. Alimenta-o com o XP que ganhas a jogar: cresce, muda de fase, aprende golpes mais fortes e pode lutar com os pets dos teus amigos.
        </p>
        <p style={{ margin: 0, fontSize: 12, color: t.sub }}>Começas com uma reserva de 10% do teu XP (até 5 000 XP).</p>
        <div><Btn primary onClick={onReceive} disabled={busy}>Receber o ovo</Btn></div>
      </div>
    </div>
  )
}

/** Fundo da casinha com o pet à frente. */
function Room({ home, width, height, children }: { home: string; width: number | string; height: number; children: ReactNode }): JSX.Element {
  const src = homeSrc(home)
  return (
    <div style={{ position: 'relative', width, height, flex: typeof width === 'number' ? `0 0 ${width}px` : undefined, borderRadius: 16, overflow: 'hidden', background: '#141821', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.08)' }}>
      {src && <img src={src} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(1.5px) brightness(0.72) saturate(1.1)', transform: 'scale(1.04)' }} />}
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

function PetMain({ pet, pool, feedCost, busy, anim, act }: {
  pet: PetCardView; pool: number; feedCost: number; busy: boolean; anim: PetAction | null
  act: (p: Promise<PetsView>, a?: PetAction) => void
}): JSX.Element {
  const t = useTheme()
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
              {!egg && <button type="button" onClick={() => setRenaming(true)} style={{ border: 0, background: 'none', color: t.accentText, font: 'inherit', fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 0 }}>Mudar nome</button>}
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
              <Bar label="Fome" value={pet.needs.food} color="#F0A45A" />
              <Bar label="Higiene" value={pet.needs.clean} color="#7CC8F0" />
              <Bar label="Energia" value={pet.needs.energy} color="#B6E07E" />
            </div>
            <span style={{ fontSize: 12, color: pet.mood === 'triste' ? t.warn : t.sub }}>{pet.sleeping ? 'A dormir: a energia sobe sozinha.' : MOOD_LABEL[pet.mood]}</span>
          </>
        )}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto' }}>
          <Btn primary disabled={busy || meals < 1 || pet.sleeping} onClick={() => act(api().feedPet(pet.id), 'comer')} title={meals < 1 ? `Precisas de ${feedCost} XP na reserva` : undefined}>
            {egg ? `Chocar · ${feedCost} XP` : `Alimentar · ${feedCost} XP`}
          </Btn>
          {!egg && meals > 1 && (
            <Btn disabled={busy || pet.sleeping} onClick={() => act(api().feedPet(pet.id, true), 'comer')}>Dar a reserva toda ({fmtNum(meals * feedCost)} XP)</Btn>
          )}
          {!egg && <Btn disabled={busy || pet.sleeping} onClick={() => act(api().bathePet(pet.id), 'banho')}>Dar banho</Btn>}
          {!egg && <Btn disabled={busy} onClick={() => act(api().setPetSleeping(pet.id, !pet.sleeping), pet.sleeping ? 'feliz' : 'dormir')}>{pet.sleeping ? 'Acordar' : 'Pôr a dormir'}</Btn>}
        </div>
      </div>
    </div>
  )
}

function Moves({ pet }: { pet: PetCardView }): JSX.Element {
  const t = useTheme()
  if (!pet.hatched) return <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Os golpes aparecem quando o ovo chocar.</p>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 10 }}>
        {pet.moves.map((m) => (
          <div key={m.name} style={{ padding: '12px 14px', borderRadius: 14, border: `1px solid ${t.sep}`, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <strong style={{ fontSize: 14 }}>{m.name}</strong>
              <span style={{ fontSize: 11, color: t.sub }}>{KIND_LABEL[m.kind]}</span>
            </div>
            <span style={{ fontSize: 12, color: t.sub, lineHeight: 1.4 }}>{m.description}</span>
            <span style={{ fontSize: 11, color: t.sub, fontVariantNumeric: 'tabular-nums' }}>
              {m.power > 0 ? `Poder ${m.power} · Precisão ${m.accuracy}% · ` : ''}{m.maxPp} usos por luta
            </span>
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

function Collection({ view, busy, onPick }: { view: PetsView; busy: boolean; onPick: (id: string) => void }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10 }}>
        {view.pets.map((p) => {
          const on = view.active?.id === p.id
          return (
            <button
              key={p.id} type="button" aria-pressed={on} disabled={busy || on} onClick={() => onPick(p.id)}
              aria-label={on ? `${p.hatched ? p.name : 'Ovo'}: pet ativo` : `Mostrar ${p.hatched ? p.name : 'o ovo'} no perfil`}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '10px 8px', borderRadius: 14, border: 0, background: on ? t.accentSoft : t.fill, boxShadow: on ? `inset 0 0 0 1px ${t.ring}` : 'none', color: t.text, font: 'inherit', cursor: on ? 'default' : 'pointer' }}
            >
              <PetSprite speciesId={p.speciesId} phase={p.phase as PetPhase} rare={p.rare} size={84} action={p.sleeping ? 'dormir' : 'parado'} />
              <strong style={{ fontSize: 13 }}>{p.hatched ? p.name : 'Ovo'}</strong>
              <span style={{ fontSize: 11, color: t.sub }}>{p.hatched ? `${p.speciesName} · Nv. ${p.level}` : 'Por chocar'}</span>
            </button>
          )
        })}
      </div>
      <span style={{ fontSize: 12, color: t.sub }}>O pet ativo é o que aparece no teu perfil e o que os teus amigos podem desafiar. Cabem 12 na coleção.</span>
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
      <span style={{ fontSize: 12, color: t.sub }}>Trocas com amigos chegam numa próxima versão.</span>
    </div>
  )
}

function Fights({ view, pet, busy, onStart }: { view: PetsView; pet: PetCardView; busy: boolean; onStart: (o: PetOpponent) => void }): JSX.Element {
  const t = useTheme()
  const blocked = !pet.hatched ? 'Precisas de um pet já nascido para lutar.' : pet.sleeping ? 'O teu pet está a dormir.' : null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
        Lutas por turnos com os 4 golpes. Cada elemento ganha a dois e perde com outros dois. Um pet feliz luta um pouco melhor.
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
        {f.shielded && <span style={{ padding: '1px 7px', borderRadius: 999, background: 'rgba(140,169,255,0.2)', color: '#A9BEFF' }}>Escudo</span>}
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
        <span style={{ fontSize: 12, color: t.sub }}>Turno {battle.turn}</span>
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
                <span style={{ fontSize: 11, color: t.sub }}>{KIND_LABEL[m.kind]}{m.power > 0 ? ` · Poder ${m.power}` : ''} · {m.pp}/{m.maxPp}</span>
              </button>
            ))}
          </div>
          <div><Btn onClick={onLeave} disabled={busy}>Fugir</Btn></div>
        </div>
      )}
    </div>
  )
}
