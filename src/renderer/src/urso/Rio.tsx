import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RiverLight } from '../../../shared/appStyle'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { useMotion } from '../components/Cosmetics'
import { brilhos, ceuDaNoite, escala } from './agua'
import { aoPuxar, jaVai, type Arte } from './arte'

/** O rio com o urso a pescar, a encher o sítio onde está. As medidas estão em css.ts. */
export function Rio({ arte, luz, longe = false }: { arte: Arte; luz: RiverLight; longe?: boolean }): JSX.Element {
  const box = useRef<HTMLDivElement>(null)
  const pesca = useRef<HTMLVideoElement>(null)
  const puxa = useRef<HTMLVideoElement>(null)
  const [size, setSize] = useState({ w: 1440, h: 900 })
  const moves = useMotion()
  useLayoutEffect(() => {
    const el = box.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const o = new ResizeObserver(() => { if (el.clientWidth && el.clientHeight) setSize({ w: el.clientWidth, h: el.clientHeight }) })
    o.observe(el)
    return () => o.disconnect()
  }, [])
  useEffect(() => {
    const a = pesca.current, b = puxa.current
    if (!a || !b) return
    if (!moves) { a.pause(); b.pause(); b.classList.remove('on'); return }
    const go = (): void => {
      const at = jaVai()
      if (at === null) return
      b.currentTime = at
      b.play().then(() => b.classList.add('on'), () => undefined)
    }
    a.play().catch(() => undefined)
    go()
    return aoPuxar(go)
  }, [moves, arte])
  return (
    <div ref={box} className="ur-rio" data-testid="rio" data-luz={luz} aria-hidden="true">
      <div className="ur-palco" style={{ backgroundImage: `url("${arte.rio}")`, transform: `scale(${escala(size.w, size.h, longe)})` }}>
        <video ref={pesca} src={arte.pesca} muted loop playsInline preload="auto" />
        <video ref={puxa} src={arte.puxa} muted playsInline preload="auto" className="ur-puxa" onEnded={(e) => e.currentTarget.classList.remove('on')} />
        <LiveCanvas draw={brilhos} fps={10} />
      </div>
      {luz !== 'tarde' && <i key={luz} className="ur-luz" />}
      {luz === 'noite' && <LiveCanvas draw={ceuDaNoite} fps={10} />}
    </div>
  )
}
