import { memo, useEffect, useRef, useState, type CSSProperties } from 'react'
import { CHORES, CHORE_TEXT, houseLayout, type Box, type Chore, type HouseLayout, type HouseRooms } from '../../../shared/pet/house'
import { PETS, type PetId } from '../../../shared/pet/settings'
import { FURNITURE_ART, scenePicture } from './houseArt'

/**
 * O pet que anda pela página (ProfilePet) e a casa dele vivem em sítios diferentes da página e falam por eventos:
 * a casa chama-o para um sítio, e ele diz-lhe o que está a fazer, para ela baixar a luz ou pôr a bola a saltar.
 */
export const CALL_PET = 'pet-casa', PET_DOES = 'pet-faz'
export interface PetDoing { chore: Chore | null; home: boolean }
/** o que a casa escreve no seu elemento, para o pet saber onde está cada coisa */
export interface HouseMap extends Pick<HouseLayout, 'spots' | 'floor'> { tub: Box; front: string }

const HOUSE_CSS = `
.ph{position:absolute;inset:0;overflow:hidden;background:#1B1512;border-radius:inherit}
.ph-room{position:absolute;top:0;bottom:0;overflow:hidden}
.ph-room+.ph-room{border-left:8px solid #3B2A1E;box-shadow:inset 2px 0 0 #1C120B}
.ph img{position:absolute;max-width:none;image-rendering:pixelated;user-select:none}
.ph-shade{position:absolute;height:4px;background:rgba(0,0,0,.34)}
.ph-ball{position:absolute;image-rendering:pixelated;background-size:800% 100%}
.ph[data-plays] .ph-ball{animation:phSpin .88s steps(8) infinite,phBounce .46s cubic-bezier(.2,.6,.4,1) infinite alternate}
@keyframes phSpin{to{background-position-x:114.2857%}}
@keyframes phBounce{from{transform:translateY(0)}to{transform:translateY(-68px)}}
.ph-night{position:absolute;inset:0;background:#070B26;opacity:0;transition:opacity 1.2s;pointer-events:none}
.ph[data-night] .ph-night{opacity:.45}
.ph-name{position:absolute;left:10px;top:10px;max-width:calc(100% - 20px);padding:4px 11px;border-radius:99px;background:rgba(11,13,20,.8);color:#F1F2F7;font:600 12px/1.45 Inter,system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.ph-hit{position:absolute;border:0;padding:0;background:transparent;border-radius:12px;cursor:pointer}
.ph-hit:hover{background:rgba(255,255,255,.1)}
.ph-hit:focus-visible{outline:3px solid #fff;outline-offset:-3px}
@media (prefers-reduced-motion:reduce){.ph[data-plays] .ph-ball{animation:none}.ph-night{transition:none}}
`

const at = (b: Box): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h })
/** onde se carrega para chamar o pet: o móvel, com folga, ou à volta da cama do cenário */
function hitBox(l: HouseLayout, c: Chore): CSSProperties {
  const s = l.spots[c]
  if (c === 'dormir') return at({ x: s.x - 52, y: s.y - 62, w: 104, h: 76 })
  const f = l.furniture[c === 'banho' ? 'banheira' : c === 'comer' ? 'taca' : 'bola']
  const w = Math.max(52, f.w + 8), h = Math.max(52, f.h + 8)
  return at({ x: f.x + (f.w - w) / 2, y: f.y + f.h + 4 - h, w, h })
}

/** Quantos píxeis do ecrã há por cada px; muda ao passar a janela para outro monitor. */
function useRatio(): number {
  const [ratio, set] = useState(() => window.devicePixelRatio || 1)
  useEffect(() => {
    const look = (): void => set(window.devicePixelRatio || 1)
    window.addEventListener('resize', look)
    return () => window.removeEventListener('resize', look)
  }, [])
  return ratio
}

/** A casa do pet, a encher o bloco. Sem pet na página é só o cenário; na montagem (still) não se carrega em nada. */
export const House = memo(function House({ w, h, most, rooms, pet, named, still }: {
  w: number
  h: number
  /** divisões que o tamanho do bloco pede */
  most: number
  rooms: HouseRooms
  pet: PetId | null
  /** mostra quem lá vive e o que está a fazer */
  named: boolean
  still: boolean
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  const [does, setDoes] = useState<PetDoing>({ chore: null, home: false })
  const l = houseLayout(w, h, most, rooms, useRatio())
  const art = FURNITURE_ART[l.grain], f = l.furniture
  useEffect(() => {
    const el = root.current
    const hear = (e: Event): void => setDoes((e as CustomEvent<PetDoing>).detail)
    el?.addEventListener(PET_DOES, hear)
    return () => el?.removeEventListener(PET_DOES, hear)
  }, [])
  const map: HouseMap = { spots: l.spots, floor: l.floor, tub: f.banheira, front: art.frente }
  const shade = (b: Box, part: number): JSX.Element => <i className="ph-shade" style={{ left: b.x + (b.w * (1 - part)) / 2, width: b.w * part, top: l.floor - 3 }} />
  const live = !still && pet !== null
  const doing = !live ? null : does.chore ? CHORE_TEXT[does.chore].doing : does.home ? 'em casa' : 'a passear'
  return (
    <div ref={root} className="ph" data-casa={JSON.stringify(map)} data-rooms={l.rooms.length} data-night={live && does.chore === 'dormir' ? '' : undefined} data-plays={live && does.chore === 'brincar' ? '' : undefined}>
      <style>{HOUSE_CSS}</style>
      {l.rooms.map((r) => (
        <div key={r.chores[0]} className="ph-room" style={{ left: r.x, width: r.w }}><img src={scenePicture(r.scene, r.art)} alt="" draggable={false} style={at(r.img)} /></div>
      ))}
      {shade(f.banheira, 0.72)}{shade(f.taca, 0.96)}{shade(f.bola, 0.6)}
      <img src={art.atras} alt="" draggable={false} style={at(f.banheira)} />
      <img src={art.taca} alt="" draggable={false} style={at(f.taca)} />
      <span className="ph-ball" aria-hidden="true" style={{ ...at(f.bola), backgroundImage: `url(${JSON.stringify(art.bola)})` }} />
      <div className="ph-night" />
      {named && <span className="ph-name">{pet ? PETS[pet].name + (doing ? `, ${doing}` : '') : 'Casa do pet'}</span>}
      {live && CHORES.map((c) => (
        <button key={c} type="button" className="ph-hit" aria-label={`${PETS[pet].name}: ${CHORE_TEXT[c].name.toLowerCase()}`} title={CHORE_TEXT[c].name} style={hitBox(l, c)}
          onClick={() => root.current?.dispatchEvent(new CustomEvent<Chore>(CALL_PET, { detail: c, bubbles: true }))} />
      ))}
    </div>
  )
})
