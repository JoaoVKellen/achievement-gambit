import { useId, type CSSProperties, type ReactNode } from 'react'
import type { ScreenName } from '../components/Sidebar'
import type { Cup } from './art'

/** Os ícones e as taças do tema Onda: desenho nosso em vetor, todos na mesma grelha de 48, para ficarem nítidos em qualquer tamanho. */

/** b = o que se vê; c = o que se recorta */
const GLYPHS: Partial<Record<ScreenName, [b: ReactNode, c?: ReactNode]>> = {
  home: [
    <path key="a" d="M22.1 5.5a2.9 2.9 0 0 1 3.8 0l5.6 4.9V8.7a1.7 1.7 0 0 1 1.7-1.7h2.6a1.7 1.7 0 0 1 1.7 1.7v7l5.9 5.2a2.2 2.2 0 0 1-1.45 3.85H38.5V40.2a3 3 0 0 1-3 3h-23a3 3 0 0 1-3-3V24.75H6.05A2.2 2.2 0 0 1 4.6 20.9z" />,
    <path key="b" d="M19.6 43.5V31.4a2 2 0 0 1 2-2h4.8a2 2 0 0 1 2 2v12.1z" />
  ],
  library: [
    <><rect x="5" y="7" width="9.6" height="30" rx="1.9" /><rect x="16.8" y="11.5" width="8.6" height="25.5" rx="1.9" /><rect x="29.3" y="8.4" width="9" height="28.4" rx="1.9" transform="rotate(-13 33.8 37)" /><rect x="3.5" y="39.6" width="41" height="4.2" rx="2.1" /></>,
    <><path d="M7.6 12.200h4.400M7.6 16.400h4.400M19.2 30.800h3.8" strokeWidth="2" /><path d="M32 14h4.4" strokeWidth="2" transform="rotate(-13 33.8 37)" /></>
  ],
  achievements: [
    <><path d="M13.5 5.500h21v11.200c0 7.3-4.3 12.3-10.5 12.300s-10.5-5-10.5-12.300z" /><path d="M13.8 9.600H8.300a2.6 2.6 0 0 0-2.6 2.900c.6 5.6 4 9 9.6 9.700M34.2 9.600h5.500a2.6 2.6 0 0 1 2.6 2.900c-.6 5.6-4 9-9.6 9.7" fill="none" stroke="currentColor" strokeWidth="3.4" /><path d="M21.6 28h4.800l.9 6.600h2.900a2 2 0 0 1 2 1.700l.3 1.900H15.500l.3-1.900a2 2 0 0 1 2-1.700h2.900z" /><rect x="12.5" y="39.2" width="23" height="4.3" rx="1.9" /></>
  ],
  discover: [
    <><path d="M9.9 15h28.200a2 2 0 0 1 2 1.800l2.1 23a3.4 3.4 0 0 1-3.4 3.700H9.200a3.4 3.4 0 0 1-3.4-3.700l2.1-23a2 2 0 0 1 2-1.800z" /><path d="M16.8 16v-3.200a7.2 7.2 0 0 1 14.4 0V16" fill="none" stroke="currentColor" strokeWidth="3.4" /></>,
    <path key="b" d="M16.8 22v.8a7.2 7.2 0 0 0 14.4 0V22" strokeWidth="3.2" />
  ],
  friends: [
    <><circle cx="33.6" cy="16.2" r="6.2" /><path d="M27 27.200h8.800a8.7 8.7 0 0 1 8.7 8.700v1.500a2 2 0 0 1-2 2H27z" /></>,
    <><circle cx="18.5" cy="15" r="10.6" fill="currentColor" stroke="none" /><path d="M1 46v-8a13.5 13.5 0 0 1 13.5-13.500h8A13.5 13.5 0 0 1 36 38v8z" fill="currentColor" stroke="none" /></>
  ],
  profile: [
    <><circle cx="24" cy="14.4" r="9.4" /><path d="M20 27.600h8c7.5 0 13 5 13 12.200v1.400a2.3 2.3 0 0 1-2.3 2.300H9.300A2.3 2.3 0 0 1 7 41.200v-1.400c0-7.2 5.5-12.2 13-12.200z" /></>
  ],
  settings: [
    <><rect x="4.5" y="15" width="39" height="27.5" rx="4" /><path d="M16.5 16v-4.300a3.7 3.7 0 0 1 3.7-3.700h7.600a3.7 3.7 0 0 1 3.7 3.700V16" fill="none" stroke="currentColor" strokeWidth="3.8" /></>,
    <><path d="M3 27.600h16.300M28.7 27.600H45" strokeWidth="2.4" strokeLinecap="butt" /><rect x="19.3" y="22.6" width="9.4" height="10" rx="2" strokeWidth="2.4" /></>
  ]
}
/** o que fica à frente do recorte (a pessoa da frente, nos Amigos) */
const FRONT: Partial<Record<ScreenName, ReactNode>> = {
  friends: <><circle cx="18.5" cy="15" r="8" /><path d="M15 27.200h7a11 11 0 0 1 11 11v2.300a2.3 2.3 0 0 1-2.3 2.300H6.300A2.3 2.3 0 0 1 4 40.500v-2.300a11 11 0 0 1 11-11z" /></>
}

export function OndaIcon({ name }: { name: ScreenName }): JSX.Element | null {
  const id = useId()
  const g = GLYPHS[name]
  if (!g) return null
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" data-icone={name}>
      <defs>
        <linearGradient id={`${id}l`} x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse"><stop offset=".2" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity=".74" /></linearGradient>
        <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48">
          <g style={{ color: '#fff' }} fill="currentColor">{g[0]}</g>
          {g[1] && <g style={{ color: '#000' }} fill={name === 'home' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={0} strokeLinecap="round">{g[1]}</g>}
          {FRONT[name] && <g style={{ color: '#fff' }} fill="currentColor">{FRONT[name]}</g>}
        </mask>
        <mask id={`${id}f`} maskUnits="userSpaceOnUse" x="0" y="0" width="48" height="48"><rect width="48" height="48" fill={`url(#${id}l)`} /></mask>
      </defs>
      <g mask={`url(#${id}f)`}><rect width="48" height="48" fill="currentColor" mask={`url(#${id}m)`} /></g>
    </svg>
  )
}

/** claro, cor e sombra do metal de cada taça */
const METAL: Record<Cup, [string, string, string]> = {
  platina: ['#FFFFFF', '#B4CDE6', '#4C6C92'], ouro: ['#FFF6CF', '#F1BC35', '#95600A'], prata: ['#FFFFFF', '#BCC5D0', '#5B6675'], bronze: ['#FFE0C8', '#CE7D45', '#6B3213']
}

/** Uma taça de metal; a de platina é outra peça: os chifres do Ourox a segurar uma esfera de luz. */
export function CupIcon({ cup, size, style }: { cup: Cup; size: number; style?: CSSProperties }): JSX.Element {
  const id = useId()
  const [a, b, c] = METAL[cup]
  const metal = `url(#${id}m)`
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" data-taca={cup} style={{ display: 'block', flex: 'none', ...style }}>
      <defs>
        <linearGradient id={`${id}m`} x1="9" y1="0" x2="39" y2="6" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor={c} /><stop offset=".16" stopColor={b} /><stop offset=".34" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset=".8" stopColor={c} /><stop offset="1" stopColor={b} /></linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="8" x2="0" y2="30" gradientUnits="userSpaceOnUse"><stop offset=".3" stopColor={c} stopOpacity="0" /><stop offset="1" stopColor={c} stopOpacity=".75" /></linearGradient>
        <radialGradient id={`${id}o`} cx=".36" cy=".3" r=".8"><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#A9E2FF" /><stop offset=".68" stopColor="#3C93EA" /><stop offset="1" stopColor="#12458F" /></radialGradient>
      </defs>
      {cup === 'platina'
        ? (
          <>
            <circle cx="24" cy="13.5" r="9.6" fill={`url(#${id}o)`} />
            <ellipse cx="20.6" cy="8.8" rx="3.9" ry="2.2" fill="#fff" opacity=".75" transform="rotate(-28 20.6 8.8)" />
            <path d="M24 37.500C13.6 35.6 7 26.5 8.3 9.600c.2-2.3 2.9-2.5 3.3-.3C13.3 19.2 17.8 25 24 25s10.7-5.8 12.4-15.700c.4-2.2 3.1-2 3.3.3C41 26.5 34.4 35.6 24 37.500z" fill={metal} />
            <path d="M24 37.500C13.6 35.6 7 26.5 8.3 9.600c.2-2.3 2.9-2.5 3.3-.3C13.3 19.2 17.8 25 24 25s10.7-5.8 12.4-15.700c.4-2.2 3.1-2 3.3.3C41 26.5 34.4 35.6 24 37.500z" fill={`url(#${id}s)`} opacity=".55" />
          </>
        ) : (
          <>
            <path d="M13 9.200H8.200a2.7 2.7 0 0 0-2.7 3c.6 6 4.2 9.9 10.6 10.700M35 9.200h4.800a2.7 2.7 0 0 1 2.7 3c-.6 6-4.2 9.9-10.6 10.7" fill="none" stroke={b} strokeWidth="3" />
            <path d="M13 8.200H8.200a3.7 3.7 0 0 0-3.7 4M35 8.200h4.800a3.7 3.7 0 0 1 3.7 4" fill="none" stroke={a} strokeWidth="1" opacity=".8" />
            <path d="M12 6.500h24v9.200C36 24 31 30 24 30s-12-6-12-14.300z" fill={metal} />
            <path d="M12 6.500h24v9.200C36 24 31 30 24 30s-12-6-12-14.300z" fill={`url(#${id}s)`} />
            <ellipse cx="24" cy="6.7" rx="12" ry="2.3" fill={c} /><path d="M12 6.700a12 2.3 0 0 1 24 0" fill="none" stroke={a} strokeWidth="1" />
            <g fill={c} opacity=".62"><path d="M19.3 13.300c-.9 6 1.5 8.3 4.7 8.300s5.6-2.3 4.7-8.300c-.9 2.9-2.5 4-4.7 4s-3.8-1.1-4.7-4z" /><circle cx="24" cy="24.3" r="1.7" /></g>
            <path d="M21.7 29.500h4.600l1.1 6.500h-6.800z" fill={metal} />
          </>
        )}
      <path d="M18.6 35.500h10.800a1.5 1.5 0 0 1 1.5 1.200l.7 3.300H16.400l.7-3.300a1.5 1.5 0 0 1 1.5-1.200z" fill={metal} />
      <path d="M14.6 39.500h18.800a1.7 1.7 0 0 1 1.7 1.400l.5 2.700a1.2 1.2 0 0 1-1.2 1.400H13.600a1.2 1.2 0 0 1-1.2-1.400l.5-2.700a1.7 1.7 0 0 1 1.7-1.400z" fill={metal} /><path d="M14.2 40.200h19.6" stroke={a} strokeWidth=".9" opacity=".8" />
    </svg>
  )
}
