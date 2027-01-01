import { memo } from 'react'
import { rad } from '../glass'
import type { AchievementView } from '../../../shared/api'
import { fmtDay, fmtNum } from '../format'
import { rarityIconColors, useTheme } from '../theme'
import { IconCheck, IconClock, IconLock, IconTrophy } from './Icons'
import { FollowStar, canFollow } from './FollowStar'
import { OriginBadge } from './OriginBadge'
import { useSkin } from '../appStyle'
import { Peixe } from '../urso/Peixe'
import { ProgressBar } from './ProgressBar'
import { RarityPill } from './RarityPill'

/** Linha da página do jogo (círculo de estado, nome, estado ou progresso, raridade, XP). */
export const AchievementRow = memo(function AchievementRow({ a, last, showGame = false }: { a: AchievementView; last?: boolean; showGame?: boolean }): JSX.Element {
  const t = useTheme()
  const skin = useSkin()
  const done = a.unlockedAt !== null
  const inProgress = !done && a.progress !== null && a.progress.total > 0 && a.progress.current > 0
  const circle = done ? { bg: t.greenSoft, fg: t.green } : { bg: t.fill, fg: t.sub }
  const unverifiable = a.pending && a.saveState === 'unverifiable'
  const sub = done
    ? `${showGame ? `${a.gameName} · ` : ''}Desbloqueada ${fmtDay(a.unlockedAt as number)}${a.saveState === 'confirmed' ? ' · confirmada pelo save' : ''}`
    : unverifiable
      ? `${showGame ? `${a.gameName} · ` : ''}O save do jogo não regista esta conquista`
      : a.pending
        ? `${showGame ? `${a.gameName} · ` : ''}Lista da ${a.platform === 'xbox' ? 'Xbox' : 'Steam'}: dá XP quando for confirmada`
        : `${showGame ? `${a.gameName} · ` : ''}Por desbloquear`
  return (
    <div className="ag-row" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: last ? undefined : `1px solid ${t.sep}` }}>
      {skin === 'urso' ? <Peixe tier={a.rarityTier} falta={!done} /> : a.iconUrl ? (
        <span style={{ position: 'relative', width: 44, height: 44, flexShrink: 0 }}>
          <img
            className={done ? 'ag-pop' : undefined} src={a.iconUrl} alt="" width={44} height={44}
            style={{ borderRadius: rad(12), display: 'block', opacity: done ? 1 : 0.45, filter: done ? undefined : 'grayscale(1)' }}
          />
          {!done && (
            <span aria-hidden="true" style={{ position: 'absolute', right: -4, bottom: -4, width: 22, height: 22, borderRadius: '50%', background: 'rgba(20,20,28,0.75)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <IconLock size={13} />
            </span>
          )}
        </span>
      ) : (
        <div aria-hidden="true" className={done ? 'ag-pop' : undefined} style={{ width: 44, height: 44, flexShrink: 0, borderRadius: rad(12), background: circle.bg, color: circle.fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {done ? <IconCheck /> : inProgress ? <IconClock /> : a.origin === 'app' ? <IconTrophy /> : <IconLock />}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: inProgress ? 6 : 2 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</span>
        {inProgress && a.progress ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ProgressBar value={a.progress.current} max={a.progress.total} height={5} />
            <span style={{ fontSize: 12, color: t.sub }}>{fmtNum(a.progress.current)} / {fmtNum(a.progress.total)}</span>
          </div>
        ) : (
          <span style={{ fontSize: 12, color: t.sub }}>{sub}</span>
        )}
      </div>
      {unverifiable && (
        <span title="O save do jogo não guarda o que esta conquista pede, por isso a app não a consegue confirmar." style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: rad(999), background: t.fill, color: t.sub, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>
          Não verificável
        </span>
      )}
      {a.pending && !unverifiable && (
        <span title="Conquista da lista de outra loja. Passa a contar quando uma fonte confirmar o desbloqueio." style={{ display: 'inline-flex', alignItems: 'center', gap: 4, height: 24, padding: '0 10px', borderRadius: rad(999), background: t.purpleSoft, color: t.purple, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap' }}>
          <IconClock size={12} /> Por confirmar
        </span>
      )}
      {a.hardcore && done && (
        <span title="Desbloqueada no modo hardcore do RetroAchievements (sem estados guardados nem câmara lenta)." style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px', borderRadius: rad(999), background: t.fill, color: t.gold, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap' }}>
          Hardcore
        </span>
      )}
      {a.origin !== 'app' && <RarityPill pct={a.rarityPct} tier={a.rarityTier} />}
      {showGame && <OriginBadge origin={a.origin} platform={a.platform} />}
      {canFollow(a) && <FollowStar a={a} />}
      <span style={{ width: 56, textAlign: 'right', fontSize: 13, fontWeight: 600, color: done ? t.accentText : t.sub }}>+{fmtNum(a.xp)} XP</span>
    </div>
  )
})

/** Linha compacta do Início (ícone de troféu com a cor da raridade). */
export function RecentRow({ a, last }: { a: AchievementView; last?: boolean }): JSX.Element {
  const t = useTheme()
  const skin = useSkin()
  const c = rarityIconColors(a.rarityTier, t)
  return (
    <div className="ag-row" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: last ? undefined : `1px solid ${t.sep}` }}>
      {skin === 'urso' ? <Peixe tier={a.rarityTier} size={0.9} /> : a.iconUrl ? (
        <img className="ag-pop" src={a.iconUrl} alt="" width={40} height={40} style={{ borderRadius: rad(12), flexShrink: 0 }} />
      ) : (
        <div aria-hidden="true" className="ag-pop" style={{ width: 40, height: 40, flexShrink: 0, borderRadius: rad(12), background: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <IconTrophy size={20} />
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</span>
        <span style={{ fontSize: 12, color: t.sub }}>{a.gameName}{a.unlockedAt !== null ? ` · ${fmtDay(a.unlockedAt)}` : ''}</span>
      </div>
      {a.origin !== 'app' && <RarityPill pct={a.rarityPct} tier={a.rarityTier} />}
      <OriginBadge origin={a.origin} platform={a.platform} />
      <span style={{ width: 64, textAlign: 'right', fontSize: 13, fontWeight: 600, color: t.accentText }}>+{fmtNum(a.xp)} XP</span>
    </div>
  )
}
