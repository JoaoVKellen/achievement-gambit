import { useCallback, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import type { FriendProfile, FriendStatus, FriendView, ReactionKind, ReactionResult } from '../../../shared/api'
import type { FriendPage } from '../../../shared/friendPage'
import { api } from '../data'
import { petIn } from '../../../shared/profileCustom'
import { PROFILE_PET } from '../pet/ProfilePet'
import { freeRoom } from '../cartao/livre/FreeCard'
import { frameRoom } from '../luz/molduras'
import { ArtOwner } from './Cosmetics'
import { CARD_WIDTH as WIDTH, ProfileCard } from './ProfileCard'

export const STATUS_LABEL: Record<FriendStatus, string> = { online: 'Online', idle: 'Ausente', dnd: 'Não incomodar', offline: 'Offline' }

const GAP = 12
/** o rato tem de parar um bocado em cima do amigo: a passar pela lista não abre nada */
export const OPEN_MS = 350
/** tempo para o rato ir do amigo até ao cartão */
export const CLOSE_MS = 180
/** o cartão visto há menos de 10 s aparece logo, sem voltar a pedir */
const KEEP_MS = 10_000

/** page: undefined enquanto não chega; null quando o amigo tem uma versão antiga */
interface CardInfo { at: number; profile?: FriendProfile | null; page?: FriendPage | null }

function since(ms: number, now: number): string {
  const min = Math.max(1, Math.round((now - ms) / 60_000))
  return min < 60 ? `há ${min} min` : `há ${Math.floor(min / 60)} h ${min % 60} min`
}

const REACT_ERROR: Record<Exclude<ReactionResult, 'ok'>, string> = {
  limite: 'Já mandaste muitas reações a este amigo. Tenta daqui a uma hora.',
  'sem-sessao': 'Liga o Discord para mandares reações.',
  falhou: 'A reação não seguiu. Vê a ligação à internet.'
}

function CardFace({ friend, info, entering }: { friend: FriendView; info: CardInfo | undefined; entering: boolean }): JSX.Element {
  const status = friend.playing ? `A jogar ${friend.playing.name} · ${since(friend.playing.since, Date.now())}` : STATUS_LABEL[friend.status]
  const react = async (kind: ReactionKind): Promise<string | null> => {
    const r = await api().sendReaction(friend.id, kind).catch((): ReactionResult => 'falhou')
    return r === 'ok' ? `Enviado a ${info?.page?.name ?? friend.name}.` : REACT_ERROR[r]
  }
  return (
    <ArtOwner.Provider value={friend.id}>
      <ProfileCard
        who={{ name: friend.name, avatarUrl: friend.avatarUrl, status, dot: friend.status, hasOurox: friend.hasOurox }}
        // os números escondidos no perfil também não aparecem aqui: enquanto a página não chega, não se sabe e não se mostram
        page={info?.page ?? null} profile={info?.profile ?? null} statsKnown={info?.page !== undefined}
        entering={entering} onReact={friend.hasOurox && info?.page ? react : undefined}
      />
    </ArtOwner.Provider>
  )
}

const NO_ROOM = { x: 0, top: 0, bottom: 0 }
/** o pet senta-se na borda de cima */
export const withPet = (pet: unknown, room: typeof NO_ROOM): typeof NO_ROOM => (pet ? { ...room, top: Math.max(room.top, PROFILE_PET + 6) } : room)
/** Onde cabe: à direita do nome, à esquerda, ou por baixo (por cima, no fundo do ecrã). */
export function placeCard(a: { left: number; right: number; top: number; bottom: number }, limit: number, height: number, view: { width: number; height: number }, room = NO_ROOM): { left: number; top: number } {
  // com moldura, o que se arruma é o cartão com ela à volta
  const wide = WIDTH + 2 * room.x, high = height + room.top + room.bottom
  const at = (left: number, top: number): { left: number; top: number } => ({ left: left + room.x, top: top + room.top })
  const clampY = (y: number): number => Math.max(GAP, Math.min(y, view.height - GAP - high))
  if (a.right + GAP + wide <= Math.min(limit, view.width) - GAP) return at(a.right + GAP, clampY(a.top - GAP))
  if (a.left - GAP - wide >= GAP) return at(a.left - GAP - wide, clampY(a.top - GAP))
  const left = Math.max(GAP, Math.min(a.left, view.width - GAP - wide))
  const below = a.bottom + GAP / 2
  return at(left, below + high <= view.height - GAP ? below : Math.max(GAP, a.top - GAP / 2 - high))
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
  const [open, setOpen] = useState<{ id: string; anchor: HTMLElement } | null>(null)
  const [, redraw] = useState(0)
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  const seen = useRef(new Map<string, CardInfo>())
  const openTimer = useRef(0)
  const closeTimer = useRef(0)
  const live = useRef(true)
  const box = useRef<HTMLDivElement>(null)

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
    if (!f.hasOurox) return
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
    // a lista mexeu-se (rolar o verso do cartão não conta), ou o rato saiu da janela
    const onScroll = (e: Event): void => { if (!(e.target instanceof Node && box.current?.contains(e.target))) close() }
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    window.addEventListener('blur', close)
    document.documentElement.addEventListener('pointerleave', soon)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll, true)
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
    const look = friend && seen.current.get(friend.id)?.page?.custom
    const frame = look?.cardFrame
    const height = box.current.offsetHeight
    const next = placeCard(who, actions ? actions.getBoundingClientRect().left : window.innerWidth, height, { width: window.innerWidth, height: window.innerHeight },
      // no cartão Novo, a barra por baixo já deixa o espaço da moldura
      withPet(look && petIn(look, 'cartao'), look?.cardStyle === 'nova' && look.cardFree ? { ...freeRoom(look.cardFree), bottom: 0 }
        : frame && frame !== 'nenhuma' ? frameRoom(frame, WIDTH, height) : NO_ROOM))
    if (next.left !== at?.left || next.top !== at?.top) setAt(next)
  })

  const card = open && friend ? createPortal(
    // carregar no cartão abre o perfil; os botões dele (reações, virar) não passam daqui
    <div
      key={friend.id} ref={box} data-testid="friend-card" className="ag-scrim" role="group" aria-label={`Cartão de ${friend.name}: carrega para abrir o perfil`}
      onClick={() => { close(); onProfile(friend.id) }}
      style={{ position: 'fixed', zIndex: 55, left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? 'visible' : 'hidden', width: WIDTH, cursor: 'pointer' }}
    >
      {/* a entrada espera pela página, que é quem diz qual é */}
      <CardFace key={seen.current.get(friend.id)?.page ? 'pronto' : 'a-chegar'} friend={friend} info={seen.current.get(friend.id)} entering />
    </div>,
    open.anchor.closest('.ag-root') ?? document.body
  ) : null
  return { bind, card }
}
