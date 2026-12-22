import { rad } from '../glass'
import type { ReactNode } from 'react'
import { useTheme } from '../theme'
import { IconPlay } from './Icons'

const SIZES = {
  sm: { height: 34, padding: '0 14px', fontSize: 13, gap: 6, icon: 12 },
  md: { height: 40, padding: '0 20px', fontSize: 14, gap: 8, icon: 14 },
  lg: { height: 46, padding: '0 26px', fontSize: 16, gap: 8, icon: 16 }
} as const

/**
 * O botão Jogar de toda a app: cápsula com a cor de destaque. O triângulo só aparece quando joga mesmo;
 * em Instalar, Ver na loja e Escolher executável fica só o texto. quiet: ação menos importante do cartão.
 */
export function PlayButton({ label = 'Jogar', size = 'md', quiet = false, wide = false, plays = label === 'Jogar', onClick }: {
  label?: ReactNode; size?: keyof typeof SIZES; quiet?: boolean; wide?: boolean
  /** mostra o triângulo (por omissão, quando diz "Jogar") */
  plays?: boolean
  onClick: () => void
}): JSX.Element {
  const t = useTheme()
  const { icon, ...s } = SIZES[size]
  return (
    <button
      type="button" className="ag-btn" onClick={onClick}
      style={{
        display: wide ? 'flex' : 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, ...s, border: 0, borderRadius: rad(999), whiteSpace: 'nowrap',
        background: quiet ? t.fill : t.accentBtn, color: quiet ? t.text : t.onAccent, font: 'inherit', fontSize: s.fontSize, fontWeight: 700, cursor: 'pointer'
      }}
    >
      {plays && <IconPlay size={icon} />}{label}
    </button>
  )
}
