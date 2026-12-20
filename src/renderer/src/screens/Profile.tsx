import { useEffect, useState } from 'react'
import { BadgeTile } from '../components/BadgeTile'
import { IconMedal } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { Screen, SectionTitle, StatTile } from '../components/ui'
import { EMBLEMS, MAX_TAGS, TAGS } from '../../../shared/profileLook'
import { glass } from '../glass'
import { Avatar, Tag, emblemSrc } from '../look'
import { IconLock } from '../components/Icons'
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
  const [emblem, setEmblem] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  useEffect(() => {
    if (!data) return
    setFeatured(data.featuredBadges.map((b) => b.id))
    setTitleState(data.title ?? '')
    setEmblem(data.emblem)
    setTags(data.tags)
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
  const saveLook = (nextEmblem: string | null, nextTags: string[]): void => {
    const prev = { emblem, tags }
    setEmblem(nextEmblem)
    setTags(nextTags)
    setMessage(null)
    api().setProfileLook({ emblem: nextEmblem, tags: nextTags }).catch(() => {
      setEmblem(prev.emblem)
      setTags(prev.tags)
      setMessage('Não foi possível guardar a personalização.')
    })
  }
  const toggleTag = (k: string): void => {
    if (tags.includes(k)) saveLook(emblem, tags.filter((x) => x !== k))
    else if (tags.length < MAX_TAGS) saveLook(emblem, [...tags, k])
  }

  return (
    <Screen gap={28}>
      <section style={{ borderRadius: 28, padding: 28, display: 'flex', gap: 24, alignItems: 'center', flexWrap: 'wrap', ...glass(t) }}>
        <span className="ag-pop"><Avatar url={data.avatarUrl} name={name} emblem={emblem} size={108} /></span>
        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em' }}>{name}</h1>
          {tags.length > 0 && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{tags.map((k) => <Tag key={k} k={k} width={150} />)}</div>}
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

      <section id="personalizar" style={{ display: 'flex', flexDirection: 'column', gap: 16, borderRadius: 28, padding: 24, ...glass(t) }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <SectionTitle>Personalizar perfil</SectionTitle>
          <span style={{ fontSize: 13, color: t.sub }}>A foto vem da tua conta Steam. Escolhe 1 emblema para pôr ao lado dela e até {MAX_TAGS} etiquetas. As bloqueadas abrem com o nível.</span>
        </div>
        <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Emblema</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 12 }}>
          {EMBLEMS.map((e) => {
            const locked = e.level > data.level
            const on = emblem === e.key
            return (
              <div key={e.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <button
                  type="button" className={locked ? undefined : 'ag-pop'} disabled={locked} aria-pressed={on}
                  aria-label={locked ? `${e.name}: abre no nível ${e.level}` : `Usar ${e.name} como emblema`}
                  onClick={() => saveLook(on ? null : e.key, tags)}
                  style={{ position: 'relative', width: 72, height: 72, padding: 0, border: 0, borderRadius: 20, background: 'none', cursor: locked ? 'not-allowed' : 'pointer', boxShadow: on ? `0 0 0 3px ${t.ring}, 0 10px 24px rgba(10,100,224,0.35)` : 'none' }}
                >
                  <img src={emblemSrc(e.key)} alt="" width={72} height={72} style={{ borderRadius: 20, display: 'block', opacity: locked ? 0.4 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
                  {locked && <span aria-hidden="true" style={{ position: 'absolute', right: -4, bottom: -4, width: 24, height: 24, borderRadius: '50%', background: 'rgba(20,20,28,0.75)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconLock size={13} /></span>}
                </button>
                <span style={{ fontSize: 12, color: t.sub, textAlign: 'center' }}>{locked ? `Nível ${e.level}` : e.name}</span>
              </div>
            )
          })}
        </div>
        <h3 style={{ margin: '4px 0 0', fontSize: 15, fontWeight: 700 }}>Etiquetas ({tags.length}/{MAX_TAGS})</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12 }}>
          {TAGS.map((g) => {
            const locked = g.level > data.level
            const on = tags.includes(g.key)
            const full = !on && tags.length >= MAX_TAGS
            return (
              <button
                key={g.key} type="button" role="checkbox" aria-checked={on} disabled={locked || full}
                aria-label={locked ? `${g.name}: abre no nível ${g.level}` : g.name}
                onClick={() => toggleTag(g.key)}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 8, border: 0, borderRadius: 18, background: on ? t.accentSoft : 'transparent', boxShadow: on ? `inset 0 0 0 2px ${t.ring}` : 'none', cursor: locked || full ? 'not-allowed' : 'pointer', opacity: locked ? 0.45 : full ? 0.6 : 1, filter: locked ? 'grayscale(0.8)' : undefined, font: 'inherit', color: 'inherit' }}
              >
                <Tag k={g.key} width={150} />
                <span style={{ fontSize: 12, color: t.sub }}>{locked ? `Nível ${g.level}` : on ? 'Escolhida' : 'Disponível'}</span>
              </button>
            )
          })}
        </div>
      </section>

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
