import { useCallback, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type { FriendProfile, FriendStatus, FriendView } from '../../../shared/api'
import type { FriendPage } from '../../../shared/friendPage'
import { DEFAULT_PROFILE_CUSTOM, accentPalette } from '../../../shared/profileCustom'
import { api } from '../data'
import { fmtNum } from '../format'
import { rad } from '../glass'
import { Avatar, Tag, TitleText } from '../look'
import { bannerImage } from '../screens/Profile'
import { ThemeContext, useTheme, withAccent } from '../theme'
import { BANNER_GRADIENTS, EDITOR_CSS, frameLook } from './ProfileEditor'
import { BannerFx, FrameRing } from './ProfileEffects'
import { NAME_STYLE } from './ProfileHead'

export const STATUS_LABEL: Record<FriendStatus, string> = { online: 'Online', idle: 'Ausente', dnd: 'Não incomodar', offline: 'Offline' }

const WIDTH = 320
const GAP = 12
/** o rato tem de parar um bocado em cima do amigo: a passar pela lista não abre nada */
export const OPEN_MS = 350
/** tempo para o rato ir do amigo até ao cartão */
export const CLOSE_MS = 180
/** o cartão visto há menos de um minuto aparece logo, sem voltar a pedir */
const KEEP_MS = 60_000

/** page: undefined enquanto não chega; null quando o amigo tem uma versão antiga */
interface CardInfo { at: number; profile?: FriendProfile | null; page?: FriendPage | null }

function since(ms: number, now: number): string {
  const min = Math.max(1, Math.round((now - ms) / 60_000))
  return min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`
}

function CardFace({ friend, info }: { friend: FriendView; info: CardInfo | undefined }): JSX.Element {
  const base = useTheme()
  const page = info?.page ?? null
  const profile = info?.profile ?? null
  const c = page?.custom ?? DEFAULT_PROFILE_CUSTOM
  const accent = page ? accentPalette(c.accent) : null
  const t = accent ? withAccent(base, accent) : base
  const level = profile?.level ?? 0
  const frame = frameLook(c.frame, t, level)
  const name = page?.name ?? friend.name
  const img = page ? bannerImage(page.banner) : null
  const preset = page?.banner.kind === 'preset' ? BANNER_GRADIENTS[page.banner.key] : undefined
  const dot = friend.status === 'online' ? t.green : friend.status === 'idle' ? t.gold : friend.status === 'dnd' ? t.warn : t.sub
  // os números escondidos no perfil também não aparecem aqui: enquanto a página não chega, não se sabe e não se mostram
  const stats = profile && info?.page !== undefined && !c.hidden.includes('numeros') ? profile.stats : null
  return (
    <ThemeContext.Provider value={t}>
      <style>{EDITOR_CSS}</style>
      {friend.hasGambit && (
        <div data-testid="friend-card-banner" style={{ position: 'relative', height: 104, overflow: 'hidden', background: preset ?? BANNER_GRADIENTS.ardosia }}>
          {img && <img src={img} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `center ${c.bannerY}%` }} />}
          {c.bannerDark > 0 && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${c.bannerDark / 100})` }} />}
          {page && <BannerFx fx={c.bannerFx} />}
        </div>
      )}
      <div style={{ position: 'relative', padding: '0 16px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: friend.hasGambit ? -34 : 16 }}>
          <div style={{ position: 'relative', width: 72, height: 72, flex: '0 0 72px', borderRadius: '50%', padding: 3, boxSizing: 'border-box', background: t.surface, boxShadow: page ? frame.glow : 'none' }}>
            {page && <FrameRing frame={c.frame} look={frame} size={72} />}
            <div style={{ position: 'relative' }}><Avatar url={page?.avatarUrl ?? profile?.discordAvatarUrl ?? friend.avatarUrl} name={name} emblem={page?.emblem ?? null} size={66} /></div>
          </div>
          {profile && <span style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 700, color: t.accentText }}>Nível {level}</span>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <strong style={{ fontSize: 20, lineHeight: 1.15, overflowWrap: 'anywhere', fontSynthesis: 'none', ...NAME_STYLE[c.nameFont] }}>{name}</strong>
          {profile?.title && <TitleText text={profile.title} effect={page?.titleEffect ?? profile.titleEffect ?? ''} size={14} />}
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 13, color: t.sub }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, flex: '0 0 8px', borderRadius: '50%', background: dot }} />
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{friend.playing ? `A jogar ${friend.playing.name} · ${since(friend.playing.since, Date.now())}` : STATUS_LABEL[friend.status]}</span>
        </div>
        {page && page.tags.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{page.tags.map((k) => <Tag key={k} k={k} />)}</div>}
        {stats && (
          <div style={{ display: 'flex', gap: 16, paddingTop: 10, borderTop: `1px solid ${t.sep}`, fontSize: 12, color: t.sub }}>
            {([['jogos', stats.games], ['horas', Math.round(stats.hours)], ['conquistas', stats.achievements]] as const).map(([label, n]) => (
              <span key={label}><strong style={{ fontSize: 14, color: t.text, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(n)}</strong> {label}</span>
            ))}
          </div>
        )}
      </div>
    </ThemeContext.Provider>
  )
}

/** Onde cabe: à direita do nome, à esquerda, ou por baixo (por cima, no fundo do ecrã). */
export function placeCard(a: { left: number; right: number; top: number; bottom: number }, limit: number, height: number, view: { width: number; height: number }): { left: number; top: number } {
  const clampY = (y: number): number => Math.max(GAP, Math.min(y, view.height - GAP - height))
  if (a.right + GAP + WIDTH <= Math.min(limit, view.width) - GAP) return { left: a.right + GAP, top: clampY(a.top - GAP) }
  if (a.left - GAP - WIDTH >= GAP) return { left: a.left - GAP - WIDTH, top: clampY(a.top - GAP) }
  const left = Math.max(GAP, Math.min(a.left, view.width - GAP - WIDTH))
  const below = a.bottom + GAP / 2
  return { left, top: below + height <= view.height - GAP ? below : Math.max(GAP, a.top - GAP / 2 - height) }
}

/**
 * Cartão de um amigo ao parar o rato em cima dele. `bind` vai no elemento do amigo e `card` em
 * qualquer sítio do ecrã. Dentro do elemento, [data-friend-who] marca o nome (o cartão encosta-se a
 * ele) e, na mesma linha, [data-friend-actions] marca os botões que o cartão não deve tapar.
 */
export function useFriendCard(friends: FriendView[], onProfile: (id: string) => void): {
  bind: (f: FriendView) => Pick<HTMLAttributes<HTMLElement>, 'onPointerEnter' | 'onPointerLeave' | 'onPointerDown'>
  card: JSX.Element | null
} {
  const t = useTheme()
  const [open, setOpen] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const [, redraw] = useState(0)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const seen = useRef(new Map<string, CardInfo>())
  const openTimer = useRef(0)
  const closeTimer = useRef(0)
  const live = useRef(true)
  const box = useRef<HTMLButtonElement>(null)

  const hide = useCallback(() => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = 0
    setOpen(null)
    setAt(null)
  }, [])
  /** fecha e desiste do que estava para abrir */
  const close = useCallback(() => {
    window.clearTimeout(openTimer.current)
    hide()
  }, [hide])
  useEffect(() => {
    live.current = true
    return () => {
      live.current = false
      window.clearTimeout(openTimer.current)
      window.clearTimeout(closeTimer.current)
    }
  }, [])

  const load = (f: FriendView): void => {
    // sem o Ourox não há perfil para pedir
    if (!f.hasGambit) return
    const old = seen.current.get(f.id)
    if (old && Date.now() - old.at < KEEP_MS) return
    // o que já se sabia fica à vista enquanto chega o novo
    seen.current.set(f.id, { ...old, at: Date.now() })
    const put = (part: Partial<CardInfo>): void => {
      if (!live.current) return
      seen.current.set(f.id, { ...(seen.current.get(f.id) as CardInfo), ...part })
      redraw((n) => n + 1)
    }
    // sem ligação, a próxima passagem do rato volta a pedir
    const failed = (): void => put({ at: 0 })
    api().getFriendProfile(f.id).then((profile) => put({ profile }), failed)
    api().getFriendPage(f.id).then((page) => put({ page }), failed)
  }

  const bind = (f: FriendView): ReturnType<ReturnType<typeof useFriendCard>['bind']> => ({
    onPointerEnter: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch') return
      const anchor = e.currentTarget
      window.clearTimeout(openTimer.current)
      openTimer.current = window.setTimeout(() => {
        window.clearTimeout(closeTimer.current)
        closeTimer.current = 0
        load(f)
        setAt(null)
        setOpen({ id: f.id, anchor })
      }, OPEN_MS)
    },
    onPointerLeave: () => window.clearTimeout(openTimer.current),
    onPointerDown: close
  })

  const friend = open ? friends.find((f) => f.id === open.id) : undefined

  useEffect(() => {
    if (!open) return
    // só esconde: o rato pode já estar parado noutro amigo, com o cartão dele para abrir
    const soon = (): void => { if (!closeTimer.current) closeTimer.current = window.setTimeout(hide, CLOSE_MS) }
    const onMove = (e: PointerEvent): void => {
      const over = e.target instanceof Node && (open.anchor.contains(e.target) || !!box.current?.contains(e.target))
      if (!over) { soon(); return }
      window.clearTimeout(closeTimer.current)
      closeTimer.current = 0
    }
    window.addEventListener('pointermove', onMove)
    // a lista mexeu-se, ou o rato saiu da janela
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    document.documentElement.addEventListener('pointerleave', soon)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('blur', close)
      document.documentElement.removeEventListener('pointerleave', soon)
    }
  }, [open, close, hide])

  // em cada desenho: o cartão cresce quando o perfil chega
  useLayoutEffect(() => {
    if (!open || !box.current || !open.anchor.isConnected) return
    const who = (open.anchor.querySelector('[data-friend-who]') ?? open.anchor).getBoundingClientRect()
    const actions = open.anchor.parentElement?.querySelector(':scope > [data-friend-actions]')
    const next = placeCard(who, actions ? actions.getBoundingClientRect().left : window.innerWidth, box.current.offsetHeight, { width: window.innerWidth, height: window.innerHeight })
    if (next.left !== at?.left || next.top !== at?.top) setAt(next)
  })

  const card = open && friend ? createPortal(
    <button
      key={friend.id} ref={box} type="button" tabIndex={-1} data-testid="friend-card" className="ag-scrim" aria-label={`Cartão de ${friend.name}: abrir perfil`}
      onClick={() => { close(); onProfile(friend.id) }}
      style={{ position: 'fixed', zIndex: 55, left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden', width: WIDTH, boxSizing: 'border-box', padding: 0, overflow: 'hidden', textAlign: 'left', borderRadius: rad(16), border: `1px solid ${t.edge}`, background: t.surface, color: t.text, font: 'inherit', boxShadow: '0 18px 44px rgba(8,10,20,.42)', cursor: 'pointer' }}
    >
      <CardFace friend={friend} info={seen.current.get(friend.id)} />
    </button>,
    open.anchor.closest('.ag-root') ?? document.body
  ) : null
  return { bind, card }
}
