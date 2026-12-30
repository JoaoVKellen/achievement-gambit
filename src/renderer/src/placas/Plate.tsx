import { useEffect, useMemo, useRef, useState } from 'react'
import { NO_SCENE, livePlate, sceneOf, secretSet, tintOf, type LivePlateKey } from '../../../shared/cosmetics'
import type { BannerView, FriendLook, ProfileView } from '../../../shared/api'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { tinted, useMotion } from '../components/Cosmetics'
import { sceneSrc, useSecret } from '../cosmeticArt'
import { api } from '../data'
import { bannerImage, bannerSrc } from '../look'
import { BANNER_GRADIENTS } from '../profileFrames'
import { useTheme } from '../theme'
import { keepPlate, type PlateColors } from './pintor'

/**
 * A linha tem sempre a faixa de 8 para 1 encostada à direita, a desaparecer por trás do nome. Quando a
 * linha é mais estreita do que a faixa vê-se a ponta direita; num cartão alto (tema Encaixe) fica em cima.
 */
export const PLATE_CSS = `
.pl{position:absolute;inset:2px 0;border-radius:calc(12px*var(--ag-r,1));pointer-events:none;overflow:hidden;container-type:size}
.pl-w{position:absolute;inset:0}
.pl-f{position:absolute;right:0;top:0;width:800cqh;height:100cqh;max-width:none;object-fit:cover;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 46%);mask-image:linear-gradient(90deg,transparent 0,#000 46%)}
.pl-f canvas{display:block;width:100%;height:100%}
@container (max-aspect-ratio: 9/1){.pl-f{-webkit-mask-image:none;mask-image:none}.pl-w{-webkit-mask-image:linear-gradient(90deg,transparent 26%,#0004 48%,#000 80%);mask-image:linear-gradient(90deg,transparent 26%,#0004 48%,#000 80%)}}
@container (max-aspect-ratio: 5/2){.pl-f{width:320cqh;height:40cqh;right:50%;transform:translateX(50%)}.pl-w{-webkit-mask-image:linear-gradient(#000 12%,transparent 40%);mask-image:linear-gradient(#000 12%,transparent 40%)}}
.pl-row{min-height:60px;box-sizing:border-box}
@container (min-aspect-ratio: 5/2) and (max-aspect-ratio: 13/1){.pl-row .pl-w{-webkit-mask-image:linear-gradient(90deg,transparent 36%,#0005 56%,#000 84%);mask-image:linear-gradient(90deg,transparent 36%,#0005 56%,#000 84%)}}
.pl-row [data-friend-actions]{gap:8px!important}
.pl-row [data-friend-actions] button{padding:0 9px!important;gap:0!important;border-color:rgba(255,255,255,.22)!important;background:rgba(10,14,26,.72)!important;color:#fff!important}
.pl-row [data-friend-actions] button span{max-width:0;overflow:hidden;white-space:nowrap;transition:max-width .22s,margin .22s}
.pl-row [data-friend-actions] button:hover span,.pl-row [data-friend-actions] button:focus-visible span{max-width:90px;margin-left:6px}
@media (prefers-reduced-motion: reduce){.pl-row [data-friend-actions] button span{transition:none}}
`

/* ───────────── imagem de um amigo ───────────── */

const KEEP = 24
const images = new Map<string, Promise<string | null>>()
function friendImage(owner: string, version: string): Promise<string | null> {
  const id = `${owner}:${version}`
  const hit = images.get(id) ?? api().getFriendPlate(owner).catch(() => null)
  // a usada há mais tempo é a primeira a sair
  images.delete(id)
  images.set(id, hit)
  if (images.size > KEEP) images.delete(images.keys().next().value as string)
  // sem imagem não fica guardado: a próxima vez volta a pedir
  void hit.then((url) => { if (!url && images.get(id) === hit) images.delete(id) })
  return hit
}
/** O perfil curto chega uns segundos antes da imagem: se ainda não estiver no servidor, volta a pedir. */
const RETRY_MS = [5_000, 15_000, 45_000]
function useFriendImage(owner: string | null, version: string | undefined): string | null {
  const [got, setGot] = useState<{ id: string; url: string } | null>(null)
  const id = owner && version ? `${owner}:${version}` : ''
  useEffect(() => {
    if (!owner || !version) return
    let live = true
    let timer = 0
    const ask = (turn: number): void => {
      void friendImage(owner, version).then((url) => {
        if (!live) return
        if (url) setGot({ id, url })
        else if (turn < RETRY_MS.length) timer = window.setTimeout(() => ask(turn + 1), RETRY_MS[turn])
      })
    }
    ask(0)
    return () => { live = false; window.clearTimeout(timer) }
  }, [id, owner, version])
  return got?.id === id ? got.url : null
}

/* ───────────── a faixa ───────────── */

const rgb = (hex: string, or: [number, number, number]): [number, number, number] => {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : or
}

/** Um banner que se mexe. Por baixo fica um degradê da cor dele, para os PC sem WebGL2. */
export function LivePlate({ plate, colors }: { plate: LivePlateKey; colors: [string, string] }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null)
  const moves = useMotion()
  const [a, b] = colors
  const pair = useMemo<PlateColors>(() => [rgb(a, [0.6, 0.64, 0.78]), rgb(b, [0.3, 0.34, 0.5])], [a, b])
  useEffect(() => (ref.current ? keepPlate(ref.current, plate, pair, moves) : undefined), [plate, pair, moves])
  return <canvas ref={ref} />
}

/** o que é preciso do meu perfil para mostrar a minha linha */
export type OwnPlate = Pick<ProfileView, 'plateUrl'> & { banner: BannerView; bannerY: number }

/** O fundo próprio de alguém na lista de amigos. owner: o amigo; own: o meu perfil, no editor. */
export function Plate({ look, owner, own }: { look: Omit<FriendLook, 'shape'>; owner: string | null; own?: OwnPlate }): JSX.Element | null {
  const t = useTheme()
  const secret = useSecret(look.scene, owner)
  const friend = useFriendImage(look.plate === 'cena' || look.plate === 'minha' ? owner : null, look.plateImage)
  if (look.plate === 'nenhuma') return null
  const live = livePlate(look.plate)
  let src: string | null | undefined = null
  let y = 45
  /** os banners pré-definidos sem imagem são um degradê */
  let paint: string | undefined
  if (look.plate === 'minha') src = own ? own.plateUrl : friend
  else if (look.plate === 'cena' && look.scene !== NO_SCENE) src = secretSet(look.scene) ? secret?.art.parado : sceneSrc(look.scene, 'b')
  else if (look.plate === 'cena') {
    src = own ? bannerImage(own.banner) : look.banner ? bannerSrc(look.banner) : friend
    y = own?.bannerY ?? y
    const key = own ? (own.banner.kind === 'preset' ? own.banner.key : undefined) : look.banner
    if (!src && key) paint = BANNER_GRADIENTS[key]
  }
  if (!live && !src && !paint) return null
  const k = tintOf(look.tint).colors ?? secret?.set.colors ?? sceneOf(look.scene)?.colors ?? { acc: t.accentText, ac2: t.accentBtn }
  return (
    <span aria-hidden="true" data-testid="placa" data-plate={look.plate} className="pl">
      <span className="pl-w">
        {live
          ? <span className="pl-f" style={{ background: `linear-gradient(100deg, transparent 20%, ${live.color}59)` }}><LivePlate plate={live.key} colors={[k.acc, k.ac2]} /></span>
          : paint ? <span className="pl-f" style={{ background: paint }} />
          : <img className="pl-f" src={src ?? undefined} alt="" draggable={false} style={{ objectPosition: `center ${y}%`, filter: look.plate === 'cena' && look.scene !== NO_SCENE ? tinted(look.tint) : undefined }} />}
      </span>
    </span>
  )
}

/** A parte do meu perfil que a linha usa. */
export const ownPlate = (p: Pick<ProfileView, 'plateUrl' | 'banner'>, c: Pick<ProfileCustom, 'bannerY'>): OwnPlate => ({ plateUrl: p.plateUrl, banner: p.banner, bannerY: c.bannerY })
