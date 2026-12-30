import { useEffect, useState, type CSSProperties } from 'react'
import type { MenuKey } from '../../../shared/appStyle'
import { ITEMS, type ScreenName } from '../components/Sidebar'
import { useTheme } from '../theme'
import { art } from './art'

export const CONSOLE_MENUS = ['anel', 'cruzada', 'canais', 'doca'] as const
export type ConsoleMenuKey = (typeof CONSOLE_MENUS)[number]
export const isConsoleMenu = (m: string): m is ConsoleMenuKey => (CONSOLE_MENUS as readonly string[]).includes(m)
/** altura das barras de cima e de baixo, para o Início ocupar o que sobra */
const BAR: Record<ConsoleMenuKey, number> = { anel: 0, cruzada: 116, canais: 112, doca: 108 }
export const barHeight = (m: MenuKey): number => (isConsoleMenu(m) ? BAR[m] : 0)

/** nome da imagem de cada ecrã (a Início não tem: usa o ícone do menu) */
const PICTURE: Partial<Record<ScreenName, string>> = { library: 'bib', achievements: 'taca', discover: 'tag', friends: 'gente', profile: 'eu', settings: 'reg' }
export const screenArt = (kind: 'ic' | 'bt' | 'cn', s: ScreenName): string | null => (PICTURE[s] ? art(`${kind}-${PICTURE[s]}`) : null)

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
.cm-cruzada button{flex:0 1 118px;min-width:0;display:grid;justify-items:center;align-content:start;gap:12px;height:96px;padding:10px 0 0;opacity:.66;transition:opacity .25s}
.cm-cruzada button :is(img,svg){width:46px;height:44px;object-fit:contain;transition:transform .3s cubic-bezier(.2,.8,.2,1),filter .3s;filter:drop-shadow(0 4px 8px rgba(0,16,40,.45))}
.cm-cruzada button b{font-weight:400;font-size:17px;line-height:1;white-space:nowrap}
.cm-cruzada button:is(:hover,[aria-current]){opacity:1}
.cm-cruzada button[aria-current] :is(img,svg){transform:scale(1.3);filter:drop-shadow(0 0 12px var(--cm-acc))}
.cm-cruzada button[aria-current] b{font-weight:600}
.cm-cruzada time{margin-left:auto;padding-top:14px;font-size:20px;font-weight:300;white-space:nowrap}
.cm-canais{flex:0 0 ${BAR.canais}px;display:flex;align-items:flex-end;padding:0 28px 14px;gap:12px}
.cm-canais>svg{position:absolute;inset:0;width:100%;height:100%}
.cm-canais>div{position:relative;flex:1;display:flex;align-items:center;gap:12px}
.cm-canais>div:last-of-type{justify-content:flex-end}
.cm-canais button{flex:none;width:58px;height:58px;padding:0;border-radius:50%;display:grid;place-items:center;background:var(--cm-disc);border:3px solid var(--cm-line);color:var(--cm-sub);box-shadow:0 3px 8px rgba(40,56,70,.18);transition:transform .16s,border-color .16s}
.cm-canais button.gr{width:78px;height:78px;border-width:4px;border-color:var(--cm-ring);font-weight:800;font-size:15px}
.cm-canais button b{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.cm-canais button:is(:hover,[aria-current]){transform:scale(1.07);border-color:var(--cm-ring)}
.cm-canais button[aria-current]{color:var(--cm-acc);box-shadow:0 0 0 4px var(--cm-soft)}
.cm-canais svg.ic,.cm-canais button svg{width:26px;height:26px}
.cm-canais button.gr svg{width:34px;height:34px}
.cm-canais time{position:relative;text-align:center;line-height:1;color:var(--cm-sub);font-weight:700}
.cm-canais time strong{display:block;font-size:38px;letter-spacing:2px;margin-bottom:6px;font-weight:700}
.cm-canais time span{font-size:16px}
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
    '--cm-text': t.text, '--cm-sub': t.sub, '--cm-surface': t.surface, '--cm-side': t.side, '--cm-line': t.edge, '--cm-acc': t.dark ? t.accentBright : t.accentText, '--cm-soft': t.accentSoft,
    '--cm-disc': t.dark ? t.surface : 'radial-gradient(circle at 50% 30%,#fff,#DCE3E8)', '--cm-ring': t.dark ? t.accentText : '#35BEEA'
  } as CSSProperties
  const button = (i: (typeof ITEMS)[number], cls?: string): JSX.Element => {
    const pic = kind === 'cruzada' && t.dark ? screenArt('ic', i.key) : kind === 'doca' ? screenArt('bt', i.key) : null
    return (
      <button key={i.key} type="button" className={cls} title={kind === 'canais' ? i.label : undefined} onClick={() => onNavigate(i.key)} aria-current={active === i.key || active === i.also ? 'page' : undefined}>
        {pic ? <img src={pic} alt="" /> : kind === 'doca' ? <i>{i.icon}</i> : i.icon}<b>{i.label}</b>
      </button>
    )
  }
  const by = (...keys: ScreenName[]): (typeof ITEMS)[number][] => keys.map((k) => ITEMS.find((i) => i.key === k) as (typeof ITEMS)[number])
  return (
    <nav aria-label="Navegação principal" data-testid="skin-menu" data-kind={kind} className={`cm cm-${kind}`} style={vars}>
      <style>{CSS}</style>
      {kind === 'canais' ? (
        <>
          <svg viewBox="0 0 1440 112" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 6H330C420 6 430 34 520 34H920C1010 34 1020 6 1110 6H1450V130H-10Z" fill={t.side} stroke={t.dark ? t.accentText : '#35BEEA'} strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg>
          <div>{button(by('home')[0], 'gr')}{by('library', 'discover').map((i) => button(i))}</div>
          <time><strong>{hour(now)}</strong><span>{shortDay(now)}</span></time>
          <div>{by('friends', 'profile', 'settings').map((i) => button(i))}{button(by('achievements')[0], 'gr')}</div>
        </>
      ) : kind === 'doca' ? <div>{ITEMS.map((i) => button(i))}</div> : (
        <>{ITEMS.map((i) => button(i))}{kind === 'cruzada' && <time>{shortDay(now)}, {hour(now)}</time>}</>
      )}
    </nav>
  )
}
