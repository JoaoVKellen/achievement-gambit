import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import type { AmbientPalette } from '../../shared/ambient'
import { SCENE_OPEN_MS, colorAround, glassLook, sceneIsLight, type SceneLight, type SceneRect } from '../../shared/sceneLight'
import { api } from './data'

/** Vidro que segue a luz do jogo: só entra com data-lit; sem leitura, fica o vidro escuro com a cor da capa. */
export const SCENE_CSS = `
@property --s{syntax:'<color>';inherits:true;initial-value:#101218}
@property --ink{syntax:'<color>';inherits:true;initial-value:#F2F4F8}
@property --sub{syntax:'<color>';inherits:true;initial-value:#C9CDD6}
[data-lit]{transition:--s .9s,--ink .5s,--sub .5s;color:var(--ink)}
[data-lit].ov-w,[data-lit] .ov-w{background:var(--s);color:var(--ink);border-color:var(--line);box-shadow:inset 0 1px 0 var(--shine),0 10px 30px rgba(0,0,0,0.2)}
[data-lit] .ov-input{background:var(--track);border-color:var(--line);color:var(--ink)}
[data-lit] .ov-input::placeholder{color:var(--sub);opacity:1}
@media (prefers-reduced-motion: reduce){[data-lit]{transition:none}}
`

export interface LitProps { 'data-lit'?: 'claro' | 'escuro'; style: CSSProperties }
const NONE: LitProps = { style: {} }

/** Cores de cada widget para esta cena; a chave '' é a do ecrã inteiro. */
export function looksFor(scene: SceneLight, rects: Record<string, SceneRect>, palette: AmbientPalette | null, light: boolean, opacity = 100): Record<string, LitProps> {
  const covered = Object.values(rects)
  const one = (r: SceneRect): LitProps => {
    const g = glassLook(colorAround(scene, r, covered), (light ? palette?.accentLight : palette?.accentDark) ?? (light ? '#2F52C4' : '#8CA9FF'), light, opacity)
    const line = light ? 'rgba(10,20,30,0.14)' : 'rgba(255,255,255,0.14)'
    return {
      'data-lit': light ? 'claro' : 'escuro',
      style: {
        '--s': g.glass, '--ink': g.ink, '--sub': g.sub, '--acc': g.accent, '--ag-eq': g.accent, '--cta': g.accent, '--on-cta': g.onAccent,
        '--line': line, '--shine': light ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.2)', '--track': light ? 'rgba(10,20,30,0.12)' : 'rgba(255,255,255,0.13)',
        '--halo': light ? '0 0 18px rgba(255,255,255,0.8),0 0 4px rgba(255,255,255,0.6)' : '0 2px 18px rgba(0,0,0,0.6),0 0 3px rgba(0,0,0,0.4)'
      } as CSSProperties
    }
  }
  return { '': one({ x: 0, y: 0, w: 1, h: 1 }), ...Object.fromEntries(Object.entries(rects).map(([id, r]) => [id, one(r)])) }
}

/**
 * Lê a luz do jogo enquanto a janela está à vista e devolve as cores de cada peça marcada com data-widget ou data-peca.
 * `trigger` volta a ler já (abriu, novidade); `every` é o intervalo.
 */
export function useSceneLook(root: RefObject<HTMLElement>, palette: AmbientPalette | null, opts: { enabled: boolean; every?: number; opacity?: number; trigger?: unknown }): { light: boolean | null; lit(id: string): LitProps } {
  const { enabled, every = SCENE_OPEN_MS, opacity = 100, trigger } = opts
  const [state, setState] = useState<{ light: boolean; looks: Record<string, LitProps> } | null>(null)
  const light = useRef<boolean | null>(null)
  useEffect(() => {
    if (!enabled) { light.current = null; setState(null); return }
    let live = true
    let timer: ReturnType<typeof setTimeout> | null = null
    const read = async (): Promise<void> => {
      timer = null
      if (document.visibilityState !== 'hidden') {
        const scene = await api().readScene().catch(() => null)
        if (!live) return
        if (!scene) { light.current = null; setState(null) } else {
          const rects: Record<string, SceneRect> = {}
          for (const el of root.current?.querySelectorAll<HTMLElement>('[data-widget],[data-peca]') ?? []) {
            const r = el.getBoundingClientRect()
            if (r.width > 0) rects[el.dataset.widget ?? el.dataset.peca ?? ''] = { x: r.left / window.innerWidth, y: r.top / window.innerHeight, w: r.width / window.innerWidth, h: r.height / window.innerHeight }
          }
          const l = (light.current = sceneIsLight(scene, Object.values(rects), light.current))
          setState({ light: l, looks: looksFor(scene, rects, palette, l, opacity) })
        }
      }
      if (live) timer = setTimeout(() => void read(), every)
    }
    void read()
    const vis = (): void => { if (document.visibilityState === 'visible' && timer) { clearTimeout(timer); void read() } }
    document.addEventListener('visibilitychange', vis)
    return () => { live = false; if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', vis) }
  }, [enabled, every, opacity, palette, trigger, root])
  return { light: state?.light ?? null, lit: (id) => (state ? state.looks[id] ?? state.looks[''] : NONE) }
}
