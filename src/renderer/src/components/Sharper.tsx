import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

const STEAM = 'https://cdn.cloudflare.steamstatic.com/steam/apps'

/** Cada imagem da Steam: o tamanho da normal e as versões maiores, da melhor para a mais comum (nem todos os jogos as têm). */
const KINDS = {
  /** library_hero.jpg, o fundo largo */
  hero: { size: [1920, 620], files: ['library_hero_2x.jpg'] },
  /** header.jpg, a imagem pequena das listas */
  wide: { size: [460, 215], files: ['header_2x.jpg', 'capsule_616x353.jpg'] },
  /** library_600x900.jpg, que apesar do nome tem 300 x 450 */
  tall: { size: [300, 450], files: ['library_600x900_2x.jpg'] }
} as const
export type SteamImageKind = keyof typeof KINDS

/** abaixo disto a diferença não se vê, e a imagem grande pesa quatro vezes mais */
const STRETCH = 1.15

/** As versões maiores a pedir para uma caixa deste tamanho (em píxeis da app): nenhuma se a normal chegar. */
export function sharperUrls(appId: number | null, kind: SteamImageKind, width: number, height: number, dpr = window.devicePixelRatio || 1): string[] {
  const { size: [w, h], files } = KINDS[kind]
  if (appId === null || Math.max(width / w, height / h) * dpr <= STRETCH) return []
  return files.map((f) => `${STEAM}/${appId}/${f}`)
}

/** versões que a Steam não tem: não se volta a pedir a mesma até a app fechar */
const missing = new Set<string>()

/**
 * A versão grande de uma imagem da Steam, por cima da normal. Mede a caixa onde está (o elemento pai) e só pede
 * a grande se a normal aparecer esticada; se o jogo não a tiver, fica a normal, como antes.
 */
export function Sharper({ appId, kind, className, style }: { appId: number | null; kind: SteamImageKind; className?: string; style?: CSSProperties }): JSX.Element | null {
  const img = useRef<HTMLImageElement>(null)
  const [urls, setUrls] = useState<string[]>([])
  const [ready, setReady] = useState<string | null>(null)
  useLayoutEffect(() => {
    setUrls([])
    const box = img.current?.parentElement
    if (!box) return
    const measure = (): void => {
      const r = box.getBoundingClientRect()
      const list = sharperUrls(appId, kind, r.width, r.height).filter((u) => !missing.has(u))
      // uma vez pedida, a grande fica: um cartão que encolhe não volta à normal
      if (list.length > 0) setUrls(list)
    }
    if (typeof ResizeObserver === 'undefined') { measure(); return }
    // o observador só mede depois de a página estar desenhada, e outra vez se a caixa crescer (o jogo escolhido de uma fila)
    const seen = new ResizeObserver(measure)
    seen.observe(box)
    return () => seen.disconnect()
  }, [appId, kind])
  if (appId === null) return null
  const src = urls[0]
  return (
    <img
      ref={img} src={src} alt="" aria-hidden="true" data-sharper={kind} decoding="async" className={className}
      onLoad={() => setReady(src)} onError={() => { missing.add(src); setUrls((l) => l.slice(1)) }}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style, opacity: src && ready === src ? 1 : 0 }}
    />
  )
}
