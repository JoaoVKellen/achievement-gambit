import { CopyLink } from '../components/CopyLink'
import { useEffect, useRef, useState } from 'react'
import type { AccountId, BannerView, MediaKind, ProfilePageView, ProfileStatus, ProfileView, SettingsView } from '../../../shared/api'
import { MAX_BIO } from '../../../shared/api'
import { Screen } from '../components/ui'
import type { ScreenName } from '../components/Sidebar'
import {
  ActivityMap, CompletedGames, Featured, NumbersRow, PROFILE_CSS, Pills, Rarest, RecentFeed, Showcase, StoreHours, artOf
} from '../components/ProfileSections'
import { ProfileEditor } from '../components/editor/EditorPanel'
import { TouchParts, pointAt } from '../components/editor/TouchParts'
import { place, type Place } from '../components/editor/menus'
import { useUndo } from '../components/editor/undo'
import { BANNER_GRADIENTS, EDITOR_CSS, readAsBase64 } from '../components/ProfileEditor'
import { GenreDna, LifeLine, Soundtrack, TopFiveList, TrophyShelf } from '../components/ProfileExtras'
import { HEAD_CSS, Material, ProfileHead, bannerSize } from '../components/ProfileHead'
import { PlayerCard, PlayerCardBlock, type CardData } from '../components/PlayerCard'
import { BlockGrid } from '../blocos/BlockGrid'
import { coloring, useBlockEditing, useBlockFacts } from '../blocos/editing'
import { SceneArt, useBannerArt } from '../components/Cosmetics'
import { NO_SCENE } from '../../../shared/cosmetics'
import { useAmbientArt, useProfileScene } from '../ambient'
import { MAX_MEDIA_BYTES, MAX_TAGS } from '../../../shared/profileLook'
import type { PetId } from '../../../shared/pet/settings'
import { PAGE_PET_ROOM, PagePet } from '../pet/ProfilePet'
import { accentPalette, petIn, sectionLayout, type ProfileCustom, type SectionKey } from '../../../shared/profileCustom'
import { sheetOf } from '../../../shared/profileSheet'
import { pane, rad } from '../glass'
import { Tag, bannerImage } from '../look'
import { useBannerStrip } from '../placas/faixa'
import { GENERAL_ONLY, api, useData } from '../data'
import { fmtNum } from '../format'
import { useTheme } from '../theme'

/** Plataformas ligadas à conta, por ordem. Siglas até haver os ícones oficiais. */
export const PLATFORM_CHIPS: { id: 'steam' | AccountId; name: string; short: string; color: string }[] = [
  { id: 'steam', name: 'Steam', short: 'ST', color: '#66C0F4' },
  { id: 'epic', name: 'Epic Games', short: 'EP', color: '#C9CED8' },
  { id: 'gog', name: 'GOG', short: 'GOG', color: '#B57BE6' },
  { id: 'xbox', name: 'Xbox', short: 'XB', color: '#5DC21E' },
  { id: 'ubisoft', name: 'Ubisoft Connect', short: 'UB', color: '#6FA8FF' },
  { id: 'ea', name: 'EA app', short: 'EA', color: '#FF6B6B' },
  { id: 'psn', name: 'PlayStation', short: 'PS', color: '#4C9BFF' },
  { id: 'nintendo', name: 'Nintendo', short: 'NS', color: '#FF5A5A' }
]

/** Grelha de 6 colunas das secções; numa janela estreita cada secção ocupa a linha toda. */
export const GRID_CSS = `
.pf-wrap{container-type:inline-size;container-name:pfgrid}
.pf-cell{min-width:0;display:flex;flex-direction:column}
.pf-cell>*{flex:1 1 auto}
@container pfgrid (max-width: 720px){.pf-cell{grid-column:span 6 !important;grid-row:auto !important}}
`

interface Shot { custom: ProfileCustom; emblem: string | null; tags: string[]; title: string | null; titleCustom: boolean; titleEffect: string; /** null com uma imagem própria */ banner: string | null }
const equal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
/** o que se muda a arrastar: muitas mudanças seguidas que valem por uma */
const SLIDERS = new Set<keyof ProfileCustom>(['bannerY', 'bannerDark', 'bannerHeight', 'blur', 'outlineForce', 'particlesAmount', 'particlesSpeed', 'stickers', 'accent'])
const slid = (a: ProfileCustom, b: ProfileCustom): string | null => {
  const k = (Object.keys(b) as (keyof ProfileCustom)[]).filter((x) => !equal(a[x], b[x]))
  if (k.length !== 1) return null
  const block = k[0] === 'blocks' ? coloring(a.blocks, b.blocks) : null
  return block !== null ? `bloco ${block}` : SLIDERS.has(k[0]) ? k[0] : null
}

export function Profile({ onOpenGame, onNavigate }: { onOpenGame?: (id: number) => void; onNavigate?: (s: ScreenName) => void } = {}): JSX.Element {
  const t = useTheme()
  const { data } = useData((a) => a.getProfile(), [], 'profile', GENERAL_ONLY)
  const page = useData((a) => a.getProfilePage(), [], 'profilePage', GENERAL_ONLY)
  const settings = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  const [editing, setEditing] = useState(false)
  /** o menu e o grupo abertos no editor; null é a lista */
  const [at, setAt] = useState<Place | null>(null)
  const head = useRef<HTMLDivElement>(null)
  const [sticker, setSticker] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [emblem, setEmblem] = useState<string | null>(null)
  const [tags, setTags] = useState<string[]>([])
  // personalização (v14): mostra-se logo e guarda-se um instante depois (os deslizadores mandam muitas mudanças)
  const [custom, setCustom] = useState<ProfileCustom | null>(null)
  const pending = useRef<{ timer: number; next: ProfileCustom } | null>(null)
  useEffect(() => {
    if (!data) return
    setEmblem(data.emblem)
    setTags(data.tags)
    if (!pending.current) setCustom(data.custom)
  }, [data])
  useEffect(() => () => {
    // ao sair do perfil com uma mudança por guardar, guarda já
    const p = pending.current
    if (p) { window.clearTimeout(p.timer); void api().setProfileCustom(p.next).catch(() => undefined) }
  }, [])
  // o que o Anular repõe: tudo o que se escolhe no editor, menos imagens, bio e estado
  const undo = useUndo<Shot | null>(data && custom && {
    custom, emblem, tags, title: data.title || null, titleCustom: data.titleCustom, titleEffect: data.titleEffect, banner: data.banner.kind === 'preset' ? data.banner.key : null
  })
  const featured = page.data ? page.data.playing?.game ?? page.data.favorite : null
  const gameArt = featured ? artOf(featured) : null
  useAmbientArt(gameArt ?? undefined)
  const c = custom ?? data?.custom ?? null
  const bg = c?.background ?? 'jogo'
  const bannerArt = useBannerArt(data?.banner ?? null, c)
  useBannerStrip(data, c)
  useProfileScene({
    // "Arte do jogo" é uma escolha do perfil: aparece mesmo com as cores "Da app" no resto da app
    art: !data ? undefined : bg === 'jogo' ? gameArt ?? undefined : bg === 'liso' ? null : bg === 'banner' ? bannerArt : data.backgroundUrl,
    own: !!data && (bg === 'liso' || (bg === 'banner' ? !!bannerArt : bg === 'imagem' && !!data.backgroundUrl)),
    blur: c?.blur,
    accent: c && c.accent !== 'jogo' ? accentPalette(c.accent) : undefined,
    rail: editing
  })
  const fail = (what: string) => (e: unknown): void => {
    const detail = e instanceof Error && e.message ? ` ${e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}` : ''
    setMessage(`Não foi possível guardar ${what}.${detail}`)
  }
  const send = (p: Promise<void>, what: string): void => { setMessage(null); p.catch(fail(what)) }
  const run = (p: Promise<void>, what: string): void => { undo.note(); send(p, what) }

  const keepCustom = (next: ProfileCustom): void => {
    setCustom(next)
    setMessage(null)
    if (pending.current) window.clearTimeout(pending.current.timer)
    const timer = window.setTimeout(() => {
      pending.current = null
      api().setProfileCustom(next).catch((e: unknown) => { fail('a personalização')(e); if (data) setCustom(data.custom) })
    }, 350)
    pending.current = { timer, next }
  }
  const saveCustom = (next: ProfileCustom): void => { if (c) undo.note(slid(c, next)); keepCustom(next) }
  const blockEdit = useBlockEditing(c, saveCustom, editing)
  const blockFacts = useBlockFacts(c)
  if (!data || !c) return <Screen>{null}</Screen>

  const keepLook = (nextEmblem: string | null, nextTags: string[]): void => {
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
  const saveLook = (nextEmblem: string | null, nextTags: string[]): void => { undo.note(); keepLook(nextEmblem, nextTags) }
  const putBack = (s: Shot | null): void => {
    if (!s) return
    if (!equal(s.custom, c)) keepCustom(s.custom)
    if (s.emblem !== emblem || !equal(s.tags, tags)) keepLook(s.emblem, s.tags)
    if (s.title !== (data.title || null)) send(api().setTitle(s.title, s.titleCustom), 'o título')
    if (s.titleEffect !== data.titleEffect) send(api().setTitleEffect(s.titleEffect), 'o efeito')
    // uma imagem própria não se repõe: trocá-la já a apagou
    if (s.banner && data.banner.kind === 'preset' && s.banner !== data.banner.key) send(api().setBannerPreset(s.banner), 'o banner')
  }
  const close = (): void => { setEditing(false); setAt(null); setMessage(null); undo.clear() }
  /**
   * Uma mudança da personalização por guardar segue antes da imagem: senão chegava depois e
   * repunha o fundo antigo por cima do que a imagem acabou de escolher.
   */
  const flushCustom = async (): Promise<void> => {
    const p = pending.current
    if (!p) return
    window.clearTimeout(p.timer)
    pending.current = null
    await api().setProfileCustom(p.next)
  }
  const mediaWhat = (kind: MediaKind): string => (kind === 'banner' ? 'o banner' : kind === 'fundo' ? 'o fundo' : kind === 'avatar' ? 'o avatar' : 'a imagem da lista de amigos')
  const upload = (kind: MediaKind, f: File): void => {
    if (f.size > MAX_MEDIA_BYTES) { setMessage('O ficheiro tem mais de 8 MB.'); return }
    setMessage(null)
    undo.clear()
    readAsBase64(f).then(async (base64) => { await flushCustom(); await api().setProfileMedia(kind, { base64 }) }).catch(fail(mediaWhat(kind)))
  }
  const removeMedia = (kind: MediaKind): void => {
    setMessage(null)
    undo.clear()
    flushCustom().then(() => api().setProfileMedia(kind, null)).catch(fail(mediaWhat(kind)))
  }

  const saveCard = async (images: { kind: MediaKind; base64: string }[], next: ProfileCustom): Promise<void> => {
    await flushCustom()
    for (const { kind, base64 } of images) await api().setProfileMedia(kind, { base64 })
    await api().setProfileCustom(next)
    setCustom(next)
    undo.clear()
  }

  const name = data.name ?? 'Jogador'
  const avatarUrl = data.customAvatarUrl ?? data.avatarUrl
  const shownTitle = data.title ?? ''
  const gap = t.flow && c.material === 'atual' ? 0 : 18

  const playerCard = (pd: ProfilePageView): CardData => ({
    name, title: shownTitle, level: data.level, achievements: pd.numbers.achievements, complete: pd.numbers.complete, avatarUrl, banner: data.banner,
    scene: c.scene === NO_SCENE ? null : bannerArt, custom: { nameFont: c.nameFont, bannerY: c.bannerY }
  })
  const section = (k: SectionKey): JSX.Element | null => {
    const pd = page.data
    if (!pd) return null
    switch (k) {
      case 'numeros': return <NumbersRow n={pd.numbers} />
      case 'destaque': return <Featured page={pd} editing={editing} onOpenGame={onOpenGame} />
      case 'rara': return <Rarest a={pd.rarest} />
      case 'vitrine': return <Showcase page={pd} editing={editing} onOpenGame={onOpenGame} />
      case 'mapa': return <ActivityMap activity={pd.activity} />
      case 'lojas': return <StoreHours stores={pd.stores} />
      case 'atividade': return <RecentFeed items={pd.recent} onSeeAll={onNavigate ? () => onNavigate('achievements') : undefined} />
      case 'completos': return <CompletedGames items={pd.completed} near={pd.nearComplete} onOpenGame={onOpenGame} />
      case 'estante': return <TrophyShelf level={data.level} items={pd.completed} shelf={c.shelf} onChange={editing ? (shelf) => saveCustom({ ...c, shelf }) : undefined} />
      case 'cartao': return <PlayerCard {...playerCard(pd)} />
      case 'linha': return <LifeLine items={pd.timeline} />
      case 'som': return <Soundtrack song={c.song} onChange={editing ? (song) => saveCustom({ ...c, song }) : undefined} />
      case 'adn': return <GenreDna genres={pd.genres} />
      case 'cinco': return <TopFiveList value={c.topFive} onChange={editing ? (topFive) => saveCustom({ ...c, topFive }) : undefined} />
    }
  }

  return (
    <>
    <Screen gap={gap} top={24}>
      <style>{PROFILE_CSS + GRID_CSS + EDITOR_CSS + HEAD_CSS}</style>
      {message && <p role="alert" style={{ margin: 0, fontSize: 13, color: t.warn }}>{message}</p>}
      {data.newTags.length > 0 && !editing && (
        <NewTags
          keys={data.newTags}
          // com lugar livre, uma só etiqueta vai logo para o perfil; senão escolhe-se no editor
          direct={data.newTags.length === 1 && tags.length < MAX_TAGS}
          onUse={(direct) => {
            if (direct) saveLook(emblem, [...tags, data.newTags[0]])
            else { setAt(place('etiquetas')); setEditing(true) }
            void api().markTagsSeen().catch(() => undefined)
          }}
          onClose={() => void api().markTagsSeen().catch(() => undefined)}
        />
      )}
      <Material kind={c.material} corner={c.corner}>
      <TouchParts editing={editing} box={head} onOpen={setAt}>
      <ProfileHead
        label="Cabeçalho do perfil" custom={c} name={name} title={shownTitle} titleEffect={data.titleEffect} level={data.level}
        xpIntoLevel={data.xpIntoLevel} xpForNext={data.xpForNext} avatarUrl={avatarUrl} emblem={emblem} tags={tags}
        banner={<Banner banner={data.banner} custom={c} editing={editing} onFrame={(y) => saveCustom({ ...c, bannerY: y })} />}
        sheet={page.data && sheetOf(page.data, data.stats.legendary, c.hidden)}
        stickers={editing ? { selected: sticker, onSelect: setSticker, onChange: (stickers) => saveCustom({ ...c, stickers }) } : undefined}
        actions={<EditAndPlatforms editing={editing} settings={settings.data} onToggle={() => { if (editing) close(); else { setEditing(true); setMessage(null) } }} />}
      >
        {page.data && <BioAndStatus page={page.data} editing={editing} />}
      </ProfileHead>
      </TouchParts>

      {page.data && (
        <div className="pf-wrap" style={petIn(c, 'pagina') ? { position: 'relative', paddingBottom: PAGE_PET_ROOM } : undefined}>
          {/* na montagem dos blocos o pet sai, para não tapar o que se arrasta */}
          {!(blockEdit && c.layout === 'blocos') && petIn(c, 'pagina') && <PagePet pet={petIn(c, 'pagina') as PetId} wear={c.petWear} />}
          {c.layout === 'blocos' ? (
            <BlockGrid blocks={c.blocks ?? []} facts={blockFacts} edit={blockEdit ?? undefined} onOpenGame={onOpenGame} pet={petIn(c, 'pagina')}
              card={<PlayerCardBlock {...playerCard(page.data)} />} cardKey={JSON.stringify(playerCard(page.data))} />
          ) : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap }}>
            {sectionLayout(c.order, c.hidden).map(({ key, span, rows }) => (
              <div key={key} className="pf-cell" data-section={key} style={{ gridColumn: `span ${span}`, gridRow: rows && `span ${rows}` }}>{section(key)}</div>
            ))}
          </div>}
        </div>
      )}
      {page.error && !page.data && <p style={{ margin: 0, fontSize: 13, color: t.sub }}>Não foi possível carregar as estatísticas do perfil.</p>}
      </Material>
    </Screen>
    {editing && blockEdit && (
      <ProfileEditor blocks={blockEdit}
        data={data} custom={c} onCustom={saveCustom} emblem={emblem} tags={tags} onLook={saveLook}
        run={run} upload={upload} removeMedia={removeMedia} saveCard={saveCard} page={page.data} gameArt={gameArt} sticker={sticker} onSticker={setSticker} onDone={close}
        place={at} onPlace={setAt} onPoint={(m) => pointAt(head.current, m)} undo={{ can: undo.can, run: () => putBack(undo.back()) }} redo={{ can: undo.canRedo, run: () => putBack(undo.forward()) }}
      />
    )}
    </>
  )
}

/** Aviso no topo do perfil: etiquetas ganhas que ainda não se viram. */
function NewTags({ keys, direct, onUse, onClose }: { keys: string[]; direct: boolean; onUse: (direct: boolean) => void; onClose: () => void }): JSX.Element {
  const t = useTheme()
  const shown = keys.slice(0, 6)
  const btn: React.CSSProperties = { height: 34, padding: '0 14px', borderRadius: rad(12), font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }
  return (
    <section aria-label="Etiquetas novas" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '12px 16px', borderRadius: rad(16), ...pane(t) }}>
      <b style={{ fontSize: 14 }}>{keys.length === 1 ? 'Ganhaste uma etiqueta' : `Ganhaste ${keys.length} etiquetas`}</b>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flex: '1 1 200px', alignItems: 'center' }}>
        {shown.map((k) => <Tag key={k} k={k} />)}
        {keys.length > shown.length && <span style={{ fontSize: 12, color: t.sub }}>e mais {keys.length - shown.length}</span>}
      </span>
      <button type="button" onClick={() => onUse(direct)} style={{ ...btn, border: 0, background: t.accentBtn, color: t.onAccent }}>{direct ? 'Pôr no perfil' : 'Escolher para o perfil'}</button>
      <button type="button" onClick={onClose} style={{ ...btn, border: `1px solid ${t.sep}`, background: 'transparent', color: t.text }}>Agora não</button>
    </section>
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
            style={{ height: 34, boxSizing: 'border-box', padding: '0 10px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 }} />
        </label>
      ) : page.bio ? (
        <p style={{ margin: 0, fontSize: 14, color: t.text, opacity: 0.85, lineHeight: 1.45 }}>{page.bio}</p>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, padding: '0 12px', borderRadius: rad(999), background: t.fill, fontSize: 12, fontWeight: 600 }}>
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

/** À direita do cabeçalho: editar e as lojas ligadas. */
function EditAndPlatforms({ editing, settings, onToggle }: { editing: boolean; settings: SettingsView | null; onToggle: () => void }): JSX.Element {
  const t = useTheme()
  return (
    <>
      <button
        type="button" aria-expanded={editing} aria-controls="personalizar" onClick={onToggle}
        style={{ height: 36, padding: '0 16px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: editing ? t.accentBtn : t.fill, color: editing ? t.onAccent : t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
      >
        {editing ? 'Concluir' : 'Editar perfil'}
      </button>
      <CopyLink style={{ height: 36, padding: '0 16px', borderRadius: rad(12), border: `1px solid ${t.edge}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }} />
      <Platforms settings={settings} />
    </>
  )
}

/** Banner com enquadramento e escurecer; a editar, arrasta-se para cima e para baixo para enquadrar. */
export function Banner({ banner, custom, editing = false, onFrame }: {
  banner: BannerView; custom: ProfileCustom; editing?: boolean; onFrame?: (y: number) => void
}): JSX.Element {
  const { bannerY: y, bannerDark: dark, header } = custom
  const height = bannerSize(custom)
  const t = useTheme()
  const key = banner.kind === 'preset' ? banner.key : null
  const drawn = custom.scene !== NO_SCENE
  const img = drawn ? null : bannerImage(banner)
  const framed = drawn || img !== null
  const fade = t.dark ? 'rgba(14,15,20,0.85)' : 'rgba(228,231,237,0.85)'
  const grab = useRef<{ startY: number; from: number; h: number } | null>(null)
  const [live, setLive] = useState<number | null>(null)
  const shownY = live ?? y
  return (
    <div
      data-testid="profile-banner"
      onPointerDown={editing && framed ? (e) => { grab.current = { startY: e.clientY, from: y, h: e.currentTarget.clientHeight || height }; e.currentTarget.setPointerCapture?.(e.pointerId) } : undefined}
      onPointerMove={(e) => {
        const g = grab.current
        if (!g) return
        // arrastar a imagem para baixo mostra mais do topo
        setLive(Math.round(Math.min(100, Math.max(0, g.from - ((e.clientY - g.startY) / g.h) * 100))))
      }}
      onPointerUp={() => { if (grab.current && live !== null && live !== y) onFrame?.(live); grab.current = null; setLive(null) }}
      onPointerCancel={() => { grab.current = null; setLive(null) }}
      style={{ position: 'relative', minHeight: height, height: '100%', overflow: 'hidden', background: key && BANNER_GRADIENTS[key] ? BANNER_GRADIENTS[key] : '#2A2D3A', cursor: editing && framed ? (live !== null ? 'grabbing' : 'grab') : undefined, touchAction: editing ? 'none' : undefined }}
    >
      {img && <img src={img} alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `center ${shownY}%`, display: 'block', userSelect: 'none' }} />}
      {drawn && <SceneArt custom={{ ...custom, bannerY: shownY }} />}
      {dark > 0 && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${dark / 100})` }} />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: header === 'cartaz' ? 'linear-gradient(0deg, rgba(10,8,14,0.92) 0%, rgba(10,8,14,0.72) 45%, rgba(10,8,14,0.05) 85%)' : `linear-gradient(0deg, ${fade} 0%, rgba(14,15,20,0.15) 60%, rgba(14,15,20,0.05) 100%)` }} />
      {editing && framed && (
        <span aria-hidden="true" style={{ position: 'absolute', left: 16, top: 14, height: 28, padding: '0 12px', display: 'inline-flex', alignItems: 'center', borderRadius: rad(999), background: 'rgba(8,9,12,0.55)', border: '1px solid rgba(255,255,255,0.18)', color: '#FFFFFF', fontSize: 12, fontWeight: 600, pointerEvents: 'none' }}>
          Arrasta para enquadrar
        </span>
      )}
    </div>
  )
}

function Platforms({ settings }: { settings: SettingsView | null }): JSX.Element | null {
  if (!settings) return null
  const linked = (id: 'steam' | AccountId): boolean =>
    id === 'steam' ? settings.hasKey || settings.steamFrom !== null : settings.accounts.some((a) => a.id === id && a.status === 'ligado')
  return <PlatformChips linked={linked} />
}

/** As lojas ligadas, em siglas (também no perfil dos amigos). */
export function PlatformChips({ linked }: { linked: (id: 'steam' | AccountId) => boolean }): JSX.Element {
  const t = useTheme()
  const count = PLATFORM_CHIPS.filter((p) => linked(p.id)).length
  return (
    <div role="group" aria-label={`Plataformas ligadas à conta: ${count} de ${PLATFORM_CHIPS.length}`} style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
      {PLATFORM_CHIPS.map((p) => {
        const on = linked(p.id)
        const label = `${p.name}, ${on ? 'ligada' : 'por ligar'}`
        const fg = on ? (t.dark ? p.color : `color-mix(in srgb, ${p.color} 45%, #1E2128)`) : t.sub
        return (
          <span key={p.id} role="img" aria-label={label} data-tip={label} className="ag-tip ag-tip-below"
            style={{ width: 28, height: 28, borderRadius: rad(8), boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: p.short.length > 2 ? 9 : 11, fontWeight: 800, letterSpacing: '-0.02em', color: fg, ...(on ? { background: t.fill, border: `1px solid ${t.edge}` } : { border: `1px dashed ${t.sep}`, background: 'transparent', opacity: 0.75 }) }}>
            {p.short}
          </span>
        )
      })}
    </div>
  )
}
