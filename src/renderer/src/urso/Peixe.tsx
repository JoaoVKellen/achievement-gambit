import type { RarityTier } from '../../../shared/api'
import { IconTrophy } from '../components/Icons'
import { useArte } from './arte'

export const ORDEM = ['lendaria', 'epica', 'rara', 'incomum', 'comum'] as const
/** Uma conquista é um peixe: a cor e o tamanho dizem a raridade, e as que faltam são sombras. */
export function Peixe({ tier, falta = false, size = 1 }: { tier: RarityTier; falta?: boolean; size?: number }): JSX.Element {
  const arte = useArte()
  const h = { lendaria: 56, epica: 50, rara: 45, incomum: 40, comum: 36, 'sem-dados': 36 }[tier] * size
  return (
    <span className="ur-peixe" data-r={tier} data-falta={falta ? '' : undefined} aria-hidden="true" style={{ width: 58 * size, height: 52 * size }}>
      {arte ? <img src={arte.peixe} alt="" style={{ height: h }} /> : <IconTrophy />}
    </span>
  )
}
