import { useEffect, useState } from 'react'
import type { Reaction, ReactionKind } from '../../../shared/api'
import { fxSrc } from '../cosmeticArt'
import { api } from '../data'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { setGameOpen } from './Cosmetics'
import { useWindowVisible } from './motion'
import { burst } from './ProfileCard'

const TEXT: Record<ReactionKind, string> = {
  coracao: 'mandou-te um coração', raio: 'mandou-te energia', moeda: 'mandou-te uma moeda', fantasma: 'pregou-te um susto', caveira: 'lançou-te um desafio'
}
/** cada reação fica à vista este tempo, e só depois aparece a seguinte */
export const REACTION_MS = 3200

/**
 * As reações que os amigos mandaram no meu cartão: rebentam no ecrã, uma a uma, com o nome de quem as mandou.
 * Com a janela escondida ou um jogo aberto esperam. Também diz ao resto da app se há um jogo aberto.
 */
export function ReactionBurst(): JSX.Element | null {
  const t = useTheme()
  const visible = useWindowVisible()
  const [playing, setPlaying] = useState(false)
  const [queue, setQueue] = useState<Reaction[]>([])
  useEffect(() => {
    let live = true
    const read = (): void => {
      api().getPulse().then((p) => {
        if (!live) return
        setGameOpen(p.gameOpen)
        setPlaying(p.gameOpen)
        // o núcleo só as entrega uma vez: ficam aqui até se poderem mostrar
        if (p.reactions.length > 0) setQueue((q) => [...q, ...p.reactions])
      }, () => undefined)
    }
    read()
    const off = api().onDataChanged(read)
    return () => { live = false; off() }
  }, [])
  const now = visible && !playing ? queue[0] : undefined
  useEffect(() => {
    if (!now) return
    burst(fxSrc(now.kind), window.innerWidth / 2, window.innerHeight - 150, 26)
    const timer = window.setTimeout(() => setQueue((q) => q.slice(1)), REACTION_MS)
    return () => window.clearTimeout(timer)
  }, [now])
  if (!now) return null
  return (
    <div role="status" style={{ position: 'fixed', zIndex: 940, left: '50%', bottom: 96, transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: 10, maxWidth: 'min(420px, 90vw)', padding: '10px 18px 10px 12px', borderRadius: rad(999), background: t.bg, color: t.text, border: `1px solid ${t.sep}`, boxShadow: '0 12px 40px rgba(0,0,0,.45)', fontSize: 14, pointerEvents: 'none' }}>
      <img src={fxSrc(now.kind)} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
      <span style={{ overflowWrap: 'anywhere' }}><strong>{now.name}</strong> {TEXT[now.kind]}</span>
    </div>
  )
}
