import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ProfileView, SessionRecap as Recap } from '../../../shared/api'
import { api, useData } from '../data'
import { fmtDuration, fmtNum, fmtPct } from '../format'
import { glass, rad } from '../glass'
import { solidFor, useTheme } from '../theme'
import { NoteField, NoteLine, useNote } from './GameNote'
import { IconTrophy } from './Icons'
import { PadHints } from '../bigpicture/padWindow'
import { useGrow, useWindowVisible } from './motion'

/** no Big Picture não há rato para o fechar: sai sozinho */
export const RECAP_AUTO_MS = 12_000

/** Ao fechar um jogo, a app recebe-te com o tempo, as conquistas e o XP da sessão. */
export function SessionRecap({ profile, auto, onOpenGame }: { profile: ProfileView | null; auto: boolean; onOpenGame: (id: number) => void }): JSX.Element | null {
  const { data } = useData((a) => a.getSessionRecap(), [])
  const visible = useWindowVisible()
  const [closed, setClosed] = useState<number | null>(null)
  /** já apareceu com a janela à vista: tapar ou minimizar a janela não o faz recomeçar */
  const [seen, setSeen] = useState<number | null>(null)
  const id = data?.id ?? null
  useEffect(() => { if (visible && id !== null) setSeen(id) }, [visible, id])
  if (!data || data.id === closed || data.id !== seen) return null
  const close = (): void => {
    setClosed(data.id)
    void api().dismissSessionRecap().catch(() => undefined)
  }
  return <RecapCard key={data.id} recap={data} profile={profile} auto={auto} onClose={close} onOpen={() => { close(); onOpenGame(data.gameId) }} />
}

function RecapCard({ recap, profile, auto, onClose, onOpen }: { recap: Recap; profile: ProfileView | null; auto: boolean; onClose: () => void; onOpen: () => void }): JSX.Element {
  const t = useTheme()
  const [artBad, setArtBad] = useState(false)
  const secs = useGrow(recap.seconds, { from: 0 })
  const xp = useGrow(recap.xp, { from: 0, ms: 1200 })
  const ask = recap.askNote === true
  const [writing, setWriting] = useState(false)
  /** a escrever no Big Picture fica só o jogo e o campo, em cima: o teclado da Steam tapa a metade de baixo */
  const compact = auto && writing
  // a escrever, o resumo espera
  useEffect(() => {
    if (!auto || writing) return
    const h = setTimeout(onClose, RECAP_AUTO_MS)
    return () => clearTimeout(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, writing])
  const art = recap.steamAppId !== null && !artBad ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${recap.steamAppId}/header.jpg` : recap.coverUrl
  const level = profile && profile.xpForNext > 0 ? profile : null
  const to = level ? Math.min(1, level.xpIntoLevel / level.xpForNext) : 0
  // passou de nível nesta sessão: a barra do nível novo começa vazia
  const from = level ? Math.max(0, (level.xpIntoLevel - recap.xp) / level.xpForNext) : 0
  return (
    <section
      aria-label="Resumo da sessão" data-testid="session-recap" data-janela={auto ? '' : undefined} className="ag-recap"
      style={{ ...glass(t, true), position: 'fixed', right: 24, ...(compact ? { top: 24 } : { bottom: 24 }), zIndex: 54, width: 380, maxWidth: 'calc(100vw - 48px)', borderRadius: rad(20), overflow: 'hidden', color: t.text }}
    >
      <div style={{ position: 'relative', height: 132, background: solidFor(recap.gameId), color: '#FFFFFF' }}>
        {art && <img src={art} alt="" onError={() => setArtBad(true)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(8,9,12,0.86) 0%, rgba(8,9,12,0.2) 70%, rgba(8,9,12,0.25) 100%)' }} />
        <div style={{ position: 'absolute', left: 18, right: 18, bottom: 14 }}>
          <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>Bom jogo! Jogaste</div>
          <div style={{ fontSize: 34, lineHeight: 1.1, fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{fmtDuration(secs)}</div>
        </div>
        {!compact && <button type="button" data-cancelar="" aria-label="Fechar o resumo" onClick={onClose} style={{ position: 'absolute', top: 10, right: 10, width: 30, height: 30, borderRadius: rad(999), border: 0, background: 'rgba(0,0,0,0.5)', color: '#FFFFFF', font: 'inherit', fontSize: 16, lineHeight: 1, cursor: 'pointer' }}>×</button>}
      </div>
      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
          <span style={{ fontSize: 16, fontWeight: 700, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{recap.gameName}</span>
          <span style={{ fontSize: 13, color: t.sub, whiteSpace: 'nowrap' }}>
            {recap.unlocks === 0 ? 'Sem conquistas novas' : recap.unlocks === 1 ? '1 conquista' : `${fmtNum(recap.unlocks)} conquistas`}
          </span>
        </div>
        {recap.top.length > 0 && !compact && (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recap.top.map((a, i) => (
              <li key={i} className="ag-recap-item" style={{ display: 'flex', alignItems: 'center', gap: 10, animationDelay: `${350 + i * 90}ms` }}>
                {a.iconUrl
                  ? <img src={a.iconUrl} alt="" width={36} height={36} style={{ borderRadius: rad(12) }} />
                  : <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: rad(12), display: 'grid', placeItems: 'center', background: t.accentSoft, color: t.accentText }}><IconTrophy size={18} /></span>}
                <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.name}</span>
                {a.rarityPct !== null && <span style={{ fontSize: 12, color: t.sub }}>{fmtPct(a.rarityPct)}</span>}
              </li>
            ))}
          </ul>
        )}
        {recap.xp > 0 && level && !compact && <LevelBar from={from} to={to} level={level.level} xp={Math.round(xp)} total={recap.xp} />}
        {ask && (auto ? <PadNote gameId={recap.gameId} writing={writing} onWriting={setWriting} /> : <AskNote gameId={recap.gameId} />)}
        {/* abrir o jogo sai do Big Picture: lá o comando só fecha o resumo */}
        {auto ? <PadHints {...(!ask ? { confirm: 'Fechar' } : writing ? { back: 'Cancelar' } : { confirm: 'Escrever nota', back: 'Fechar' })} /> : <button type="button" className="ag-btn" onClick={onOpen} style={{ height: 38, borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>Ver jogo</button>}
      </div>
    </section>
  )
}

/** "Onde ficaste?": o campo está à vista mas só se escreve nele depois de lhe carregar. A nota antiga fica por baixo. */
function AskNote({ gameId }: { gameId: number }): JSX.Element {
  const t = useTheme()
  const note = useNote(gameId)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(false)
  const remove = (): void => { setError(false); void api().setGameNote(gameId, '').then(() => setSaved(false), () => setError(true)) }
  const link = { border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 12, color: t.accentText, cursor: 'pointer', whiteSpace: 'nowrap' } as const
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {!(saved && note) && <><span style={{ fontSize: 14, fontWeight: 600 }}>Onde ficaste?</span><NoteField gameId={gameId} onSaved={() => setSaved(true)} /></>}
      {note && (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
          <NoteLine gameId={gameId} size={13} color={t.accentText} style={{ flex: 1 }} />
          {saved && <button type="button" onClick={() => setSaved(false)} style={link}>Mudar</button>}
          <button type="button" aria-label="Apagar nota" onClick={remove} style={link}>Apagar</button>
        </div>
      )}
      {error && <span role="alert" style={{ fontSize: 12, color: t.warn }}>Não foi possível apagar.</span>}
    </div>
  )
}

/** No Big Picture: um botão; ao escrever, o cartão sobe para o teclado da Steam não o tapar. */
function PadNote({ gameId, writing, onWriting }: { gameId: number; writing: boolean; onWriting: (on: boolean) => void }): JSX.Element {
  const t = useTheme()
  const note = useNote(gameId)
  const button = useRef<HTMLButtonElement>(null)
  // é o que o A faz, logo que o resumo aparece; não é um campo, por isso nada do que se escreva vai lá parar
  useLayoutEffect(() => { if (!writing) button.current?.focus({ preventScroll: true }) }, [writing])
  const keyboard = (): void => { void api().openSteamKeyboard().catch(() => undefined) }
  if (writing) return <NoteField gameId={gameId} start={note?.text ?? ''} focus onPress={keyboard} onSaved={() => onWriting(false)} onCancel={() => onWriting(false)} />
  return (
    <>
      <NoteLine gameId={gameId} size={13} color={t.accentText} />
      <button ref={button} type="button" className="ag-btn" onClick={() => { onWriting(true); keyboard() }} style={{ height: 38, borderRadius: rad(999), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>{note ? 'Mudar nota' : 'Escrever nota'}</button>
    </>
  )
}

function LevelBar({ from, to, level, xp, total }: { from: number; to: number; level: number; xp: number; total: number }): JSX.Element {
  const t = useTheme()
  const k = useGrow(to, { from, ms: 1200 })
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: t.sub }}>
        <span>Nível {level}</span>
        <span aria-label={`+${fmtNum(total)} XP`} style={{ color: t.accentText, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>+{fmtNum(xp)} XP</span>
      </div>
      <div aria-hidden="true" style={{ height: 6, borderRadius: rad(4), background: t.fill, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${k * 100}%`, borderRadius: rad(4), background: t.accentBtn }} />
      </div>
    </div>
  )
}
