import { matchesSearch } from '../../../shared/search'
import { useDeferredValue, useMemo, useState } from 'react'
import type { AchievementView, Platform } from '../../../shared/api'
import { AchievementRow } from '../components/AchievementRow'
import { isConsole } from '../../../shared/appStyle'
import { useSkin } from '../appStyle'
import { ConsoleAchievements } from '../consolas/ConsoleAchievements'
import { UrsoBalde } from '../urso/UrsoScreens'
import { Backlog } from '../components/Backlog'
import { useGrowing } from '../components/growing'
import { IconTrophy } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { PlatformLabel, usePlatformNode } from '../components/PlatformLabel'
import { RarityPill } from '../components/RarityPill'
import { Chips, Empty, PageTitle, Panel, Screen, SearchBox, SectionTitle, Segmented, StatTile } from '../components/ui'
import { GENERAL_ONLY, useData } from '../data'
import { fmtDay, fmtNum } from '../format'
import { glass, pane, rad } from '../glass'
import { PLATFORM_SHORT, RARITY, rarityIconColors, useTheme } from '../theme'

type Status = 'todas' | 'desbloqueadas' | 'por-fazer' | 'por-confirmar'
type Store = Platform | 'todas' | 'app'
/** lojas com conquistas próprias (os troféus da PlayStation, as da Rockstar e as do RetroAchievements nos jogos de emulação), por esta ordem */
const STORES: Platform[] = ['steam', 'gog', 'epic', 'xbox', 'ubisoft', 'ea', 'rockstar', 'psn', 'battlenet', 'emulacao']
const RARE = new Set(['rara', 'epica', 'lendaria'])

export type AchievementsTab = 'todas' | 'backlog'

/** Ecrã Conquistas: todas as lojas num só sítio, e o Backlog (jogos por acabar). */
export function Achievements({ initialTab = 'todas', onOpenGame, onTabChange }: {
  initialTab?: AchievementsTab; onOpenGame?: (id: number) => void; onTabChange?: (tab: AchievementsTab) => void
}): JSX.Element {
  const t = useTheme()
  const platformNode = usePlatformNode()
  const skin = useSkin()
  const [tab, setTabState] = useState<AchievementsTab>(initialTab)
  const setTab = (next: AchievementsTab): void => { setTabState(next); onTabChange?.(next) }
  const [status, setStatus] = useState<Status>('todas')
  const [store, setStore] = useState<Store>('todas')
  const [search, setSearch] = useState('')
  const all = useData((a) => a.getAllAchievements({}), [], 'achievements', GENERAL_ONLY)
  const profile = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const list = useMemo(() => all.data ?? [], [all.data])

  // contas sobre a lista inteira (dezenas de milhares de conquistas): só quando a lista muda
  const summary = useMemo(() => {
    const official = list.filter((a) => a.origin !== 'app')
    const unlocked = official.filter((a) => a.unlockedAt !== null)
    const byGame = new Map<number, { n: number; done: number }>()
    for (const a of official) {
      const g = byGame.get(a.gameId) ?? { n: 0, done: 0 }
      g.n++
      if (a.unlockedAt !== null) g.done++
      byGame.set(a.gameId, g)
    }
    return {
      official,
      unlocked,
      pending: official.filter((a) => a.pending).length,
      rare: unlocked.filter((a) => RARE.has(a.rarityTier)).length,
      complete: [...byGame.values()].filter((g) => g.n > 0 && g.done === g.n).length,
      recent: [...unlocked].sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0)).slice(0, 4),
      perStore: STORES.map((p) => {
        const xs = official.filter((a) => a.platform === p)
        return { p, total: xs.length, done: xs.filter((a) => a.unlockedAt !== null).length }
      }).filter((x) => x.total > 0)
    }
  }, [list])
  const { official, unlocked, pending, rare, complete, recent, perStore } = summary

  // a pesquisa filtra a seguir à tecla (a caixa responde logo, a lista acompanha)
  const q = useDeferredValue(search).trim()
  const rows = useMemo(
    () =>
      list
        .filter(
          (a) =>
            (status === 'todas' ||
              (status === 'por-confirmar' ? a.pending : status === 'desbloqueadas' ? a.unlockedAt !== null : a.unlockedAt === null && !a.pending)) &&
            (store === 'todas' || (store === 'app' ? a.origin === 'app' : a.origin !== 'app' && a.platform === store)) &&
            (!q || matchesSearch(q, a.name, a.gameName))
        )
        .sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0)),
    [list, status, store, q]
  )
  const { count, end } = useGrowing(rows.length, 100, `${status} ${store} ${q}`)

  const p = profile.data
  const pct = p && p.xpForNext > 0 ? p.xpIntoLevel / p.xpForNext : 0
  const R = 54
  const C = 2 * Math.PI * R

  return (
    <Screen gap={24}>
      <header style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <PageTitle>Conquistas</PageTitle>
          <p style={{ margin: 0, fontSize: 14, color: t.sub }}>{tab === 'backlog' ? 'Os jogos que começaste e ainda não acabaste.' : 'Todas as lojas num só sítio: as oficiais e as da app.'}</p>
        </div>
        {tab === 'todas' && <SearchBox value={search} onChange={setSearch} placeholder="Procurar conquista ou jogo" />}
      </header>

      <Segmented
        label="Separadores das conquistas" value={tab} onChange={setTab}
        options={[{ value: 'todas', label: 'Todas' }, { value: 'backlog', label: 'Backlog' }]}
      />

      {tab === 'backlog' ? <Backlog onOpenGame={onOpenGame ?? (() => undefined)} /> : (<>

      {skin === 'urso' && <UrsoBalde list={official} />}
      {isConsole(skin) && <ConsoleAchievements kind={skin} list={official} profile={p} onOpenGame={onOpenGame ?? (() => undefined)} />}

      <section className="ag-pane" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 28, padding: '22px 26px', borderRadius: rad(20), ...pane(t) }}>
        <div style={{ position: 'relative', width: 128, height: 128, flexShrink: 0 }}>
          <svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label={`Nível ${p?.level ?? 1}, ${Math.round(pct * 100)}% do caminho para o nível seguinte`}>
            <circle cx="64" cy="64" r={R} fill="none" stroke={t.fill} strokeWidth="12" />
            <circle cx="64" cy="64" r={R} fill="none" stroke={t.ring} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${C * pct} ${C}`} transform="rotate(-90 64 64)" />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2 }}>
            <span style={{ fontSize: 12, color: t.sub }}>Nível</span>
            <span style={{ fontSize: 34, fontWeight: 700, lineHeight: 1 }}>{p?.level ?? 1}</span>
          </div>
        </div>
        <div style={{ flex: '1 1 480px', display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '8px 14px' }}>
            <span style={{ fontSize: 20, fontWeight: 700 }}>{fmtNum(p?.xpIntoLevel ?? 0)} / {fmtNum(p?.xpForNext ?? 100)} XP</span>
            <span style={{ fontSize: 14, color: t.sub }}>Faltam {fmtNum(Math.max(0, (p?.xpForNext ?? 100) - (p?.xpIntoLevel ?? 0)))} XP para o nível {(p?.level ?? 1) + 1}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12 }}>
            <StatTile label="Desbloqueadas" value={`${fmtNum(unlocked.length)} de ${fmtNum(official.length)}`} />
            <StatTile label="Por confirmar" value={fmtNum(pending)} color={t.purple} />
            <StatTile label="Raras ou melhores" value={fmtNum(rare)} color={t.blue} />
            <StatTile label="Jogos a 100%" value={fmtNum(complete)} color={t.goldText} />
            <StatTile label="XP total" value={fmtNum(p?.xpTotal ?? 0)} color={t.accentText} />
          </div>
        </div>
      </section>

      {recent.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SectionTitle>Desbloqueadas recentemente</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
            {recent.map((a) => <RecentCard key={a.id} a={a} />)}
          </div>
        </section>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
        <section style={{ flex: '2 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 12px' }}>
            <SectionTitle>Todas as conquistas</SectionTitle>
            {all.data && <span role="status" style={{ fontSize: 13, color: t.sub }}>{fmtNum(rows.length)} {rows.length === 1 ? 'conquista' : 'conquistas'}</span>}
          </div>
          <Segmented
            label="Filtrar por estado" value={status} onChange={setStatus}
            options={[{ value: 'todas', label: 'Todas' }, { value: 'desbloqueadas', label: 'Desbloqueadas' }, { value: 'por-fazer', label: 'Por fazer' }, { value: 'por-confirmar', label: 'Por confirmar' }]}
          />
          <Chips
            label="Filtrar por loja" value={store} onChange={setStore}
            options={[
              { value: 'todas', label: 'Todas' },
              // só as lojas de onde já vieram conquistas (e a escolhida, para não desaparecer)
              ...STORES.filter((s) => s === store || perStore.some((x) => x.p === s)).map((s) => ({ value: s as Store, label: s === 'emulacao' ? 'RetroAchievements' : PLATFORM_SHORT[s], node: platformNode(s) })),
              { value: 'app', label: 'App' }
            ]}
          />
          <Panel>
            {!all.data ? null : rows.length === 0 ? <Empty>Nenhuma conquista com estes filtros.</Empty>
              : rows.slice(0, count).map((a, i) => <AchievementRow key={a.id} a={a} showGame last={i === rows.length - 1} />)}
          </Panel>
          {end}
        </section>

        <aside style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Progresso por loja</h2>
            {perStore.length === 0 ? <span style={{ fontSize: 13, color: t.sub }}>Ainda sem conquistas das lojas.</span> : perStore.map((x) => (
              <div key={x.p} className="ag-row" style={{ display: 'flex', flexDirection: 'column', gap: 5, padding: '2px 4px', borderRadius: rad(8) }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}><PlatformLabel p={x.p} short /></span>
                  <span style={{ color: t.sub }}>{fmtNum(x.done)} / {fmtNum(x.total)}</span>
                </div>
                <ProgressBar value={x.done} max={x.total} />
              </div>
            ))}
          </Panel>
          <Panel style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Raridade e XP</h2>
            {([['comum', 'mais de 50%', 10], ['incomum', '20–50%', 25], ['rara', '5–20%', 50], ['epica', '1–5%', 100], ['lendaria', 'menos de 1%', 200]] as const).map(([k, range, xp]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                <span style={{ padding: '3px 9px', borderRadius: rad(999), background: RARITY[k].bg(t), color: RARITY[k].fg(t), fontWeight: 600 }}>{RARITY[k].label} · {range}</span>
                <span style={{ fontWeight: 700 }}>+{xp} XP</span>
              </div>
            ))}
          </Panel>
        </aside>
      </div>
      </>)}
    </Screen>
  )
}

function RecentCard({ a }: { a: AchievementView }): JSX.Element {
  const t = useTheme()
  const c = rarityIconColors(a.rarityTier, t)
  return (
    <div style={{ borderRadius: rad(20), padding: 16, display: 'flex', flexDirection: 'column', gap: 10, ...glass(t) }}>
      {a.iconUrl ? (
        <img src={a.iconUrl} alt="" width={64} height={64} style={{ borderRadius: rad(16) }} />
      ) : (
        <div aria-hidden="true" style={{ width: 64, height: 64, borderRadius: rad(16), background: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconTrophy size={30} /></div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 14, fontWeight: 700 }}>{a.name}</span>
        <span style={{ fontSize: 12, color: t.sub }}>{a.gameName}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <RarityPill pct={a.rarityPct} tier={a.rarityTier} />
        <span style={{ fontSize: 12, color: t.sub }}>{a.unlockedAt !== null ? fmtDay(a.unlockedAt) : ''}</span>
      </div>
    </div>
  )
}
