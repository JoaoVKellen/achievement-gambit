import { useEffect, useRef, type ReactNode } from 'react'
import { HATS, OUTFITS, hatsOf, outfitsOf, type PetWear } from '../../../shared/pet/outfits'
import { PETS, type PetId } from '../../../shared/pet/settings'
import { Fold } from '../components/SettingRows'
import { rad } from '../glass'
import { useTheme } from '../theme'
import { loadSheet } from './art'
import { drawPet, type Sheet } from './draw'

const W = 220, H = 240
/** o pet parado, e a seguir a passear no mesmo sítio */
const POSES: [row: number, cols: number[], fps: number, seconds: number][] = [[0, [0], 1, 2], [2, [0, 1, 2, 3], 7, 3]]

/** O pet em movimento, já com o que tem vestido. */
function Preview({ pet, wear }: { pet: PetId; wear: PetWear }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const { outfit, hat } = wear
  useEffect(() => {
    let raf = 0, gone = false, shown = ''
    const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const r = window.devicePixelRatio || 1
    const paint = (sheet: Sheet, row: number, col: number): void => {
      const c = ref.current, g = c?.getContext('2d')
      if (!c || !g || shown === `${row},${col}`) return
      shown = `${row},${col}`
      c.width = W * r; c.height = H * r
      g.setTransform(r, 0, 0, r, 0, 0)
      drawPet(g, sheet, { pet, row, col, x: W / 2, y: H - 12, dir: 1, scale: 0.68, fit: PETS[pet].fit, sx: 1, sy: 1, rot: 0, alpha: 1, hang: null, shadow: 0, snack: null, parts: [] }, 0, 0)
    }
    loadSheet(pet, { outfit, hat }).then((sheet) => {
      if (gone) return
      if (still) return paint(sheet, 0, 0)
      const total = POSES.reduce((n, p) => n + p[3], 0), t0 = performance.now()
      const step = (now: number): void => {
        let t = (Math.max(0, now - t0) / 1000) % total, i = 0
        while (t >= POSES[i][3]) t -= POSES[i++][3]
        const [row, cols, fps] = POSES[i]
        paint(sheet, row, cols[Math.floor(t * fps) % cols.length])
        raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }).catch(() => undefined)
    return () => { gone = true; cancelAnimationFrame(raf) }
  }, [pet, outfit, hat])
  return <canvas ref={ref} role="img" aria-label={`${PETS[pet].name} com o que tem vestido`} style={{ width: W, height: H, flex: 'none' }} />
}

/** A roupa e o acessório de um pet. Trocar vê-se logo aqui e no ecrã. */
export function PetCloset({ pet, wear, onChange }: { pet: PetId; wear: PetWear; onChange(w: PetWear): void }): JSX.Element | null {
  const t = useTheme()
  const outfits = outfitsOf(pet), hats = hatsOf(pet)
  if (!outfits.length && !hats.length) return null
  const pill = (label: string, on: boolean, pick: () => void): JSX.Element => (
    <button
      key={label} type="button" className="ag-btn" aria-pressed={on} onClick={pick}
      style={{ minHeight: 40, padding: '8px 16px', borderRadius: rad(12), font: 'inherit', fontSize: 14, fontWeight: 600, color: t.text, cursor: 'pointer', background: on ? t.fill : 'transparent', border: `2px solid ${on ? t.accentBtn : t.fill}` }}
    >{label}</button>
  )
  const group = (title: string, children: ReactNode): JSX.Element => (
    <div role="group" aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <span style={{ fontSize: 13, color: t.sub }}>{title}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{children}</div>
    </div>
  )
  const worn = [wear.outfit && OUTFITS[wear.outfit].name, wear.hat && HATS[wear.hat].name].filter(Boolean).join(' e ')
  return (
    <Fold id="pet-vestir" title="Vestir o pet" summary={worn || 'Como nasceu'}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px 28px', padding: '8px 18px 18px' }}>
        <Preview pet={pet} wear={wear} />
        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          {outfits.length > 0 && group('Roupa', [
            pill('Original', !wear.outfit, () => onChange({ ...wear, outfit: null })),
            ...outfits.map((id) => pill(OUTFITS[id].name, wear.outfit === id, () => onChange({ ...wear, outfit: id })))
          ])}
          {hats.length > 0 && group('Na cabeça', [
            pill('Nada', !wear.hat, () => onChange({ ...wear, hat: null })),
            ...hats.map((id) => pill(HATS[id].name, wear.hat === id, () => onChange({ ...wear, hat: id })))
          ])}
        </div>
      </div>
    </Fold>
  )
}
