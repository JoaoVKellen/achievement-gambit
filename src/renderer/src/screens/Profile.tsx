import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { AccountId, MediaKind, ProfilePageView, ProfileStatus, ProfileView, SettingsView } from '../../../shared/api'
import { MAX_BIO } from '../../../shared/api'
import { IconImage, IconLock } from '../components/Icons'
import { ProgressBar } from '../components/ProgressBar'
import { Screen } from '../components/ui'
import { PetSection } from '../components/PetSection'
import type { ScreenName } from '../components/Sidebar'
import {
  ActivityMap, CompletedGames, Featured, NumbersRow, PROFILE_CSS, Pills, Rarest, RecentFeed, Showcase, StoreHours, artOf
} from '../components/ProfileSections'
import { useAmbientArt } from '../ambient'
import {
  BANNER_PRESETS, EMBLEMS, LEVEL_MILESTONES, MAX_CUSTOM_TITLE, MAX_MEDIA_BYTES, MAX_TAGS, TAGS, TITLE_EFFECTS, recentMedals
} from '../../../shared/profileLook'
import { pane } from '../glass'
import { Avatar, Tag, TitleText, bannerSrc, emblemSrc, medalSrc } from '../look'
import { api, useData } from '../data'
import { fmtNum } from '../format'
import { useTheme, type Theme } from '../theme'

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
  { id: 'ea', name: 'EA app', short: 'EA', color: '#FF6B6B' },
  { id: 'psn', name: 'PlayStation', short: 'PS', color: '#4C9BFF' },
  { id: 'nintendo', name: 'Nintendo', short: 'NS', color: '#FF5A5A' }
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

function FileButton({ label, onFile, onImage = false }: { label: string; onFile: (f: File) => void; onImage?: boolean }): JSX.Element {
  const t = useTheme()
  const look: CSSProperties = onImage
    ? { height: 30, padding: '0 12px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.18)', background: 'rgba(8,9,12,0.55)', color: '#FFFFFF', fontSize: 12 }
    : { height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${t.sep}`, color: t.text, fontSize: 13 }
  return (
    <label style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, cursor: 'pointer', ...look }}>
      <IconImage size={15} />{label}
      <input
        type="file" accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }}
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
      />
    </label>
  )
}

export function Profile({ onOpenGame, onNavigate }: { onOpenGame?: (id: number) => void; onNavigate?: (s: ScreenName) => void } = {}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [])
  const page = useData((a) => a.getProfilePage(), [])
  const settings = useData((a) => a.getSettings(), [])
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [emblem, setEmblem] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [custom, setCustom] = useState('')
  useEffect(() => {
    if (!data) return
    setEmblem(data.emblem)
    setTags(data.tags)
    if (data.titleCustom && data.title) setCustom(data.title)
  }, [data])
  // ao abrir a edição, leva a vista até ao painel
  useEffect(() => { if (editing) document.getElementById('personalizar')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }) }, [editing])
  const featured = page.data ? page.data.playing?.game ?? page.data.favorite : null
  useAmbientArt(featured ? artOf(featured) : null)
  if (!data) return <Screen>{null}</Screen>

  const fail = (what: string) => (e: unknown): void => {
    const detail = e instanceof Error && e.message ? ` ${e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}` : ''
    setMessage(`Não foi possível guardar ${what}.${detail}`)
  }
  const run = (p: Promise<void>, what: string): void => { setMessage(null); p.catch(fail(what)) }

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
  const shownTitle = data.title ?? ''
  const gap = t.flow ? 0 : 18

  return (
    <Screen gap={gap} top={24}>
      <style>{PROFILE_CSS}</style>
      {message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{message}</p>}
      <section aria-label="Cabeçalho do perfil" style={{ borderRadius: 22, overflow: 'hidden', ...pane(t) }}>
        <div style={{ position: 'relative' }}>
          <Banner data={data} />
          {medals.length > 0 && (
            <div role="group" aria-label="Medalhas de nível" style={{ position: 'absolute', right: 16, top: 14, display: 'flex', gap: 6, padding: '6px 10px', borderRadius: 999, background: 'rgba(8,9,12,0.45)', border: '1px solid rgba(255,255,255,0.12)', WebkitBackdropFilter: 'blur(12px)', backdropFilter: 'blur(12px)' }}>
              {medals.map((m) => (
                <img key={m.level} className="ag-pop" src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} title={`${m.title} · nível ${m.level}`} width={30} height={30} style={{ display: 'block', filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.35))' }} />
              ))}
            </div>
          )}
          {editing && (
            <div style={{ position: 'absolute', left: 16, top: 14 }}>
              <FileButton label="Mudar banner (imagem ou GIF)" onFile={(f) => upload('banner', f)} onImage />
            </div>
          )}
        </div>
        <div style={{ position: 'relative', padding: '0 22px 16px', display: 'flex', gap: 18, flexWrap: 'wrap' }}>
          <div style={{ marginTop: -44, width: 102, height: 102, flex: '0 0 102px', borderRadius: '50%', padding: 3, boxSizing: 'border-box', background: `linear-gradient(140deg, ${t.accentText}, rgba(255,255,255,0.15))` }}>
            <Avatar url={data.customAvatarUrl ?? data.avatarUrl} name={name} emblem={emblem} size={96} />
          </div>
          <div style={{ flex: '1 1 320px', minWidth: 0, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* nome, título e nível na mesma linha de texto */}
            <div style={{ display: 'flex', alignItems: 'baseline', columnGap: 12, rowGap: 4, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{name}</h1>
              {shownTitle && <TitleText text={shownTitle} effect={data.titleEffect} size={15} align="baseline" />}
              <span style={{ fontSize: 13, color: t.sub }}>Nível {data.level}</span>
            </div>
            {tags.length > 0 && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{tags.map((k) => <Tag key={k} k={k} />)}</div>}
            {page.data && <BioAndStatus page={page.data} editing={editing} />}
          </div>
          <div style={{ paddingTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 12, marginLeft: 'auto' }}>
            <button
              type="button" aria-expanded={editing} aria-controls="personalizar"
              onClick={() => { setEditing((e) => !e); setMessage(null) }}
              style={{ height: 36, padding: '0 16px', borderRadius: 10, border: `1px solid ${t.edge}`, background: editing ? t.accentBtn : t.fill, color: editing ? '#FFFFFF' : t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              {editing ? 'Concluir' : 'Editar perfil'}
            </button>
            <Platforms settings={settings.data} />
          </div>
        </div>
        <div style={{ padding: '0 22px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <ProgressBar value={data.xpIntoLevel} max={data.xpForNext} height={6} />
          <span style={{ fontSize: 12, color: t.sub, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>{fmtNum(data.xpIntoLevel)} / {fmtNum(data.xpForNext)} XP para o nível {data.level + 1}</span>
        </div>
      </section>

      {editing && (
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
      )}

      <PetSection />

      {page.data && (
        <>
          <NumbersRow n={page.data.numbers} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap }}>
            <div style={{ gridColumn: 'span 2', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <Featured page={page.data} editing={editing} onOpenGame={onOpenGame} />
            </div>
            <Rarest a={page.data.rarest} />
          </div>
          <Showcase page={page.data} editing={editing} onOpenGame={onOpenGame} />
          <ActivityMap activity={page.data.activity} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap }}>
            <StoreHours stores={page.data.stores} />
            <RecentFeed items={page.data.recent} onSeeAll={onNavigate ? () => onNavigate('achievements') : undefined} />
          </div>
          <CompletedGames items={page.data.completed} near={page.data.nearComplete} onOpenGame={onOpenGame} />
        </>
      )}
      {page.error && !page.data && <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Não foi possível carregar as estatísticas do perfil.</p>}
    </Screen>
  )
}

const STATUS_LABEL: Record<ProfileStatus, string> = { auto: 'Automático', ocupado: 'Ocupado', invisivel: 'Invisível' }

/** Bio (texto livre, até 120 caracteres) e estado: automático (disponível ou a jogar), ocupado ou invisível. */
function BioAndStatus({ page, editing }: { page: ProfilePageView; editing: boolean }): JSX.Element {
  const t = useTheme()
  const [bio, setBio] = useState(page.bio)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => setBio(page.bio), [page.bio])
  const saveBio = (): void => {
    if (bio.trim() === page.bio) return
    setError(null)
    api().setProfileBio(bio).catch(() => setError('Não foi possível guardar a bio.'))
  }
  const setStatus = (s: ProfileStatus): void => {
    setError(null)
    api().setProfileStatus(s).catch(() => setError('Não foi possível guardar o estado.'))
  }
  const live = page.status === 'auto' && page.playing
  const text = page.status === 'ocupado' ? 'Ocupado' : page.status === 'invisivel' ? 'Invisível para os amigos'
    : live ? `A jogar ${live.game.name}` : 'Disponível'
  const dot = page.status === 'ocupado' ? t.warn : page.status === 'invisivel' ? t.sub : t.green
  return (
    <>
      {editing ? (
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, color: t.sub, maxWidth: 520 }}>
          Bio ({bio.length} de {MAX_BIO} caracteres)
          <input type="text" maxLength={MAX_BIO} value={bio} placeholder="Uma frase sobre ti" onChange={(e) => setBio(e.target.value)} onBlur={saveBio}
            onKeyDown={(e) => { if (e.key === 'Enter') saveBio() }}
            style={{ height: 34, boxSizing: 'border-box', padding: '0 10px', borderRadius: 10, border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }} />
        </label>
      ) : page.bio ? (
        <p style={{ margin: 0, fontSize: 14, color: t.text, opacity: 0.85, lineHeight: 1.45 }}>{page.bio}</p>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, padding: '0 12px', borderRadius: 999, background: t.fill, fontSize: 12, fontWeight: 600 }}>
          {live ? <span className="ag-live" aria-hidden="true" /> : <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: dot }} />}
          {text}
        </span>
        {editing && (
          <Pills label="Estado" value={page.status} onChange={setStatus}
            options={(['auto', 'ocupado', 'invisivel'] as ProfileStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
        )}
        {error && <span role="alert" style={{ fontSize: 12, color: t.warn }}>{error}</span>}
      </div>
    </>
  )
}

function Banner({ data }: { data: ProfileView }): JSX.Element {
  const t = useTheme()
  const key = data.banner.kind === 'preset' ? data.banner.key : null
  const img = data.banner.kind === 'file' ? data.banner.url : key ? bannerSrc(key) : undefined
  const fade = t.dark ? 'rgba(14,15,20,0.85)' : 'rgba(228,231,237,0.85)'
  return (
    <div data-testid="profile-banner" style={{ position: 'relative', height: 170, background: key && BANNER_GRADIENTS[key] ? BANNER_GRADIENTS[key] : '#2A2D3A' }}>
      {img && <img src={img} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 35%', display: 'block' }} />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `linear-gradient(0deg, ${fade} 0%, rgba(14,15,20,0.15) 60%, rgba(14,15,20,0.05) 100%)` }} />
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
    <div role="group" aria-label={`Plataformas ligadas à conta: ${count} de ${PLATFORM_CHIPS.length}`} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {PLATFORM_CHIPS.map((p) => {
        const on = linked(p.id)
        const label = `${p.name}, ${on ? 'ligada' : 'por ligar'}`
        const fg = on ? (t.dark ? p.color : `color-mix(in srgb, ${p.color} 45%, #1E2128)`) : t.sub
        return (
          <span key={p.id} role="img" aria-label={label} data-tip={label} className="ag-tip ag-tip-below"
            style={{ width: 28, height: 28, borderRadius: 8, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: p.short.length > 2 ? 9 : 11, fontWeight: 800, letterSpacing: '-0.02em', color: fg, ...(on ? { background: t.fill, border: `1px solid ${t.edge}` } : { border: `1px dashed ${t.sep}`, background: 'transparent', opacity: 0.75 }) }}>
            {p.short}
          </span>
        )
      })}
    </div>
  )
}
