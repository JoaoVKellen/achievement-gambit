import type { ReactNode } from 'react'

function Svg({ size = 18, sw = 1.8, fill = 'none', children }: { size?: number; sw?: number; fill?: string; children: ReactNode }): JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : 'none'}
      strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
  )
}
type P = { size?: number; sw?: number }

export const IconTrophy = (p: P): JSX.Element => (
  <Svg {...p}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></Svg>
)
export const IconHome = (p: P): JSX.Element => <Svg {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Svg>
export const IconGrid = (p: P): JSX.Element => (
  <Svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></Svg>
)
export const IconMedal = (p: P): JSX.Element => <Svg {...p}><circle cx="12" cy="14" r="6" /><path d="M8.5 9 6 3h4l2 4 2-4h4l-2.5 6" /></Svg>
export const IconList = (p: P): JSX.Element => (
  <Svg {...p}><circle cx="5" cy="6" r="1.5" /><circle cx="5" cy="12" r="1.5" /><circle cx="5" cy="18" r="1.5" /><path d="M10 6h10M10 12h8M10 18h10" /></Svg>
)
export const IconGear = (p: P): JSX.Element => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></Svg>
)
export const IconSearch = (p: P): JSX.Element => <Svg {...p} sw={2}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Svg>
export const IconPlay = ({ size = 14 }: P): JSX.Element => <Svg size={size} fill="currentColor"><path d="M7 4.5v15l12-7.5z" /></Svg>
export const IconCheck = ({ size = 18 }: P): JSX.Element => <Svg size={size} sw={2.5}><path d="m5 12 5 5 9-10" /></Svg>
export const IconLock = ({ size = 16 }: P): JSX.Element => <Svg size={size} sw={2}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></Svg>
export const IconBack = ({ size = 16 }: P): JSX.Element => <Svg size={size} sw={2}><path d="m15 18-6-6 6-6" /></Svg>
export const IconClock = ({ size = 18 }: P): JSX.Element => <Svg size={size} sw={2}><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></Svg>
export const IconFriends = (p: P): JSX.Element => (
  <Svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.8" /><path d="M16 14.2a5.5 5.5 0 0 1 5.5 5.8" /></Svg>
)
export const IconUser = (p: P): JSX.Element => <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>
export const IconLink = ({ size = 16 }: P): JSX.Element => <Svg size={size} sw={2}><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></Svg>
export const IconMoon = ({ size = 16 }: P): JSX.Element => <Svg size={size} sw={1.9}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" /></Svg>
export const IconSun = ({ size = 16 }: P): JSX.Element => (
  <Svg size={size} sw={1.9}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Svg>
)
export const IconImage = ({ size = 16 }: P): JSX.Element => <Svg size={size}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 16 5-5 4 4 3-3 6 6" /></Svg>
export const IconChat = ({ size = 16 }: P): JSX.Element => <Svg size={size}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></Svg>
export const IconTag = (p: P): JSX.Element => (
  <Svg {...p}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></Svg>
)
export const IconBell = ({ size = 16, off = false }: P & { off?: boolean }): JSX.Element => (
  <Svg size={size}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
    {off && <path d="M3 3l18 18" />}
  </Svg>
)
export const IconHeart = ({ size = 16, filled = false }: P & { filled?: boolean }): JSX.Element => (
  <Svg size={size} fill={filled ? 'currentColor' : 'none'}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
  </Svg>
)
export const IconSwap = ({ size = 14 }: P): JSX.Element => (
  <Svg size={size} sw={2}><path d="M4 9a8 8 0 0 1 14-3l2 2M20 15a8 8 0 0 1-14 3l-2-2" /><path d="M20 4v4h-4M4 20v-4h4" /></Svg>
)
export const IconFlag = (p: P): JSX.Element => <Svg {...p}><path d="M5 21V4M5 4h12l-2 4 2 4H5" /></Svg>
