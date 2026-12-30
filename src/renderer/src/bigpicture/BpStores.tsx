import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import type { AccountId, ConnectAccountResult, DevicesView, SettingsView } from '../../../shared/api'
import { moveInGrid, type PadGlyphs } from '../../../shared/gamepad'
import { GENERAL_ONLY, api, useData } from '../data'
import type { PadEvent } from '../gamepad'
import { ACCOUNT_NAMES, CONNECT_ERRORS } from '../screens/Accounts'
import { KEY_ERRORS } from '../screens/SteamKeyGuide'
import { PadGlyph, T } from './pieces'

/** Ligar as lojas sem sair do Big Picture: a grelha, a página de login da loja com o comando a fazer de rato, e a chave da Steam. */

export type StoreId = 'steam' | AccountId
const ORDER: StoreId[] = ['steam', 'epic', 'gog', 'xbox', 'ubisoft', 'ea', 'rockstar', 'psn', 'nintendo']
const COLS = 3
const SEEN = 'ourox:bp-lojas'
export const storeName = (id: StoreId): string => (id === 'steam' ? 'Steam' : ACCOUNT_NAMES[id])

export interface StoreState { id: StoreId; text: string; linked: boolean; bad: boolean }
export function storeStates(s: SettingsView): StoreState[] {
  return ORDER.flatMap((id): StoreState[] => {
    if (id === 'steam') {
      if (s.steamFrom !== null) return [{ id, text: `Ligada em ${s.steamFrom}`, linked: true, bad: false }]
      if (!s.hasKey) return [{ id, text: 'Falta a chave', linked: false, bad: false }]
      const bad = s.steamStatus === 'chave' || s.steamStatus === 'perfil-privado' || s.steamStatus === 'sem-conta'
      return [{ id, text: s.steamStatus === 'chave' ? 'Chave recusada' : s.steamStatus === 'perfil-privado' ? 'Perfil privado' : s.steamStatus === 'sem-conta' ? 'Sem conta neste aparelho' : s.steamName ? `Ligado como ${s.steamName}` : 'Chave guardada', linked: true, bad }]
    }
    const a = s.accounts.find((x) => x.id === id)
    if (!a) return []
    return [{
      id, linked: a.status !== 'desligado', bad: a.status === 'expirada',
      text: a.status === 'expirada' ? 'Ligação expirada' : a.status === 'erro' ? 'Erro na última recolha' : a.status === 'ligado' ? (a.userName ? `Ligado como ${a.userName}` : 'Ligado') : 'Ligar'
    }]
  })
}

/** a página de uma loja está aberta por cima: o comando continua a ser do Ourox, mesmo com o teclado nela */
export const loginShown = { current: false }

/** Quando abrir o ecrã das lojas: a pedido, ou sozinho na primeira vez sem nenhuma ligada. */
export function useStoresScreen(devices: DevicesView | null): { open: StoreId | 'todas' | null; show: (id: StoreId | 'todas') => void; close: () => void } {
  const { data } = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const [open, setOpen] = useState<StoreId | 'todas' | null>(null)
  const nothing = !!data && !!devices && !devices.linked && !storeStates(data).some((x) => x.linked)
  useEffect(() => { if (nothing && localStorage.getItem(SEEN) === null) setOpen('todas') }, [nothing])
  const show = useCallback((id: StoreId | 'todas') => setOpen(id), [])
  const close = useCallback(() => { localStorage.setItem(SEEN, 'visto'); setOpen(null) }, [])
  return { open, show, close }
}

type Step = { kind: 'lojas' } | { kind: 'chave' } | { kind: 'login'; id: AccountId } | { kind: 'desligar'; id: AccountId }
const KEY_PAGE = 'https://steamcommunity.com/dev/apikey'

export function BpStores({ start, g, pad, deck, canLink, actionRef, onPc, onClose }: {
  start: StoreId | 'todas'
  g: PadGlyphs
  pad: boolean
  deck: boolean
  /** há como ligar a outro aparelho com o Ourox */
  canLink: boolean
  actionRef: MutableRefObject<((a: PadEvent) => void) | null>
  onPc: () => void
  onClose: () => void
}): JSX.Element {
  const { data, reload } = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const stores = data ? storeStates(data) : []
  const [step, setStep] = useState<Step>(() => (start === 'todas' ? { kind: 'lojas' } : start === 'steam' ? { kind: 'chave' } : { kind: 'login', id: start }))
  const [cur, setCur] = useState(() => Math.max(0, ORDER.indexOf(start as StoreId)))
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const count = stores.length + (canLink ? 1 : 0)

  const pick = (i: number): void => {
    setCur(i)
    const s = stores[i]
    if (!s) { if (canLink) onPc(); return }
    setNote(null)
    if (s.id === 'steam') setStep({ kind: 'chave' })
    else setStep(s.linked && !s.bad ? { kind: 'desligar', id: s.id } : { kind: 'login', id: s.id })
  }
  const done = (n: { ok: boolean; text: string } | null): void => { setNote(n); setStep({ kind: 'lojas' }); reload() }

  // só na grelha; os outros passos ficam com os botões
  const grid = step.kind === 'lojas'
  useLayoutEffect(() => {
    if (!grid) return
    actionRef.current = (a) => {
      if (a === 'menu' || a === 'back') onClose()
      else if (a === 'confirm') pick(cur)
      else if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
        if (cur >= stores.length) { if (a === 'up' && stores.length > 0) setCur(stores.length - 1); return }
        const n = moveInGrid(cur, stores.length, COLS, a)
        setCur(a === 'down' && n === cur && canLink ? stores.length : n ?? cur)
      }
    }
    return () => { actionRef.current = null }
  })

  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20, color: '#F2F3F7', background: 'radial-gradient(120% 120% at 0% 0%, #26304F 0%, #14161D 46%, #0C0D11 100%)' }}>
      {grid && (
        <div role="dialog" aria-label="Liga as tuas lojas" style={{ position: 'absolute', left: 96, right: 96, top: 90, bottom: 40, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <span style={{ fontSize: 60, fontWeight: 800, letterSpacing: '-0.03em' }}>Liga as tuas lojas</span>
          {note
            ? <span role={note.ok ? 'status' : 'alert'} style={{ fontSize: T(24), color: note.ok ? '#9BF0BE' : '#FFB4A8' }}>{note.text}</span>
            : <span style={{ fontSize: T(24), color: '#D5D8E0' }}>Os jogos aparecem à medida que ligas cada uma. Podes fazer o resto depois.</span>}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`, gap: 20, marginTop: 14 }}>
            {stores.map((s, i) => (
              <Tile key={s.id} on={cur === i} label={`${storeName(s.id)}: ${s.text}`} onHover={() => setCur(i)} onClick={() => pick(i)}>
                <b style={{ fontSize: T(28) }}>{storeName(s.id)}</b>
                <span style={{ fontSize: T(20), color: s.bad ? '#FFB4A8' : s.linked ? '#9BF0BE' : '#C9CED8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{s.text}</span>
              </Tile>
            ))}
          </div>
          {canLink && (
            <Tile on={cur >= stores.length} label="Já tens o Ourox no PC? Ligar ao PC" onHover={() => setCur(stores.length)} onClick={() => pick(stores.length)}>
              <b style={{ fontSize: T(26) }}>{deck ? 'Já tens o Ourox no PC?' : 'Já tens o Ourox noutro aparelho?'}</b>
              <span style={{ fontSize: T(20), color: '#C9CED8' }}>Escreve o código dele e fica tudo igual, sem ligar mais nada.</span>
            </Tile>
          )}
          <Hints g={g} pad={pad} items={[['confirm', 'Escolher'], ['menu', start === 'todas' ? 'Fazer depois' : 'Fechar']]} onClose={onClose} close={start === 'todas' ? 'Fazer depois' : 'Fechar'} />
        </div>
      )}
      {step.kind === 'chave' && <SteamKey g={g} pad={pad} deck={deck} actionRef={actionRef} onDone={(r) => done(r)} />}
      {step.kind === 'login' && <StoreLogin id={step.id} g={g} pad={pad} deck={deck} actionRef={actionRef} onDone={(r) => done(r)} />}
      {step.kind === 'desligar' && <Unlink id={step.id} text={stores.find((s) => s.id === step.id)?.text ?? ''} actionRef={actionRef} onDone={(r) => done(r)} />}
    </div>
  )
}

function Tile({ on, label, onHover, onClick, children }: { on: boolean; label: string; onHover: () => void; onClick: () => void; children: React.ReactNode }): JSX.Element {
  return (
    <button
      type="button" className="bp-btn bp-fx" aria-label={label} aria-current={on || undefined} onMouseMove={onHover} onClick={onClick}
      style={{ minHeight: 124, padding: '22px 30px', borderRadius: 26, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8, minWidth: 0, background: on ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.08)', boxShadow: on ? '0 0 0 3px rgba(255,255,255,0.85)' : 'none' }}
    >{children}</button>
  )
}

function Hints({ g, pad, items, close, onClose }: { g: PadGlyphs; pad: boolean; items: ['confirm' | 'back' | 'menu' | 'search', string][]; close: string; onClose: () => void }): JSX.Element {
  return (
    <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end', gap: 30, fontSize: T(20), color: '#D5D8E0' }}>
      {pad
        ? items.map(([which, label]) => <span key={which} style={{ display: 'flex', alignItems: 'center', gap: 10 }}><PadGlyph g={g} which={which} />{label}</span>)
        : <button type="button" className="bp-btn" onClick={onClose} style={PILL}>{close}</button>}
    </div>
  )
}
const PILL = { padding: '14px 28px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', fontSize: T(22), fontWeight: 700 } as const

/** botões em fila, com o comando */
function Choices({ items, actionRef, onBack, onSearch }: { items: { label: string; press: () => void }[]; actionRef: MutableRefObject<((a: PadEvent) => void) | null>; onBack: () => void; onSearch?: () => void }): JSX.Element {
  const [cur, setCur] = useState(0)
  useLayoutEffect(() => {
    actionRef.current = (a) => {
      if (a === 'back' || a === 'menu') onBack()
      else if (a === 'search') onSearch?.()
      else if (a === 'left' || a === 'up') setCur((i) => Math.max(0, i - 1))
      else if (a === 'right' || a === 'down') setCur((i) => Math.min(items.length - 1, i + 1))
      else if (a === 'confirm') items[cur]?.press()
    }
    return () => { actionRef.current = null }
  })
  return (
    <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap' }}>
      {items.map((c, i) => (
        <button key={i} type="button" className="bp-btn bp-fx" aria-current={i === cur || undefined} onClick={c.press} style={{ height: 72, padding: '0 34px', borderRadius: 999, fontSize: T(24), fontWeight: 700, color: i === cur ? '#0B0C10' : '#fff', background: i === cur ? '#fff' : 'rgba(255,255,255,0.16)' }}>{c.label}</button>
      ))}
    </div>
  )
}

type Done = (note: { ok: boolean; text: string } | null) => void
type Inner = { actionRef: MutableRefObject<((a: PadEvent) => void) | null>; onDone: Done }

function Unlink({ id, text, actionRef, onDone }: Inner & { id: AccountId; text: string }): JSX.Element {
  const off = (): void => { api().disconnectAccount(id).then(() => onDone({ ok: true, text: `${storeName(id)}: desligada deste aparelho.` }), () => onDone({ ok: false, text: 'Não foi possível desligar a conta.' })) }
  return (
    <div role="dialog" aria-label={storeName(id)} style={{ position: 'absolute', left: 96, top: 250, width: 1200, display: 'flex', flexDirection: 'column', gap: 26 }}>
      <span style={{ fontSize: 60, fontWeight: 800, letterSpacing: '-0.03em' }}>{storeName(id)}</span>
      <span style={{ fontSize: T(26), color: '#D5D8E0' }}>{text}. Se a desligares, a autorização é apagada deste aparelho.</span>
      <Choices items={[{ label: 'Voltar', press: () => onDone(null) }, { label: 'Desligar', press: off }]} actionRef={actionRef} onBack={() => onDone(null)} />
    </div>
  )
}

function SteamKey({ g, pad, deck, actionRef, onDone }: Inner & { g: PadGlyphs; pad: boolean; deck: boolean }): JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const write = (): void => {
    input.current?.focus()
    if (deck) void api().openSteamKeyboard().catch(() => undefined)
  }
  const save = async (): Promise<void> => {
    if (busy) return
    if (!value.trim()) { write(); return }
    input.current?.blur()
    setBusy(true)
    const r = await api().setSteamKey(value.trim()).catch(() => ({ ok: false, error: 'erro' as const, name: undefined }))
    setBusy(false)
    setValue('')
    if (r.ok) onDone({ ok: true, text: r.name ? `Steam: ligado como ${r.name}.` : 'Steam: chave guardada.' })
    else setError(KEY_ERRORS[r.error ?? 'erro'])
  }
  const back = (): void => onDone(null)
  return (
    <div role="dialog" aria-label="Chave da Steam" style={{ position: 'absolute', left: 96, top: 60, right: 96, bottom: 40, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <span style={{ fontSize: 60, fontWeight: 800, letterSpacing: '-0.03em' }}>Chave da Steam</span>
      <input
        ref={input} type="password" value={value} aria-label="Chave da Steam" placeholder="Os 32 caracteres da chave" autoComplete="off" spellCheck={false} disabled={busy}
        onChange={(e) => setValue(e.target.value)} onClick={write} onKeyDown={(e) => { if (e.key === 'Enter') void save() }}
        style={{ width: 1000, boxSizing: 'border-box', height: 84, padding: '0 28px', borderRadius: 24, border: '2px solid rgba(255,255,255,0.35)', background: 'rgba(0,0,0,0.35)', color: '#fff', font: 'inherit', fontSize: 30, outline: 'none' }}
      />
      {error && <span role="alert" style={{ fontSize: T(22), color: '#FFB4A8' }}>{error}</span>}
      <Choices
        items={[{ label: busy ? 'A confirmar…' : 'Guardar', press: () => void save() }, { label: 'Escrever', press: write }, { label: 'Abrir a página da Steam', press: () => { window.open(KEY_PAGE, '_blank', 'noreferrer') } }, { label: 'Voltar', press: back }]}
        actionRef={actionRef} onBack={back} onSearch={write}
      />
      <ol style={{ margin: 0, paddingLeft: 34, fontSize: T(24), lineHeight: 1.6, color: '#D5D8E0', maxWidth: 1500 }}>
        <li>Abre steamcommunity.com/dev/apikey com a tua conta Steam.</li>
        <li>Em "Domain Name", escreve localhost, aceita os termos e carrega em "Register".</li>
        <li>Copia a chave de 32 caracteres para aqui. É pessoal: não a partilhes.</li>
        <li>Em Perfil Steam › Editar perfil › Privacidade, põe "Detalhes de jogo" em Público.</li>
      </ol>
      <span style={{ fontSize: T(22), color: '#C9CED8' }}>A chave fica guardada só neste aparelho. Se já a puseste no Ourox do PC, é mais rápido voltar atrás e ligar os dois.</span>
      <Hints g={g} pad={pad} items={[['confirm', 'Escolher'], ['search', 'Escrever'], ['back', 'Voltar']]} close="Voltar" onClose={back} />
    </div>
  )
}

const DEAD = 0.18
/** pontos por segundo com o analógico no fundo */
const SPEED = 1100
const SCROLL = 1300
/** quanto se anda com o analógico: devagar perto do centro, para acertar num campo pequeno */
export const stick = (v: number | undefined): number => {
  const a = Math.abs(v ?? 0)
  return a < DEAD ? 0 : Math.sign(v!) * ((a - DEAD) / (1 - DEAD)) ** 2
}

/** A página verdadeira da loja à esquerda, aberta pelo processo principal por cima deste espaço, e a ajuda à direita. */
function StoreLogin({ id, g, pad, deck, actionRef, onDone }: Inner & { id: AccountId; g: PadGlyphs; pad: boolean; deck: boolean }): JSX.Element {
  const slot = useRef<HTMLDivElement>(null)
  const name = storeName(id)
  const finish = useRef(onDone)
  finish.current = onDone
  const send = (p: Parameters<ReturnType<typeof api>['loginPad']>[0]): void => { void api().loginPad(p).catch(() => undefined) }
  useEffect(() => {
    let live = true
    loginShown.current = true
    const r = slot.current!.getBoundingClientRect()
    api().connectAccount(id, { x: r.left, y: r.top, width: r.width, height: r.height })
      .catch((): ConnectAccountResult => ({ ok: false, error: 'erro' }))
      .then((res) => {
        loginShown.current = false
        if (live) finish.current(res.ok ? { ok: true, text: `${name}: ligado${res.name ? ` como ${res.name}` : ''}.` } : { ok: false, text: CONNECT_ERRORS[res.error ?? 'erro'] })
      })
    return () => { live = false; loginShown.current = false; send({ kind: 'cancel' }) }
  }, [id, name])

  // os analógicos: lidos aqui a cada fotograma, porque as ações do comando só dizem para que lado foi
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    const tick = (now: number): void => {
      const dt = Math.min(50, now - last) / 1000
      last = now
      for (const p of navigator.getGamepads?.() ?? []) {
        if (!p?.connected) continue
        const held = (i: number): number => (p.buttons[i]?.pressed ? 0.35 : 0)
        const dx = stick(p.axes[0]) + held(15) - held(14)
        const dy = stick(p.axes[1]) + held(13) - held(12)
        if (dx || dy) send({ kind: 'move', dx: dx * SPEED * dt, dy: dy * SPEED * dt })
        const s = stick(p.axes[3])
        if (s) send({ kind: 'scroll', dy: s * SCROLL * dt })
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])
  useLayoutEffect(() => {
    actionRef.current = (a) => {
      if (a === 'confirm') send({ kind: 'click' })
      else if (a === 'back') send({ kind: 'cancel' })
      else if (a === 'search' && deck) void api().openSteamKeyboard().catch(() => undefined)
    }
    return () => { actionRef.current = null }
  })

  const line = (icon: JSX.Element, text: string): JSX.Element => <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>{icon}{text}</span>
  const letter = (l: string): JSX.Element => <span aria-hidden="true" style={{ width: 40, height: 40, boxSizing: 'border-box', flex: '0 0 auto', borderRadius: '50%', border: '2px solid #fff', display: 'grid', placeItems: 'center', fontSize: T(18), fontWeight: 800 }}>{l}</span>
  return (
    <div role="dialog" aria-label={`Ligar a ${name}`} style={{ position: 'absolute', inset: 0 }}>
      <div ref={slot} style={{ position: 'absolute', left: 64, top: 48, bottom: 48, width: 1180, borderRadius: 12, background: '#fff', color: '#333', display: 'grid', placeItems: 'center', fontSize: T(24) }}>A abrir a página da loja…</div>
      <div style={{ position: 'absolute', left: 1310, right: 64, top: 90, display: 'flex', flexDirection: 'column', gap: 26, fontSize: T(26) }}>
        <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: '-0.02em' }}>Ligar a {name}</span>
        <span style={{ fontSize: T(21), lineHeight: 1.5, color: '#D5D8E0' }}>É a página verdadeira da loja. O Ourox não vê a palavra-passe: guarda só a autorização que a loja devolve, cifrada, neste aparelho.</span>
        {pad && <>
          {line(letter('L'), 'Mover o cursor')}
          {line(<PadGlyph g={g} which="confirm" size={40} />, 'Carregar')}
          {deck && line(<PadGlyph g={g} which="search" size={40} />, 'Escrever')}
          {line(letter('R'), 'Andar na página')}
          {line(<PadGlyph g={g} which="back" size={40} />, 'Cancelar')}
        </>}
        {!deck && <span style={{ fontSize: T(21), color: '#D5D8E0' }}>Para escrever, usa o teclado do PC.</span>}
        {!pad && <button type="button" className="bp-btn" onClick={() => send({ kind: 'cancel' })} style={{ ...PILL, alignSelf: 'flex-start' }}>Cancelar</button>}
        <span style={{ fontSize: T(21), lineHeight: 1.5, color: '#C9CED8' }}>Se a loja pedir uma chave de acesso ou um teste que aqui não dê, liga a loja no Ourox do PC e junta os dois aparelhos com o código.</span>
      </div>
    </div>
  )
}
