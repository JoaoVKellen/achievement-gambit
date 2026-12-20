import { useState } from 'react'
import type { Origin, RarityTier } from '../../../shared/api'
import { AchievementRow } from '../components/AchievementRow'
import { Empty, PageTitle, Panel, Screen, Segmented } from '../components/ui'
import { useData } from '../data'
import { RARITY, useTheme } from '../theme'

type OriginOpt = Origin | 'todas'
type TierOpt = RarityTier | 'todas'
const TIERS: RarityTier[] = ['lendaria', 'epica', 'rara', 'incomum', 'comum']

export function Achievements(): JSX.Element {
  const t = useTheme()
  const [origin, setOrigin] = useState<OriginOpt>('todas')
  const [tier, setTier] = useState<TierOpt>('todas')
  const [unlockedOnly, setUnlockedOnly] = useState(true)
  const { data } = useData(
    (a) => a.getAllAchievements({
      origin: origin === 'todas' ? undefined : origin,
      rarityTier: tier === 'todas' ? undefined : tier,
      unlockedOnly: unlockedOnly || undefined
    }),
    [origin, tier, unlockedOnly]
  )
  return (
    <Screen>
      <PageTitle>Conquistas</PageTitle>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <Segmented
          label="Filtrar por origem" value={origin} onChange={setOrigin}
          options={[{ value: 'todas', label: 'Todas' }, { value: 'platform', label: 'Plataforma' }, { value: 'save', label: 'Save' }, { value: 'app', label: 'App' }]}
        />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: t.text }}>
          Raridade
          <select value={tier} onChange={(e) => setTier(e.target.value as TierOpt)}
            style={{ height: 32, borderRadius: 8, border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 13, padding: '0 8px' }}>
            <option value="todas">Todas</option>
            {TIERS.map((k) => <option key={k} value={k}>{RARITY[k].label}</option>)}
          </select>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: t.text }}>
          <input type="checkbox" checked={unlockedOnly} onChange={(e) => setUnlockedOnly(e.target.checked)} />
          Só desbloqueadas
        </label>
      </div>
      <Panel>
        {!data ? null : data.length === 0 ? <Empty>Nenhuma conquista encontrada.</Empty>
          : data.map((a, i) => <AchievementRow key={a.id} a={a} showGame last={i === data.length - 1} />)}
      </Panel>
    </Screen>
  )
}
