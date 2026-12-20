import { useEffect, useState } from 'react'
import { BadgeTile } from '../components/BadgeTile'
import { IconMedal } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { Screen, SectionTitle, StatTile } from '../components/ui'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { tierColors, useTheme } from '../theme'

const MAX_FEATURED = 3

export function Profile(): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [])
  const [featured, setFeatured] = useState<string[]>([])
  const [title, setTitleState] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!data) return
    setFeatured(data.featuredBadges.map((b) => b.id))
    setTitleState(data.title ?? '')
  }, [data])
  if (!data) return <Screen>{null}</Screen>

  const earned = data.badges.filter((b) => b.tier >= 1)
  const toggle = (id: string): void => {
    const prev = featured
    const next = prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < MAX_FEATURED ? [...prev, id] : prev
    if (next === prev) return
    setFeatured(next)
    setMessage(null)
    api().setFeaturedBadges(next).catch(() => {
      setFeatured(prev)
      setMessage('Não foi possível guardar os distintivos em destaque.')
    })
  }
  const changeTitle = (value: string): void => {
    const prev = title
    setTitleState(value)
    setMessage(null)
    api().setTitle(value === '' ? null : value).catch(() => {
      setTitleState(prev)
      setMessage('Não foi possível guardar o título.')
    })
  }
  const name = data.name ?? 'Jogador'

  return (
    <Screen gap={28}>
      <section style={{ borderRadius: 20, background: t.surface, border: `1px solid ${t.sep}`, padding: 28, display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap' }}>
        {data.avatarUrl ? (
          <img src={data.avatarUrl} alt="" width={96} height={96} style={{ borderRadius: '50%', flexShrink: 0, objectFit: 'cover' }} />
        ) : (
          <div aria-hidden="true" style={{ width: 96, height: 96, flexShrink: 0, borderRadius: '50%', background: t.accentBtn, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 38, fontWeight: 600 }}>
            {name.charAt(0).toUpperCase()}
          </div>
        )}
        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: '-0.02em' }}>{name}</h1>
          <span style={{ fontSize: 15, fontWeight: 500, color: t.sub }}>{data.title ? `${data.title} · ` : ''}Nível {data.level}</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 420 }}>
            <ProgressBar value={data.xpIntoLevel} max={data.xpForNext} height={8} />
            <span style={{ fontSize: 13, color: t.sub }}>{fmtNum(data.xpIntoLevel)} / {fmtNum(data.xpForNext)} XP</span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          {data.featuredBadges.map((b) => {
            const c = tierColors(b.tier, t)
            return (
              <div key={b.id} style={{ width: 84, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <div aria-hidden="true" style={{ width: 56, height: 56, borderRadius: '50%', background: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconMedal size={26} /></div>
                <span style={{ fontSize: 12, fontWeight: 600, textAlign: 'center' }}>{b.name}</span>
              </div>
            )
          })}
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        <StatTile label="Jogos" value={fmtNum(data.stats.games)} />
        <StatTile label="Horas jogadas" value={fmtNum(Math.round(data.stats.hoursPlayed))} />
        <StatTile label="Conquistas" value={fmtNum(data.stats.achievements)} />
        <StatTile label="Lendárias" value={fmtNum(data.stats.legendary)} color={t.goldText} />
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Título</SectionTitle>
        {message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{message}</p>}
        <select
          aria-label="Título" value={title}
          onChange={(e) => changeTitle(e.target.value)}
          style={{ alignSelf: 'flex-start', minWidth: 240, height: 36, borderRadius: 10, border: `1px solid ${t.sep}`, background: t.surface, color: t.text, font: 'inherit', fontSize: 14, padding: '0 10px' }}
        >
          <option value="">Sem título</option>
          {data.availableTitles.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <SectionTitle>Distintivos em destaque</SectionTitle>
        <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Escolhe até {MAX_FEATURED} distintivos para mostrar no perfil ({featured.length}/{MAX_FEATURED}).</p>
        {earned.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: t.sub }}>Ainda não tens distintivos para destacar.</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
            {earned.map((b) => {
              const on = featured.includes(b.id)
              const disabled = !on && featured.length >= MAX_FEATURED
              return (
                <button
                  key={b.id} type="button" role="checkbox" aria-checked={on} disabled={disabled} onClick={() => toggle(b.id)}
                  aria-label={b.name}
                  style={{ padding: 0, border: `2px solid ${on ? t.accentBtn : 'transparent'}`, borderRadius: 16, background: 'none', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}
                >
                  <BadgeTile b={b} />
                </button>
              )
            })}
          </div>
        )}
      </section>
    </Screen>
  )
}
