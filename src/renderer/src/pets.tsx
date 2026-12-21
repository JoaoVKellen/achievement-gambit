import type { CSSProperties } from 'react'

/**
 * Sprites dos pets (feitos no Gemini, recortados com fundo transparente).
 * - stills/<espécie>-cria.webp e -adulto.webp para todas; o Ouro tem também -jovem e -lenda
 * - loops/<espécie>.webp: folha 6 frames × 5 linhas (parado, feliz, comer, banho, dormir), fase adulta
 * - casinhas/<id>.webp: fundos das casinhas
 */
const stills = import.meta.glob('./assets/pets/stills/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const loops = import.meta.glob('./assets/pets/loops/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const homes = import.meta.glob('./assets/pets/casinhas/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export type PetPhase = 'ovo' | 'cria' | 'jovem' | 'adulto' | 'lenda'
export type PetAction = 'parado' | 'feliz' | 'comer' | 'banho' | 'dormir'

const ROW: Record<PetAction, number> = { parado: 0, feliz: 1, comer: 2, banho: 3, dormir: 4 }
/** tamanho relativo de cada fase (o pet cresce) */
/** nas folhas de loop o pet ocupa só parte de cada frame: aumenta para bater com os stills */
const SHEET_ZOOM = 1.45
const SCALE: Record<PetPhase, number> = { ovo: 0.5, cria: 0.62, jovem: 0.78, adulto: 0.94, lenda: 1 }

const still = (name: string): string | undefined => stills[`./assets/pets/stills/${name}.webp`]
export const homeSrc = (id: string): string | undefined => homes[`./assets/pets/casinhas/${id}.webp`]
export const hasLoop = (speciesId: string): boolean => !!loops[`./assets/pets/loops/${speciesId}.webp`]

function stillFor(speciesId: string, phase: PetPhase): string | undefined {
  if (phase === 'ovo') return still('ovo')
  if (phase === 'jovem') return still(`${speciesId}-jovem`) ?? still(`${speciesId}-cria`)
  if (phase === 'lenda') return still(`${speciesId}-lenda`) ?? still(`${speciesId}-adulto`)
  return still(`${speciesId}-${phase}`)
}

export const PETS_CSS = `
.ag-pet{position:relative;display:flex;align-items:flex-end;justify-content:center;pointer-events:none}
.ag-pet img,.ag-pet .ag-pet-sheet{image-rendering:pixelated;filter:drop-shadow(0 6px 10px rgba(0,0,0,.35))}
.ag-pet .ag-pet-sheet{background-repeat:no-repeat;background-size:600% 500%;animation:agPetSheet .9s steps(6) infinite}
.ag-pet[data-action=dormir] .ag-pet-sheet{animation-duration:1.8s}
@keyframes agPetSheet{from{background-position-x:0%}to{background-position-x:120%}}
.ag-pet-body{transform-origin:50% 100%}
.ag-pet[data-action=parado] .ag-pet-body{animation:agPetIdle 2.6s ease-in-out infinite}
.ag-pet[data-action=feliz] .ag-pet-body{animation:agPetHop .55s cubic-bezier(.3,.7,.4,1) infinite}
.ag-pet[data-action=comer] .ag-pet-body{animation:agPetChomp .45s ease-in-out infinite}
.ag-pet[data-action=banho] .ag-pet-body{animation:agPetWiggle .35s ease-in-out infinite}
.ag-pet[data-action=dormir] .ag-pet-body{animation:agPetSleep 3.2s ease-in-out infinite}
.ag-pet[data-phase=ovo] .ag-pet-body{animation:agPetEgg 3s ease-in-out infinite}
@keyframes agPetIdle{0%,100%{transform:translateY(0) scale(1,1)}50%{transform:translateY(-3%) scale(1.01,.99)}}
@keyframes agPetHop{0%,100%{transform:translateY(0) scale(1.04,.96)}45%{transform:translateY(-14%) scale(.97,1.04)}}
@keyframes agPetChomp{0%,100%{transform:scale(1,1)}50%{transform:scale(1.05,.94)}}
@keyframes agPetWiggle{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}}
@keyframes agPetSleep{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,.97)}}
@keyframes agPetEgg{0%,80%,100%{transform:rotate(0)}85%{transform:rotate(-7deg)}90%{transform:rotate(6deg)}95%{transform:rotate(-3deg)}}
.ag-pet-fx{position:absolute;left:50%;font-size:18px;line-height:1;pointer-events:none;animation:agPetFx 1.6s ease-out infinite;opacity:0}
.ag-pet-fx:nth-child(3){animation-delay:.5s;margin-left:14px}
.ag-pet-fx:nth-child(4){animation-delay:1s;margin-left:-14px}
@keyframes agPetFx{0%{opacity:0;transform:translate(-50%,0) scale(.6)}20%{opacity:1}100%{opacity:0;transform:translate(-50%,-46px) scale(1.1)}}
.ag-pet[data-rare=true] img,.ag-pet[data-rare=true] .ag-pet-sheet{filter:hue-rotate(150deg) saturate(1.25) drop-shadow(0 0 8px rgba(255,255,255,.55))}
.ag-pet[data-phase=lenda] img,.ag-pet[data-phase=lenda] .ag-pet-sheet{filter:drop-shadow(0 0 10px rgba(255,214,110,.75)) drop-shadow(0 6px 10px rgba(0,0,0,.35))}
.ag-pet[data-phase=lenda][data-rare=true] img,.ag-pet[data-phase=lenda][data-rare=true] .ag-pet-sheet{filter:hue-rotate(150deg) saturate(1.25) drop-shadow(0 0 12px rgba(255,214,110,.8))}
@media (prefers-reduced-motion: reduce){.ag-pet .ag-pet-body,.ag-pet .ag-pet-sheet,.ag-pet-fx{animation:none!important}}
`

const FX: Partial<Record<PetAction, string>> = { feliz: '♥', comer: '✦', banho: '○', dormir: 'z' }
const FX_COLOR: Record<PetAction, string> = { parado: '#FFFFFF', feliz: '#FF8FB0', comer: '#8CA9FF', banho: '#9EDCFF', dormir: '#C9D3FF' }

/**
 * Um pet a mexer-se. Com folha de loop (fase adulta ou lenda), usa os frames do Gemini;
 * nas outras fases, o still com uma animação em CSS.
 */
export function PetSprite({ speciesId, phase, action = 'parado', rare = false, size = 160, flip = false, label }: {
  speciesId: string
  phase: PetPhase
  action?: PetAction
  rare?: boolean
  size?: number
  flip?: boolean
  label?: string
}): JSX.Element {
  const box = Math.round(size * SCALE[phase])
  const sheet = (phase === 'adulto' || phase === 'lenda') && !(phase === 'lenda' && still(`${speciesId}-lenda`))
    ? loops[`./assets/pets/loops/${speciesId}.webp`]
    : undefined
  const src = stillFor(speciesId, phase)
  const flipStyle: CSSProperties = flip ? { transform: 'scaleX(-1)' } : {}
  const fx = phase === 'ovo' ? undefined : FX[action]
  return (
    <div className="ag-pet" data-action={action} data-phase={phase} data-rare={rare} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} style={{ width: size, height: size }}>
      <div className="ag-pet-body" style={{ width: box, height: box, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
        {sheet ? (
          <div className="ag-pet-sheet" style={{ width: Math.round(box * SHEET_ZOOM), height: Math.round(box * SHEET_ZOOM), flex: 'none', backgroundImage: `url(${sheet})`, backgroundPositionY: `${(ROW[action] / 4) * 100}%`, ...flipStyle }} />
        ) : src ? (
          <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain', objectPosition: '50% 100%', display: 'block', opacity: action === 'dormir' ? 0.9 : 1, ...flipStyle }} />
        ) : null}
      </div>
      {fx && [0, 1, 2].map((i) => <span key={i} className="ag-pet-fx" style={{ top: '18%', color: FX_COLOR[action] }}>{fx}</span>)}
    </div>
  )
}
