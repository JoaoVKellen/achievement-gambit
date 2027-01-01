import type { CSSProperties } from 'react'
import type { ToastPayload } from '../../../shared/api'
import { FONT_STACKS } from '../appStyle'
import { IconTrophy } from '../components/Icons'
import { fmtNum, fmtPct } from '../format'
import { useArte } from './arte'
import { PEIXE_CSS } from './css'
import { Peixe } from './Peixe'

const PEIXE = { lendaria: 'lendário', epica: 'épico', rara: 'raro', incomum: 'incomum', comum: 'comum', 'sem-dados': '' } as const

/** O aviso do tema: o urso, a rir, com o peixe que acabou de sair da água (460 × 128, notify/feed.ts). */
export function UrsoToast({ toast, title, line }: { toast: Exclude<ToastPayload, { kind: 'price' }>; title: string; line: string }): JSX.Element {
  const arte = useArte()
  const u = toast.kind === 'unlock' ? toast : null
  const small = !u ? `${line.charAt(0).toUpperCase()}${line.slice(1)}` : u.test ? 'Notificação de teste' : `Peixe ${PEIXE[u.rarityTier]}`.trim() + '!'
  return (
    <div className="ag-toast ut" role="status" data-style="urso" style={{ fontFamily: FONT_STACKS.urso.body, '--ut': FONT_STACKS.urso.title } as CSSProperties}>
      <style>{CSS}</style>
      <span className="ut-u" aria-hidden="true">{arte ? <img src={arte.ri} alt="" /> : <IconTrophy size={34} />}</span>
      <div><small>{small}</small><strong>{title}</strong>{u && <small>{u.gameName}{u.rarityPct !== null && `, ${fmtPct(u.rarityPct)} dos jogadores`}</small>}</div>
      <span className="ut-p" aria-hidden="true">{arte && <Peixe tier={u?.rarityTier ?? 'lendaria'} size={1.1} />}{'xp' in toast && <em>+{fmtNum(toast.xp)} XP</em>}</span>
    </div>
  )
}

const CSS = `
.ut{position:absolute;inset:14px 10px;box-sizing:border-box;display:flex;align-items:center;gap:12px;padding-right:14px;color:#3b2212;background:#fff3d6;box-shadow:0 -4px 0 #4a2c17,0 4px 0 #4a2c17,-4px 0 0 #4a2c17,4px 0 0 #4a2c17}
.ut-u{flex:0 0 138px;align-self:stretch;display:flex;align-items:flex-end;justify-content:center}
.ut-u img{display:block;width:144px;margin-top:-10px}
.ut>div{flex:1;min-width:0}
.ut small{display:block;font-size:13px;line-height:1.35;color:#6d4a2c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ut strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font:400 24px/1.02 var(--ut);margin:2px 0}
.ut-p{flex:none;display:grid;justify-items:center;gap:4px}
.ut em{font-style:normal;font-size:13px;font-weight:700}
.ut .ur-peixe{display:grid;place-items:center;animation:utSalta .9s cubic-bezier(.3,.6,.4,1) both}
@keyframes utSalta{0%{transform:translate(-50px,90px) rotate(-60deg)}55%{transform:translate(-10px,-26px) rotate(10deg)}}
@media (prefers-reduced-motion:reduce){.ut .ur-peixe{animation:none}}
${PEIXE_CSS}`
