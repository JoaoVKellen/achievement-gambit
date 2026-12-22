import { useEffect, useRef, useState, type CSSProperties } from 'react'

const FADE_MS = 800

/**
 * A arte do jogo, muito desfocada, por trás de toda a janela. Ao mudar de jogo a antiga fica por baixo
 * até a nova estar carregada e acabar de aparecer, para o fundo nunca passar por vazio.
 */
export function AmbientLayer({ art, blur, opacity }: { art: string; blur: number; opacity: number }): JSX.Element {
  /** a última arte que chegou a carregar */
  const [shown, setShown] = useState<string | null>(null)
  /** a anterior a essa, por baixo enquanto a nova aparece */
  const [below, setBelow] = useState<string | null>(null)
  const shownNow = useRef<string | null>(null)
  useEffect(() => {
    if (shownNow.current === art) return
    const img = new Image()
    const show = (): void => {
      setBelow(shownNow.current)
      shownNow.current = art
      setShown(art)
    }
    img.onload = show
    img.onerror = show
    img.src = art
    return () => { img.onload = null; img.onerror = null }
  }, [art])
  useEffect(() => {
    if (!below) return
    const timer = window.setTimeout(() => setBelow(null), FADE_MS)
    return () => window.clearTimeout(timer)
  }, [below])
  const under = shown !== art ? shown : below
  const layer = (url: string): CSSProperties => ({
    position: 'absolute', inset: 0, backgroundImage: `url(${JSON.stringify(url)})`, backgroundSize: 'cover', backgroundPosition: 'center', filter: `blur(${blur}px) saturate(140%)`
  })
  return (
    <div aria-hidden="true" style={{ position: 'absolute', inset: -80, zIndex: -1, pointerEvents: 'none', opacity }}>
      {under && under !== art && <div key={under} data-testid="ambient-art-old" className="ag-ambient" style={layer(under)} />}
      <div key={art} data-testid="ambient-art" className="ag-ambient" style={{ ...layer(art), opacity: shown === art ? 1 : 0 }} />
    </div>
  )
}
