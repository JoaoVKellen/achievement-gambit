import { useState } from 'react'
import type { ToastPayload } from '../../../shared/api'
import type { ConsoleKey } from '../../../shared/appStyle'
import { FONT_STACKS } from '../appStyle'
import { IconTrophy } from '../components/Icons'
import { fmtNum } from '../format'
import { art, cupOf } from './art'

type Unlock = Extract<ToastPayload, { kind: 'unlock' }>

const pct = (n: number): string => `${n.toLocaleString('pt-PT', { maximumFractionDigits: 1 })}%`
/** a linha pequena de uma conquista, à maneira de cada tema */
export function unlockLine(kind: ConsoleKey, u: Unlock): string {
  if (u.test) return 'Notificação de teste'
  const rare = u.rarityPct !== null && u.rarityPct <= 20
  if (kind === 'torres') return rare ? `Conquista gravada, só ${pct(u.rarityPct!)} a têm` : 'Conquista gravada no cartão'
  if (kind === 'onda') return `Ganhaste uma conquista de ${cupOf(u.rarityTier)}`
  if (kind === 'canais') return 'Chegou uma conquista ao mural'
  return rare ? `Conquista rara, só ${pct(u.rarityPct!)} a têm` : `Conquista em ${u.gameName}`
}

/** O aviso com a forma do tema de consola (460 × 128, notify/feed.ts). title e line: o texto dos avisos que não são de uma conquista. */
export function ConsoleToast({ kind, toast, title, line }: { kind: ConsoleKey; toast: Exclude<ToastPayload, { kind: 'price' }>; title: string; line: string }): JSX.Element {
  const u = toast.kind === 'unlock' ? toast : null
  const object = kind === 'torres' && u?.genre ? art(`ob-${u.genre}`) : kind === 'onda' ? art(`tc-${u ? cupOf(u.rarityTier) : 'ouro'}`) : null
  // a imagem do jogo ou, se não carregar, o ícone da conquista
  const photos = [u?.imageUrl, u?.iconUrl].filter((x): x is string => !!x)
  const [bad, setBad] = useState(0)
  const photo = photos[bad]
  return (
    <div className={`ag-toast ct ct-${kind}`} role="status" data-style={kind} style={{ fontFamily: FONT_STACKS[kind].body }}>
      <style>{CSS}</style>
      {object
        ? <span className="ct-obj" aria-hidden="true"><img src={object} alt="" /></span>
        : <span className="ct-img" aria-hidden="true">{photo ? <img src={photo} alt="" onError={() => setBad((n) => n + 1)} /> : <IconTrophy size={30} />}</span>}
      <div><small>{u ? unlockLine(kind, u) : `${line.charAt(0).toUpperCase()}${line.slice(1)}`}</small><strong>{title}</strong></div>
      {'xp' in toast && <em>+{fmtNum(toast.xp)} XP</em>}
    </div>
  )
}

const CSS = `
.ct{position:absolute;inset:14px;box-sizing:border-box;display:flex;align-items:center;gap:16px;padding:0 20px;overflow:hidden}
.ct>div{flex:1;min-width:0}
.ct small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px;line-height:1.4}
.ct strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:19px;line-height:1.25;font-weight:600}
.ct em{font-style:normal;font-size:14px;font-weight:600;white-space:nowrap}
.ct-obj,.ct-img{flex:none;display:grid;place-items:center;width:72px;height:72px}
.ct-obj img{width:72px;height:72px;object-fit:contain}
.ct-img{overflow:hidden}
.ct-img img{width:100%;height:100%;object-fit:cover}
.ct-torres{color:#DCE9FF;background:linear-gradient(100deg,#0A1740F2,#122867F2);border:1px solid #6E9BEA;box-shadow:inset 0 0 30px #3F7BFF66,0 0 14px #3F7BFF88}
.ct-torres small{color:#A9C8FF}
.ct-torres .ct-obj img{filter:drop-shadow(0 6px 8px rgba(0,0,0,.6));animation:ctGira 3.4s ease-in-out infinite}
@keyframes ctGira{0%,100%{transform:perspective(400px) rotateY(-28deg)}50%{transform:perspective(400px) rotateY(28deg)}}
.ct-onda{inset:20px 8px;border-radius:44px;padding:0 28px 0 16px;color:#fff;background:#071A44F0;box-shadow:0 8px 18px rgba(0,10,40,.45)}
.ct-onda small{color:#C3D6F6}
.ct-onda strong{font-weight:400}
.ct-canais{color:#36424C;background:linear-gradient(#fff,#EEF4F7);border:4px solid #35BEEA;border-radius:28px;box-shadow:0 0 14px #35BEEA}
.ct-canais small{color:#0A7196;font-weight:700}
.ct-canais strong{font-weight:800}
.ct-canais .ct-img{border-radius:16px;color:#0A7196;background:#E1F3FA}
.ct-encaixe{color:#F5F5F7;background:#2E2E34;border-radius:14px;padding:0 20px 0 14px;box-shadow:inset 6px 0 #2BA8DB,inset -6px 0 #F2604C,0 8px 18px rgba(0,0,0,.4)}
.ct-encaixe small{color:#5FDCF0;font-weight:600}
.ct-encaixe .ct-img{border-radius:8px;margin-left:6px;background:#1F1F23;color:#5FDCF0}
.ct-encaixe em{margin-right:6px}
@media (prefers-reduced-motion:reduce){.ct *{animation:none!important}}
`
