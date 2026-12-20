import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { AccountId, MediaKind, ProfileView, SettingsView } from '../../../shared/api'
import { BadgeTile } from '../components/BadgeTile'
import { IconChat, IconImage, IconLock } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { Screen, StatTile } from '../components/ui'
import {
  BANNER_PRESETS, EMBLEMS, LEVEL_MILESTONES, MAX_CUSTOM_TITLE, MAX_MEDIA_BYTES, MAX_TAGS, TAGS, TITLE_EFFECTS, recentMedals
} from '../../../shared/profileLook'
import { glass, pane } from '../glass'
import { Avatar, Tag, TitleText, bannerSrc, emblemSrc, medalSrc } from '../look'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { useTheme, type Theme } from '../theme'

const MAX_FEATURED = 3

/** Gradientes dos banners pré-definidos (o "montanhas" é uma imagem). */
const BANNER_GRADIENTS: Record<string, string> = {
  ardosia: 'linear-gradient(135deg, #2B3242 0%, #1E222B 100%)',
  aurora: 'linear-gradient(120deg, #24304A 0%, #2E2747 50%, #1F3A3A 100%)',
  brasa: 'linear-gradient(120deg, #3A241E 0%, #2B2026 55%, #1E1D24 100%)'
}

/** Plataformas ligadas à conta, por ordem. Siglas até haver os ícones oficiais. */
const PLATFORM_CHIPS: { id: 'steam' | AccountId; name: string; short: string; color: string }[] = [
  { id: 'steam', name: 'Steam', short: 'ST', color: '#66C0F4' },
  { id: 'epic', name: 'Epic Games', short: 'EP', color: '#C9CED8' },
  { id: 'gog', name: 'GOG', short: 'GOG', color: '#B57BE6' },
  { id: 'xbox', name: 'Xbox', short: 'XB', color: '#5DC21E' },
  { id: 'ubisoft', name: 'Ubisoft Connect', short: 'UB', color: '#6FA8FF' },
  { id: 'ea', name: 'EA app', short: 'EA', color: '#FF6B6B' }
]

function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => {
      const s = String(r.result ?? '')
      resolve(s.slice(s.indexOf(',') + 1))
    }
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

function selected(t: Theme, on: boolean): CSSProperties {
  return { border: `1px solid ${on ? t.ring : t.sep}`, background: on ? t.accentSoft : 'transparent' }
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>{title}</h3>
        {hint && <span style={{ fontSize: 12, color: t.sub }}>{hint}</span>}
      </div>
      {children}
    </div>
  )
}

function FileButton({ label, onFile }: { label: string; onFile: (f: File) => void }): JSX.Element {
  const t = useTheme()
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8, height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${t.sep}`, fontSize: 13, fontWeight: 600, cursor: 'pointer', color: t.text }}>
      <IconImage size={15} />{label}
      <input
        type="file" accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
      />
    </label>
  )
}

export function Profile(): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [])
  const settings = useData((a) => a.getSettings(), [])
  const [featured, setFeatured] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [emblem, setEmblem] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  useEffect(() => {
    if (!data) return
    setFeatured(data.featuredBadges.map((b) => b.id))
    setEmblem(data.emblem)
    setTags(data.tags)
    if (data.titleCustom && data.title) setCustom(data.title)
  }, [data])
  if (!data) return <Screen>{null}</Screen>

  const fail = (what: string) => (e: unknown): void => {
    const detail = e instanceof Error && e.message ? ` ${e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}` : ''
    setMessage(`Não foi possível guardar ${what}.${detail}`)
  }
  const run = (p: Promise<void>, what: string): void => { setMessage(null); p.catch(fail(what)) }

  const earned = data.badges.filter((b) => b.tier >= 1)
  const toggleFeatured = (id: string): void => {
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
  const upload = (kind: MediaKind, f: File): void => {
    if (f.size > MAX_MEDIA_BYTES) { setMessage('O ficheiro tem mais de 8 MB.'); return }
    setMessage(null)
    readAsBase64(f).then((base64) => api().setProfileMedia(kind, { base64 })).catch(fail(kind === 'banner' ? 'o banner' : 'o avatar'))
  }

  const name = data.name ?? 'Jogador'
  const medals = recentMedals(data.level)
  const badgeTitles = data.availableTitles.filter((x) => !LEVEL_MILESTONES.some((m) => m.title === x))
  const shownTitle = data.title ?? ''

  return (
    <Screen gap={20} top={28}>
      {message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{message}</p>}
      <section aria-label="Cabeçalho do perfil" style={{ borderRadius: 20, overflow: 'hidden', ...pane(t) }}>
        <Banner data={data} />
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, padding: '0 24px 22px', marginTop: -52, position: 'relative', flexWrap: 'wrap' }}>
          <Avatar url={data.customAvatarUrl ?? data.avatarUrl} name={name} emblem={emblem} size={108} />
          <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>{name}</h1>
              {tags.map((k) => <Tag key={k} k={k} />)}
            </div>
            {shownTitle && <TitleText text={shownTitle} effect={data.titleEffect} />}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 440 }}>
              <span style={{ fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>Nível {data.level}</span>
              <ProgressBar value={data.xpIntoLevel} max={data.xpForNext} height={6} />
              <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap' }}>{fmtNum(data.xpIntoLevel)} / {fmtNum(data.xpForNext)} XP</span>
            </div>
            <Platforms settings={settings.data} />
          </div>
          {medals.length > 0 && (
            <div role="group" aria-label="Medalhas de nível" style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '10px 12px 8px', borderRadius: 14, border: `1px solid ${t.sep}`, background: t.dark ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.35)' }}>
              {medals.map((m) => (
                <div key={m.level} title={`${m.title} · nível ${m.level}`} style={{ width: 56, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <img className="ag-pop" src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} width={48} height={48} style={{ display: 'block', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.35))' }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: t.sub }}>Nv. {m.level}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: t.flow ? 0 : 20, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: t.flow ? 0 : 20, minWidth: 0, gridColumn: 'span 2' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: t.flow ? 0 : 12 }}>
            <StatTile label="Jogos" value={fmtNum(data.stats.games)} />
            <StatTile label="Horas jogadas" value={fmtNum(Math.round(data.stats.hoursPlayed))} />
            <StatTile label="Conquistas" value={fmtNum(data.stats.achievements)} />
            <StatTile label="Lendárias" value={fmtNum(data.stats.legendary)} color={t.goldText} />
          </div>

          <section id="personalizar" aria-labelledby="pers-h" style={{ borderRadius: 20, padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 22, ...pane(t) }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <h2 id="pers-h" style={{ margin: 0, fontSize: 18, fontWeight: 700, letterSpacing: '-0.01em' }}>Personalizar perfil</h2>
              <span style={{ fontSize: 13, color: t.sub }}>O que estiver bloqueado abre com o nível.</span>
            </div>

            <Block title="Título" hint="Um título novo a cada 10 níveis, ou escreve o teu.">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
                <button type="button" aria-pressed={shownTitle === ''} onClick={() => run(api().setTitle(null), 'o título')}
                  style={{ display: 'flex', alignItems: 'center', height: 44, padding: '0 12px', borderRadius: 10, ...selected(t, shownTitle === ''), color: t.text, font: 'inherit', fontSize: 13, textAlign: 'left', cursor: 'pointer' }}>
                  Sem título
                </button>
                {LEVEL_MILESTONES.map((m) => {
                  const locked = m.level > data.level
                  const on = !data.titleCustom && shownTitle === m.title
                  return (
                    <button
                      key={m.level} type="button" disabled={locked} aria-pressed={on}
                      aria-label={locked ? `${m.title}: abre no nível ${m.level}` : `Usar o título ${m.title}`}
                      onClick={() => run(api().setTitle(m.title), 'o título')}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, height: 44, padding: '0 12px', borderRadius: 10, ...selected(t, on), color: locked ? t.sub : t.text, font: 'inherit', fontSize: 13, fontWeight: 500, textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.55 : 1 }}
                    >
                      {m.medal
                        ? <img src={medalSrc(m.medal)} alt="" width={28} height={28} style={{ display: 'block', filter: locked ? 'grayscale(1)' : undefined, opacity: locked ? 0.6 : 1 }} />
                        : <span aria-hidden="true" style={{ width: 28, height: 28, borderRadius: '50%', border: `1px dashed ${t.sep}`, boxSizing: 'border-box' }} />}
                      <span style={{ flex: 1 }}>{m.title}</span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.sub }}>{locked && <IconLock size={11} />}Nível {m.level}</span>
                    </button>
                  )
                })}
                {badgeTitles.map((x) => {
                  const on = !data.titleCustom && shownTitle === x
                  return (
                    <button key={x} type="button" aria-label={`Usar o título ${x}`} aria-pressed={on} onClick={() => run(api().setTitle(x), 'o título')}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44, padding: '0 12px', borderRadius: 10, ...selected(t, on), color: t.text, font: 'inherit', fontSize: 13, textAlign: 'left', cursor: 'pointer' }}>
                      <span>{x}</span><span style={{ fontSize: 11, color: t.sub }}>Distintivo</span>
                    </button>
                  )
                })}
              </div>
              <form
                onSubmit={(e) => { e.preventDefault(); if (custom.trim()) run(api().setTitle(custom.trim(), true), 'o título') }}
                style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <label htmlFor="titulo-livre" style={{ fontSize: 13, fontWeight: 600 }}>O meu título</label>
                <input
                  id="titulo-livre" type="text" maxLength={MAX_CUSTOM_TITLE} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Ex.: Rei dos Souls"
                  style={{ flex: '1 1 200px', height: 40, boxSizing: 'border-box', padding: '0 12px', borderRadius: 10, border: `1px solid ${data.titleCustom ? t.ring : t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 14 }}
                />
                <button type="submit" className="ag-btn" disabled={!custom.trim()}
                  style={{ height: 40, padding: '0 16px', borderRadius: 10, border: 0, background: t.accentBtn, color: '#FFFFFF', font: 'inherit', fontSize: 13, fontWeight: 700, cursor: custom.trim() ? 'pointer' : 'not-allowed', opacity: custom.trim() ? 1 : 0.6 }}>
                  Usar este
                </button>
              </form>
            </Block>

            <Block title="Efeito do título">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 8 }}>
                {TITLE_EFFECTS.map((e) => {
                  const locked = e.level > data.level
                  const on = data.titleEffect === e.key
                  return (
                    <button
                      key={e.key} type="button" disabled={locked} aria-pressed={on}
                      aria-label={locked ? `Efeito ${e.name}: abre no nível ${e.level}` : `Usar o efeito ${e.name}`}
                      onClick={() => run(api().setTitleEffect(e.key), 'o efeito')}
                      style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6, padding: '12px 14px', borderRadius: 12, ...selected(t, on), color: t.text, font: 'inherit', textAlign: 'left', cursor: locked ? 'not-allowed' : 'pointer', opacity: locked ? 0.6 : 1 }}
                    >
                      <TitleText text={e.name} effect={e.key} size={16} />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, color: t.sub }}>
                        {locked && <IconLock size={11} />}{e.level > 1 ? `Nível ${e.level}` : 'Sempre disponível'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </Block>

            <Block title="Banner" hint="PNG, JPG, WebP ou GIF animado, até 8 MB.">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
                {BANNER_PRESETS.map((b) => {
                  const on = data.banner.kind === 'preset' && data.banner.key === b.key
                  const src = bannerSrc(b.key)
                  return (
                    <button key={b.key} type="button" aria-pressed={on} onClick={() => run(api().setBannerPreset(b.key), 'o banner')}
                      style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 6, borderRadius: 12, ...selected(t, on), color: t.text, font: 'inherit', cursor: 'pointer' }}>
                      <span aria-hidden="true" style={{ display: 'block', width: '100%', height: 52, borderRadius: 8, background: src ? `center / cover no-repeat url(${src})` : BANNER_GRADIENTS[b.key] }} />
                      <span style={{ fontSize: 12, padding: '0 2px 2px' }}>{b.name}</span>
                    </button>
                  )
                })}
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <FileButton label="Carregar imagem ou GIF" onFile={(f) => upload('banner', f)} />
                {data.banner.kind === 'file' && (
                  <button type="button" onClick={() => run(api().setProfileMedia('banner', null), 'o banner')}
                    style={{ height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${t.sep}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
                    Remover o meu banner
                  </button>
                )}
              </div>
            </Block>

            <Block title="Avatar" hint="O emblema fica sempre no canto.">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" aria-pressed={!data.customAvatarUrl} onClick={() => run(api().setProfileMedia('avatar', null), 'o avatar')}
                  style={{ height: 36, padding: '0 14px', borderRadius: 10, ...selected(t, !data.customAvatarUrl), color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer' }}>
                  Foto da Steam
                </button>
                <FileButton label="Carregar imagem ou GIF" onFile={(f) => upload('avatar', f)} />
              </div>
            </Block>

            <Block title="Emblema">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: 12 }}>
                {EMBLEMS.map((e) => {
                  const locked = e.level > data.level
                  const on = emblem === e.key
                  return (
                    <div key={e.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button" className={locked ? undefined : 'ag-pop'} disabled={locked} aria-pressed={on}
                        aria-label={locked ? `${e.name}: abre no nível ${e.level}` : `Usar ${e.name} como emblema`}
                        onClick={() => saveLook(on ? null : e.key, tags)}
                        style={{ position: 'relative', width: 56, height: 56, padding: 0, border: 0, borderRadius: 16, background: 'none', cursor: locked ? 'not-allowed' : 'pointer', boxShadow: on ? `0 0 0 3px ${t.ring}` : 'none' }}
                      >
                        <img src={emblemSrc(e.key)} alt="" width={56} height={56} style={{ borderRadius: 16, display: 'block', opacity: locked ? 0.4 : 1, filter: locked ? 'grayscale(1)' : undefined }} />
                        {locked && <span aria-hidden="true" style={{ position: 'absolute', right: -4, bottom: -4, width: 22, height: 22, borderRadius: '50%', background: 'rgba(20,20,28,0.75)', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><IconLock size={12} /></span>}
                      </button>
                      <span style={{ fontSize: 11, color: t.sub, textAlign: 'center' }}>{locked ? `Nível ${e.level}` : e.name}</span>
                    </div>
                  )
                })}
              </div>
            </Block>

            <Block title="Etiquetas" hint={`${tags.length} de ${MAX_TAGS} escolhidas`}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {TAGS.map((g) => {
                  const locked = g.level > data.level
                  const on = tags.includes(g.key)
                  const full = !on && tags.length >= MAX_TAGS
                  return (
                    <button
                      key={g.key} type="button" role="checkbox" aria-checked={on} disabled={locked || full}
                      aria-label={locked ? `${g.name}: abre no nível ${g.level}` : g.name}
                      onClick={() => toggleTag(g.key)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: 4, borderRadius: 999, border: 0, background: on ? t.accentSoft : 'transparent', boxShadow: on ? `inset 0 0 0 1px ${t.ring}` : 'none', cursor: locked || full ? 'not-allowed' : 'pointer', opacity: locked ? 0.45 : full ? 0.6 : 1, filter: locked ? 'grayscale(0.8)' : undefined, font: 'inherit', color: t.sub, fontSize: 11 }}
                    >
                      <Tag k={g.key} />{locked && <span style={{ paddingRight: 6 }}>Nv. {g.level}</span>}
                    </button>
                  )
                })}
              </div>
            </Block>
          </section>
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: t.flow ? 0 : 20, minWidth: 0 }}>
          <section aria-labelledby="discord-h" style={{ borderRadius: 20, padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: 10, ...pane(t) }}>
            <h2 id="discord-h" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Amigos no Discord</h2>
            <p style={{ margin: 0, fontSize: 13, color: t.sub, lineHeight: 1.5 }}>
              Quando ligares o Discord vês aqui os amigos online e o que estão a jogar, e conversas com eles sem sair da app.
            </p>
            <button type="button" disabled
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, height: 40, borderRadius: 10, border: `1px solid ${t.sep}`, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'not-allowed' }}>
              <IconChat size={15} />Ligar o Discord (em breve)
            </button>
          </section>

          <section aria-labelledby="dest-h" style={{ borderRadius: 20, padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: 10, ...pane(t) }}>
            <h2 id="dest-h" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>Distintivos em destaque</h2>
            <span style={{ fontSize: 12, color: t.sub }}>Escolhe até {MAX_FEATURED} ({featured.length}/{MAX_FEATURED}).</span>
            {earned.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Ainda não tens distintivos para destacar.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {earned.map((b) => {
                  const on = featured.includes(b.id)
                  const disabled = !on && featured.length >= MAX_FEATURED
                  return (
                    <button
                      key={b.id} type="button" role="checkbox" aria-checked={on} disabled={disabled} onClick={() => toggleFeatured(b.id)} aria-label={b.name}
                      style={{ padding: 0, border: `2px solid ${on ? t.accentBtn : 'transparent'}`, borderRadius: 16, background: 'none', font: 'inherit', color: 'inherit', textAlign: 'left', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.5 : 1 }}
                    >
                      <BadgeTile b={b} />
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </aside>
      </div>
    </Screen>
  )
}

function Banner({ data }: { data: ProfileView }): JSX.Element {
  const t = useTheme()
  const key = data.banner.kind === 'preset' ? data.banner.key : null
  const img = data.banner.kind === 'file' ? data.banner.url : key ? bannerSrc(key) : undefined
  const fade = t.dark ? 'rgba(30,33,42,0.85)' : 'rgba(228,231,237,0.85)'
  return (
    <div data-testid="profile-banner" style={{ position: 'relative', height: 190, background: key && BANNER_GRADIENTS[key] ? BANNER_GRADIENTS[key] : '#2A2D3A' }}>
      {img && <img src={img} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 35%', display: 'block' }} />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(0,0,0,0) 45%, ${fade} 100%)` }} />
    </div>
  )
}

function Platforms({ settings }: { settings: SettingsView | null }): JSX.Element | null {
  const t = useTheme()
  if (!settings) return null
  const linked = (id: 'steam' | AccountId): boolean =>
    id === 'steam' ? settings.hasKey : settings.accounts.some((a) => a.id === id && a.status === 'ligado')
  const count = PLATFORM_CHIPS.filter((p) => linked(p.id)).length
  return (
    <div role="group" aria-label="Plataformas ligadas à conta" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
      {PLATFORM_CHIPS.map((p) => {
        const on = linked(p.id)
        const label = `${p.name}, ${on ? 'ligada' : 'por ligar'}`
        const fg = on ? (t.dark ? p.color : `color-mix(in srgb, ${p.color} 45%, #1E2128)`) : t.sub
        return (
          <span key={p.id} role="img" aria-label={label} title={label}
            style={{ width: 30, height: 30, borderRadius: 8, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: p.short.length > 2 ? 9 : 11, fontWeight: 800, letterSpacing: '-0.02em', color: fg, ...(on ? { ...glass(t), boxShadow: 'none' } : { border: `1px dashed ${t.sep}`, background: 'transparent', opacity: 0.8 }) }}>
            {p.short}
          </span>
        )
      })}
      <span style={{ fontSize: 12, color: t.sub, marginLeft: 4 }}>{count} de {PLATFORM_CHIPS.length} ligadas</span>
    </div>
  )
}
