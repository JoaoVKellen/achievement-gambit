import { useEffect, useState, type CSSProperties } from 'react'
import type { MenuKey } from '../../../shared/appStyle'
import { ITEMS, type ScreenName } from '../components/Sidebar'
import { useTheme } from '../theme'
import { art } from './art'
import { palcoBar } from '../palcos/PalcoMenu'
import { OndaIcon } from './ondaIcons'

export const CONSOLE_MENUS = ['anel', 'cruzada', 'doca'] as const
export type ConsoleMenuKey = (typeof CONSOLE_MENUS)[number]
export const isConsoleMenu = (m: string): m is ConsoleMenuKey => (CONSOLE_MENUS as readonly string[]).includes(m)
/** altura das barras de cima e de baixo, para o Início ocupar o que sobra */
const BAR: Record<ConsoleMenuKey, number> = { anel: 0, cruzada: 116, doca: 108 }
export const barHeight = (m: MenuKey): number => (isConsoleMenu(m) ? BAR[m] : palcoBar(m))

/** nome da imagem de cada ecrã na doca (o Início não tem: usa o ícone do menu) */
const PICTURE: Partial<Record<ScreenName, string>> = { library: 'bib', achievements: 'taca', discover: 'tag', friends: 'gente', profile: 'eu', settings: 'reg' }
const dockArt = (s: ScreenName): string | null => (PICTURE[s] ? art(`bt-${PICTURE[s]}`) : null)

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const h = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(h)
  }, [])
  return now
}
export const hour = (d: Date): string => d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
const DAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const shortDay = (d: Date): string => `${DAYS[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`

/** As cores vêm do tema em uso, para cada menu servir também com os outros temas. */
const CSS = `
.cm{position:relative;z-index:5;box-sizing:border-box;color:var(--cm-text);font-family:var(--ag-body)}
.cm button{margin:0;border:0;background:none;color:inherit;font:inherit;cursor:pointer}
.cm button:focus-visible{outline:3px solid var(--cm-acc);outline-offset:3px}
.cm-anel{display:flex;flex-direction:column;justify-content:center;gap:2px;width:100%;padding:12px 18px 40px 10px}
.cm-anel button{min-height:48px;padding:0 6px;text-align:left;font-size:27px;font-weight:500;color:var(--cm-sub);transition:color .2s,text-shadow .2s,transform .2s}
.cm-anel button:is(:hover,[aria-current]){color:var(--cm-text);transform:translateX(12px)}
.cm-anel button[aria-current]{text-shadow:0 0 16px var(--cm-acc),0 0 34px var(--cm-acc)}
.cm-anel :is(svg,img){display:none}
.cm-cruzada{flex:0 0 ${BAR.cruzada}px;display:flex;align-items:flex-start;gap:4px;padding:12px 40px 0 28px}
.cm-cruzada button{flex:0 1 118px;min-width:0;display:grid;justify-items:center;align-content:start;gap:12px;height:96px;padding:10px 0 0;opacity:.86;transition:opacity .25s}
.cm-cruzada button svg{width:42px;height:42px;margin:1px 0;transition:transform .32s cubic-bezier(.2,.8,.2,1),filter .32s;filter:drop-shadow(0 2px 3px rgba(0,16,40,.4))}
.cm-cruzada button b{font-weight:400;font-size:17px;line-height:1;white-space:nowrap}
.cm-cruzada button:is(:hover,[aria-current]){opacity:1}
.cm-cruzada button:hover svg{transform:scale(1.1)}
.cm-cruzada button[aria-current] svg{transform:scale(1.36);filter:drop-shadow(0 0 9px color-mix(in srgb,var(--cm-acc) 85%,transparent))}
.cm-cruzada button[aria-current] b{font-weight:600}
.cm-cruzada time{margin-left:auto;padding-top:14px;font-size:20px;font-weight:300;white-space:nowrap}
.cm-doca{flex:0 0 ${BAR.doca}px;display:flex;justify-content:center;align-items:flex-start;padding-top:4px}
.cm-doca>div{display:flex;gap:14px;padding:9px 18px;border-radius:60px;background:var(--cm-surface);box-shadow:0 4px 18px rgba(0,0,0,.14)}
.cm-doca button{position:relative;width:60px;height:60px;padding:0;border-radius:50%;display:grid;place-items:center;transition:transform .18s}
.cm-doca button img{width:100%;height:100%;display:block}
.cm-doca button i{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:var(--cm-text);color:var(--cm-surface)}
.cm-doca button i svg{width:28px;height:28px}
.cm-doca button:hover{transform:translateY(-4px) scale(1.06)}
.cm-doca button[aria-current]{box-shadow:0 0 0 3px var(--cm-surface),0 0 0 6px var(--cm-acc)}
.cm-doca button b{position:absolute;top:calc(100% + 11px);left:50%;transform:translateX(-50%);white-space:nowrap;font-size:14px;font-weight:600;opacity:0;pointer-events:none}
.cm-doca button:is(:hover,:focus-visible) b,.cm-doca:not(:has(button:hover,button:focus-visible)) button[aria-current] b{opacity:1}
@media (max-width:1100px){.cm-cruzada time{display:none}}
@media (prefers-reduced-motion:reduce){.cm *{transition:none!important}}
`

/** O menu principal dos temas de consola (Definições › Aparência › Menu). */
export function ConsoleMenu({ kind, active, onNavigate }: { kind: ConsoleMenuKey; active: ScreenName; onNavigate: (s: ScreenName) => void }): JSX.Element {
  const t = useTheme()
  const now = useNow()
  const vars = {
    '--cm-text': t.text, '--cm-sub': t.sub, '--cm-surface': t.surface, '--cm-side': t.side, '--cm-line': t.edge, '--cm-acc': t.dark ? t.accentBright : t.accentText
  } as CSSProperties
  const button = (i: (typeof ITEMS)[number]): JSX.Element => {
    const pic = kind === 'doca' ? dockArt(i.key) : null
    return (
      <button key={i.key} type="button" onClick={() => onNavigate(i.key)} aria-current={active === i.key || active === i.also ? 'page' : undefined}>
        {pic ? <img src={pic} alt="" /> : kind === 'doca' ? <i>{i.icon}</i> : kind === 'cruzada' ? <OndaIcon name={i.key} /> : i.icon}<b>{i.label}</b>
      </button>
    )
  }
  return (
    <nav aria-label="Navegação principal" data-testid="skin-menu" data-kind={kind} className={`cm cm-${kind}`} style={vars}>
      <style>{CSS}</style>
      {kind === 'doca' ? <div>{ITEMS.map((i) => button(i))}</div> : (
        <>{ITEMS.map((i) => button(i))}{kind === 'cruzada' && <time>{shortDay(now)}, {hour(now)}</time>}</>
      )}
    </nav>
  )
}
