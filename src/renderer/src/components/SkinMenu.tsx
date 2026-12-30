import { useEffect, useState } from 'react'
import type { SkinMenu as Kind } from '../../../shared/appStyle'
import type { ProfileView } from '../../../shared/api'
import { ConsoleMenu, isConsoleMenu } from '../consolas/ConsoleMenu'
import { SCENE_MENU_CSS } from '../skinsScene'
import { useTheme } from '../theme'
import { ITEMS, type ScreenName } from './Sidebar'

/** Menus por cima e por baixo do conteúdo; os outros ficam ao lado. */
export const isTopMenu = (m: string): boolean => ['fitas', 'metro', 'ogivas', 'bolhas', 'cruzada'].includes(m)
export const isLowMenu = (m: string): boolean => ['cartas', 'comandos', 'canais', 'doca'].includes(m)
/** ao lado, mas à direita */
export const isRightMenu = (m: string): boolean => m === 'recortes' || m === 'anel'
export const SKIN_MENU_WIDTH: Partial<Record<string, number>> = { mosaico: 228, recortes: 232, ambiente: 124, gravador: 252, fases: 218, lapides: 236, orbita: 262, letreiro: 284, anel: 236 }
/** altura que a barra de tarefas tapa no fim de cada ecrã */
export const TASKBAR = 48

/** As cores vêm todas do tema em uso, para cada menu servir também com os outros temas. */
const CSS = `
.sm{display:flex;box-sizing:border-box;color:var(--sm-text);font-family:var(--ag-body)}
.sm button{display:flex;align-items:center;gap:10px;min-height:44px;margin:0;padding:0 14px;border:0;background:none;color:inherit;font:inherit;font-size:15px;cursor:pointer}
.sm button:focus-visible,.sm-bar button:focus-visible{outline:3px solid var(--sm-acc);outline-offset:2px}
.sm-mosaico{display:grid;grid-template-columns:1fr 1fr;gap:5px;align-content:start;padding:18px 8px 18px 18px;width:100%}
.sm-mosaico button{flex-direction:column;justify-content:center;gap:6px;aspect-ratio:1;padding:4px;background:var(--sm-surface);border:2px solid var(--sm-line);box-shadow:inset 0 0 0 4px var(--sm-surface),inset 0 0 0 5px var(--sm-line);transition:background .2s,color .2s}
.sm-mosaico button:last-child:nth-child(odd){grid-column:span 2;aspect-ratio:auto;min-height:64px;flex-direction:row}
.sm-mosaico button:hover{background:var(--sm-soft)}
.sm-mosaico button[aria-current]{background:var(--sm-btn);color:var(--sm-on);box-shadow:inset 0 0 0 4px var(--sm-btn),inset 0 0 0 5px var(--sm-on)}
.sm-recortes{flex-direction:column;align-items:flex-start;gap:12px;padding:26px 18px;width:100%}
.sm-recortes button{background:#111;color:#fff;font-family:Anton,Impact,sans-serif;font-size:22px;text-transform:uppercase;letter-spacing:.02em;rotate:-2deg;box-shadow:0 5px 10px rgba(0,0,0,.3);transition:rotate .2s}
.sm-recortes button:nth-child(even){rotate:1.6deg;margin-left:22px;background:#fff;color:#111}
.sm-recortes button:nth-child(3n){font-family:"Special Elite",monospace;font-size:18px;text-transform:none}
.sm-recortes button:hover{rotate:0deg}
.sm-recortes button[aria-current]{background:#FFE14A;color:#111;box-shadow:0 0 0 3px #111}
.sm-recortes svg{display:none}
.sm-ambiente{flex-direction:column;gap:8px;padding:18px 6px 18px 12px;width:100%;align-items:center;color:var(--sm-wall)}
.sm-ambiente button{flex-direction:column;gap:6px;width:100%;padding:4px 0;font-size:13px}
.sm-ambiente svg{box-sizing:content-box;width:26px;height:26px;padding:8px;background:#F2EFD8;color:#1C2F8C;box-shadow:inset -2px -2px #A8A48A,2px 2px 0 rgba(0,0,0,.4)}
.sm-ambiente b{font-weight:400;padding:1px 5px}
.sm-ambiente button[aria-current] b,.sm-ambiente button:hover b{background:#1C2F8C;color:#fff;outline:1px dotted #fff}
.sm-bar{position:absolute;left:0;right:0;bottom:0;height:${TASKBAR - 4}px;z-index:15;box-sizing:border-box;display:flex;align-items:center;gap:6px;padding:4px 6px;background:#C9C9C9;color:#111;border-top:2px solid #fff;font:14px var(--ag-body)}
.sm-bar button,.sm-bar span{height:32px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:0 14px;border:0;background:#C9C9C9;color:#111;font:inherit;box-shadow:inset 2px 2px #fff,inset -2px -2px #6B6B6B}
.sm-bar button{cursor:pointer;font-weight:700}
.sm-bar .on{box-shadow:inset 2px 2px #6B6B6B,inset -2px -2px #fff;background:#DEDEDE;min-width:170px}
.sm-bar .rel{margin-left:auto;box-shadow:inset 1px 1px #6B6B6B,inset -1px -1px #fff;font-variant-numeric:tabular-nums}
.sm-fitas{flex:0 0 auto;justify-content:center;gap:14px;padding:0 28px;height:78px;align-items:flex-start;position:relative;z-index:5}
.sm-fitas button{height:62px;min-width:108px;justify-content:center;padding:8px 14px 16px;background:#5D1717;color:#FBE6BC;font-size:15px;clip-path:polygon(0 0,100% 0,100% 100%,50% 80%,0 100%);transition:height .25s ease,padding .25s ease}
.sm-fitas button:hover{height:68px;padding-top:14px}
.sm-fitas button[aria-current]{height:78px;padding-top:22px;background:#C08A2A;color:#22110D;font-weight:700}
.sm-fitas svg{display:none}
.sm-fitas button:focus-visible{outline-offset:-6px;outline-color:#fff}
.sm-gravador{flex-direction:column;align-self:flex-start;gap:2px;margin:20px 8px 20px 20px;padding:16px;width:100%;border:4px solid var(--sm-text);background:var(--sm-side)}
.sm-gravador button{min-height:42px;font-size:21px;line-height:1;text-transform:uppercase;padding:0 10px;text-align:left}
.sm-gravador button::before{content:"";width:0;height:0;border:7px solid transparent;border-left:11px solid currentColor;border-right:0;opacity:0}
.sm-gravador button:hover{background:var(--sm-soft)}
.sm-gravador button[aria-current]{background:var(--sm-text);color:var(--sm-side)}
.sm-gravador button[aria-current]::before{opacity:1}
.sm-gravador svg{display:none}
.sm-gravador p{margin:0 0 8px;padding:0 10px;font-size:15px;color:var(--sm-sub);text-transform:uppercase}
.sm-metro{flex:0 0 auto;position:relative;gap:0;padding:8px 34px 10px;z-index:5}
.sm-metro::before{content:"";position:absolute;left:calc(34px + (100% - 68px)/14);right:0;top:21px;height:10px;background:var(--sm-btn)}
.sm-metro button{flex:1 1 0;min-width:0;position:relative;flex-direction:column;gap:6px;padding:0 2px;font-size:14px;font-weight:600}
.sm-metro button::before{content:"";box-sizing:border-box;width:36px;height:36px;border-radius:50%;background:#fff;border:7px solid #14181C;transition:scale .2s}
.sm-metro button:hover::before{scale:1.12}
.sm-metro button[aria-current]{font-weight:800}
.sm-metro button[aria-current]::before{background:#FFC93C}
.sm-metro svg{display:none}
@media (prefers-reduced-motion:reduce){.sm button,.sm button::before{transition:none!important}}
`

function useClock(): string {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const h = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(h)
  }, [])
  return now.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
}

/** O menu principal nos temas que mudam a disposição (Definições › Aparência › Menu). */
export function SkinMenu({ kind, active, onNavigate }: { kind: Kind; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  if (isConsoleMenu(kind)) return <ConsoleMenu kind={kind} active={active} onNavigate={onNavigate} />
  const vars = {
    '--sm-text': t.text, '--sm-sub': t.sub, '--sm-line': t.edge, '--sm-surface': t.surface, '--sm-side': t.side, '--sm-soft': t.accentSoft,
    '--sm-btn': t.accentBtn, '--sm-on': t.onAccent, '--sm-acc': t.ring, '--sm-wall': t.wall === t.bg ? t.text : '#FFFFFF'
  } as React.CSSProperties
  return (
    <nav aria-label="Navegação principal" data-testid="skin-menu" data-kind={kind} className={`sm sm-${kind}`} style={vars}>
      <style>{CSS + SCENE_MENU_CSS}</style>
      {kind === 'gravador' && <p aria-hidden="true">Menu</p>}
      {ITEMS.map((i) => (
        <button key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={active === i.key || active === i.also ? 'page' : undefined}>
          {i.icon}<b style={{ fontWeight: 'inherit' }}>{i.label}</b>
        </button>
      ))}
    </nav>
  )
}

/** A barra de tarefas do menu "Ícones e barra de tarefas". */
export function Taskbar({ profile, active, onNavigate }: { profile: ProfileView | null; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const here = ITEMS.find((i) => i.key === active || i.also === active)
  const time = useClock()
  return (
    <div className="sm-bar" data-testid="taskbar">
      <button type="button" onClick={() => onNavigate('home')}>Ourox</button>
      <span className="on">{here?.label}</span>
      {profile && <button type="button" style={{ fontWeight: 400 }} onClick={() => onNavigate('profile')}>{profile.name ?? 'Jogador'}, nível {profile.level}</button>}
      <span className="rel">{time}</span>
    </div>
  )
}
