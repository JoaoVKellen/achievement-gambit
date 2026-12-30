import { useEffect, useState, type CSSProperties } from 'react'
import { api } from '../data'

/** Copia o link para mandar a um amigo; não aparece se não há link possível. */
export function CopyLink({ gameId, appId, style }: { gameId?: number; appId?: number; style: CSSProperties }): JSX.Element | null {
  const [link, setLink] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    let live = true
    setLink(null)
    setCopied(false)
    void api().getShareLink(gameId !== undefined ? { gameId } : appId !== undefined ? { appId } : 'perfil').then((l) => { if (live) setLink(l) }, () => undefined)
    return () => { live = false }
  }, [gameId, appId])
  useEffect(() => {
    if (!copied) return
    const h = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(h)
  }, [copied])
  if (!link) return null
  return (
    <button type="button" title="Copia um link para mandares a um amigo" onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => undefined)} style={style}>
      <span aria-live="polite">{copied ? 'Link copiado' : 'Copiar link'}</span>
    </button>
  )
}
