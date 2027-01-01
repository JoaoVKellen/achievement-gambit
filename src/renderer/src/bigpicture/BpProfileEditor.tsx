import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { CARD_STYLES } from '../../../shared/cardFree'
import { PROFILE_STATUSES, type SecretInfo, type ProfilePageView, type ProfileStatus, type ProfileView } from '../../../shared/api'
import {
  ACCENT_SWATCHES, AVATAR_FRAMES, BANNER_EDGES, CARD_CORNERS, CARD_MATERIALS, ENTRANCES, HEADER_LAYOUTS, MAX_BANNER_HEIGHT, MAX_PAGE_BLUR, MIN_BANNER_HEIGHT, NAME_FONTS, PAGE_BACKGROUNDS,
  PARTICLES_AT, PARTICLES_MAX, PARTICLES_MIN, PARTICLES_TINTS, PET_SPOTS, PROFILE_SECTIONS,
  accentPalette, sectionLayout, type ProfileCustom, cardFrameOf, withCardFrame
} from '../../../shared/profileCustom'
import { PETS, type PetId } from '../../../shared/pet/settings'
import { hatsOf, outfitsOf, pieceName, type PieceId } from '../../../shared/pet/outfits'
import { openPets } from '../../../shared/pet/unlocks'
import {
  CARD_ENTRANCES, CARD_FRAMES, CARD_SCENES, CARD_SHINES, NAME_FX, NO_SCENE, OUTLINES, PARTICLES, PLATES, SCENES, SHAPES, TINTS, secretKey, secretSet, tintOf, type ArtColors, type SetLook, type CardSceneKey } from '../../../shared/cosmetics'
import { BANNER_PRESETS, EMBLEMS, MAX_TAGS, TAGS, TITLE_EFFECTS } from '../../../shared/profileLook'
import { EARNED_TAGS, TAG_FX, isOpen, type Unlockable } from '../../../shared/profileTags'
import { sheetOf } from '../../../shared/profileSheet'
import { PROFILE_LAYOUTS, blocksFromSections } from '../../../shared/profileBlocks'
import { BlockGrid } from '../blocos/BlockGrid'
import { useBlockFacts } from '../blocos/editing'
import { sceneSrc, softSrc } from '../cosmeticArt'
import { noTheme, pickTheme } from '../components/ProfileArtEditor'
import { GROUPS, MENUS, bannerFades, menuName, type GroupId, type MenuKey } from '../components/editor/menus'
import { EDITOR_CSS } from '../components/ProfileEditor'
import { HEAD_CSS, Material, ProfileHead } from '../components/ProfileHead'
import { artOf } from '../components/ProfileSections'
import { api } from '../data'
import type { PadEvent } from '../gamepad'
import { T } from './pieces'
import { pane, rad } from '../glass'
import { bannerImage, emblemName, tagName } from '../look'
import { useBannerStrip } from '../placas/faixa'
import { Banner } from '../screens/Profile'
import { ThemeContext, useTheme, withAccent } from '../theme'
import { BpRows, cycle, onOff, type BpRow } from './BpSettings'

/**
 * Editar o perfil no Big Picture, só com o comando: à esquerda as escolhas, uma por linha, à direita o perfil
 * como fica. O que precisa de teclado, rato ou ficheiros (nome, bio, imagens, autocolantes, ordem das secções)
 * continua no modo normal.
 */

/** o que se pode mudar aqui, tal como está no ecrã */
interface Draft {
  custom: ProfileCustom
  emblem: string | null
  tags: string[]
  title: string | null
  titleCustom: boolean
  titleEffect: string
  banner: ProfileView['banner']
  status: ProfileStatus
}
/** cada parte guarda-se à parte, como no editor do modo normal */
type Part = 'custom' | 'look' | 'title' | 'effect' | 'banner' | 'status'

const draftOf = (p: ProfileView, page: ProfilePageView | null): Draft => ({
  custom: p.custom, emblem: p.emblem, tags: p.tags, title: p.title || null, titleCustom: p.titleCustom, titleEffect: p.titleEffect, banner: p.banner, status: page?.status ?? 'auto'
})

const SEND: Record<Part, (d: Draft) => Promise<void>> = {
  custom: (d) => api().setProfileCustom(d.custom),
  look: (d) => api().setProfileLook({ emblem: d.emblem, tags: d.tags }),
  title: (d) => api().setTitle(d.title, d.titleCustom),
  effect: (d) => api().setTitleEffect(d.titleEffect),
  banner: (d) => (d.banner.kind === 'preset' ? api().setBannerPreset(d.banner.key) : Promise.resolve()),
  status: (d) => api().setProfileStatus(d.status)
}
/** passar depressa por várias escolhas guarda só a última */
const SAVE_MS = 350

const STATUS_NAME: Record<ProfileStatus, string> = { auto: 'Automático', ocupado: 'Ocupado', invisivel: 'Invisível' }
const nameOf = <T extends string>(list: readonly { key: T; name: string }[], key: T): string => list.find((x) => x.key === key)?.name ?? key
const keys = <T extends string>(list: readonly { key: T }[]): T[] => list.map((x) => x.key)

export function BpProfileEditor({ profile, page, actionRef, groupHint, onClose, onOpenProfile }: {
  profile: ProfileView
  page: ProfilePageView | null
  /** o Big Picture manda para aqui os botões do comando enquanto o editor está aberto */
  actionRef: MutableRefObject<((a: PadEvent) => void) | null>
  /** botões que saltam de grupo, com os nomes deste comando; null sem comando */
  groupHint: string | null
  onClose: () => void
  /** abre o perfil do modo normal */
  onOpenProfile: () => void
}): JSX.Element {
  const base = useTheme()
  const [d, setD] = useState<Draft>(() => draftOf(profile, page))
  useBannerStrip(profile, d.custom)
  const [error, setError] = useState<string | null>(null)
  const [cur, setCur] = useState(0)
  // o que o jogador escreveu ou escolheu no modo normal continua na lista depois de se passar por cima
  const [own] = useState(() => ({ accent: profile.custom.accent.startsWith('#') ? profile.custom.accent : null, title: profile.titleCustom && profile.title ? profile.title : null }))

  // os temas que o jogador abriu com um código; escrever o código é no modo normal
  const [secrets, setSecrets] = useState<SecretInfo[]>([])
  const [mine, setMine] = useState<string[]>([])
  useEffect(() => {
    let live = true
    void api().listCardScenes()
      .then((list) => { if (live) setMine(list.map((x) => x.key)) }, () => undefined)
    void api().listSecretSets()
      .then((list) => Promise.all(list.filter((s) => s.open).map((s) => api().getSecretSet(s.key, null))))
      .then((got) => { if (live) setSecrets(got.filter((x): x is SecretInfo => x !== null)) }, () => undefined)
    return () => { live = false }
  }, [])

  // toques seguidos partem sempre do último valor, e não do que ainda está a ser guardado
  const latest = useRef(d)
  const timers = useRef(new Map<Part, number>())
  const sending = useRef(0)
  const server = useRef(d)
  const put = (next: Draft): void => { latest.current = next; setD(next) }
  useEffect(() => {
    server.current = draftOf(profile, page)
    if (timers.current.size === 0 && sending.current === 0) put(server.current)
  }, [profile, page])
  const send = (part: Part): void => {
    timers.current.delete(part)
    sending.current++
    SEND[part](latest.current)
      .catch(() => { setError('Não foi possível guardar. Tenta outra vez.'); put(server.current) })
      .finally(() => { sending.current-- })
  }
  const change = (part: Part, patch: Partial<Draft>): void => {
    setError(null)
    put({ ...latest.current, ...patch })
    window.clearTimeout(timers.current.get(part))
    timers.current.set(part, window.setTimeout(() => send(part), SAVE_MS))
  }
  const custom = (f: (c: ProfileCustom) => Partial<ProfileCustom>): void => change('custom', { custom: { ...latest.current.custom, ...f(latest.current.custom) } })
  // ao fechar com mudanças por guardar, guarda já
  useEffect(() => {
    const waiting = timers.current
    return () => { for (const [part, id] of waiting) { window.clearTimeout(id); void SEND[part](latest.current).catch(() => undefined) } waiting.clear() }
  }, [])

  const c = d.custom
  const blockFacts = useBlockFacts(c)
  // a cor escolhida só pinta a amostra; o resto do Big Picture fica como está
  const palette = accentPalette(c.accent)
  const t = palette ? withAccent(base, palette) : base

  const open = (x: Unlockable): boolean => isOpen(x, profile.level, profile.earnedTags)
  const row = (id: string, title: string, value: string, step: (dir: -1 | 1) => void, more: Partial<BpRow> = {}): BpRow => ({ id, title, value, step, press: () => step(1), ...more })
  /** uma lista de chaves de ProfileCustom; as ainda fechadas não aparecem */
  const pick = <K extends 'background' | 'frame' | 'bannerEdge' | 'corner' | 'particles' | 'particlesAt' | 'particlesTint' | 'header' | 'nameFont' | 'material' | 'entrance' | 'tint' | 'shape' | 'nameFx' | 'outline' | 'plate' | 'cardScene' | 'cardShine' | 'cardEntrance'>(
    k: K, title: string, list: readonly { key: ProfileCustom[K]; name: string }[], more: Partial<BpRow> = {}
  ): BpRow => row(k, title, nameOf(list, c[k]), (dir) => custom((v) => ({ [k]: cycle(keys(list), v[k], dir) })), more)
  const slide = (k: 'blur' | 'bannerY' | 'bannerDark' | 'bannerHeight' | 'outlineForce' | 'particlesAmount' | 'particlesSpeed', title: string, max: number, unit: string, min = 0): BpRow =>
    row(k, title, `${c[k]}${unit}`, (dir) => custom((v) => ({ [k]: Math.min(max, Math.max(min, v[k] + dir * 10)) })))
  /** quantas escolhas ainda estão por abrir */
  const locked = (list: readonly Unlockable[]): Partial<BpRow> => {
    const n = list.filter((x) => !open(x)).length
    return n > 0 ? { help: n === 1 ? 'Falta abrir 1, com o nível ou com uma etiqueta.' : `Faltam abrir ${n}, com o nível ou com etiquetas.` } : {}
  }

  const accents = ['jogo', ...(own.accent ? [own.accent] : []), ...keys(ACCENT_SWATCHES)]
  const titles: (string | null)[] = [null, ...(own.title ? [own.title] : []), ...profile.availableTitles.filter((x) => x !== own.title)]
  const openTags = [...EARNED_TAGS.filter((x) => profile.earnedTags.includes(x.key)), ...TAGS.filter(open)].map((x) => x.key)
  const emblems = [null, ...keys(EMBLEMS.filter(open))]
  const setTag = (at: number, dir: -1 | 1): void => {
    const tags = latest.current.tags
    const free: (string | null)[] = [null, ...openTags.filter((k) => !tags.includes(k) || tags[at] === k)]
    const next = cycle(free, tags[at] ?? null, dir)
    const out = tags.slice()
    if (next === null) out.splice(at, 1)
    else out[at] = next
    change('look', { tags: out })
  }

  const setTagFx = (k: string, dir: -1 | 1): void => custom((v) => {
    const { [k]: now, ...others } = v.tagFx
    const next = cycle(keys(TAG_FX.filter(open)), now ?? 'liso', dir)
    return { tagFx: next === 'liso' ? others : { ...others, [k]: next } }
  })

  const secretChoices = (name: (x: SecretInfo) => string | null): { key: string; name: string }[] =>
    secrets.flatMap((x) => { const n = name(x); return n ? [{ key: secretKey(x.set.key), name: n }] : [] })
  const sets: { key: string; name: string; colors: ArtColors; look: SetLook }[] = [...SCENES, ...secrets.map(({ set }) => ({ ...set, key: secretKey(set.key) }))]
  const setName = c.scene === NO_SCENE ? 'Nenhum' : nameOf(sets, c.scene)
  const stepSet = (dir: -1 | 1): void => custom((v) => {
    const next = sets.find((x) => x.key === cycle([NO_SCENE, ...keys(sets)], v.scene, dir))
    return next ? pickTheme(next.key, next.colors, next.look, v) : noTheme(v)
  })
  const stepTint = (dir: -1 | 1): void => custom((v) => {
    const tint = cycle(keys(TINTS), v.tint, dir)
    const k = tintOf(tint).colors ?? sets.find((x) => x.key === v.scene)?.colors
    return { tint, ...(k ? { accent: k.acc.toUpperCase() } : {}) }
  })

  /** as linhas de um menu, com os nomes e a ordem do modo normal (menus.ts) */
  const menu = (key: MenuKey, list: BpRow[]): BpRow[] => list.map((r, i) => (i === 0 ? { ...r, group: menuName(key) } : r))
  const named = (id: GroupId): string => GROUPS[id].name
  const wearRows = (pet: PetId): BpRow[] => ([['outfit', 'Roupa do pet', 'Original', outfitsOf(pet)], ['hat', 'Na cabeça do pet', 'Nada', hatsOf(pet)]] as const).flatMap(([slot, title, none, all]) => {
    const open = (all as PieceId[]).filter((id) => profile.pieces.some((p) => p.piece === id && p.open)), now = c.petWear[slot]
    return open.length === 0 ? [] : [row(slot, title, now ? pieceName(now) : none, (dir) => custom((v) => ({ petWear: { ...v.petWear, [slot]: cycle([null, ...open], v.petWear[slot] ?? null, dir) } })))]
  })
  const menus: Record<MenuKey, BpRow[]> = {
    temas: [
      row('scene', 'Tema', setName, stepSet, { help: 'Muda o perfil todo de uma vez.' }),
      ...(c.scene === NO_SCENE ? [] : [row('sceneMoves', 'Banner a mexer', onOff(c.sceneMoves), () => custom((v) => ({ sceneMoves: !v.sceneMoves })))])
    ],
    foto: [
      pick('shape', named('forma-foto'), SHAPES),
      pick('frame', named('moldura-foto'), AVATAR_FRAMES.filter(open), locked(AVATAR_FRAMES)),
      row('emblem', named('emblema'), d.emblem ? emblemName(d.emblem) : 'Nenhum', (dir) => change('look', { emblem: cycle(emblems, latest.current.emblem, dir) }), locked(EMBLEMS))
    ],
    nome: [
      pick('nameFont', named('letra'), NAME_FONTS),
      pick('nameFx', named('efeito-nome'), NAME_FX),
      row('title', named('titulo'), d.title ?? 'Sem título', (dir) => {
        const title = cycle(titles, latest.current.title, dir)
        change('title', { title, titleCustom: title !== null && title === own.title })
      }, { help: 'Ganhas um novo a cada 10 níveis.' }),
      row('effect', named('efeito-titulo'), nameOf(TITLE_EFFECTS, d.titleEffect), (dir) => change('effect', { titleEffect: cycle(keys(TITLE_EFFECTS.filter(open)), latest.current.titleEffect, dir) }), locked(TITLE_EFFECTS))
    ],
    // uma linha por etiqueta escolhida e mais uma para juntar outra
    etiquetas: Array.from({ length: Math.min(MAX_TAGS, d.tags.length + 1) }, (_, i) => [
      row(`tag${i}`, `Etiqueta ${i + 1}`, d.tags[i] ? tagName(d.tags[i]) : 'Nenhuma', (dir) => setTag(i, dir), i === 0 ? { help: `Tens ${openTags.length} para escolher.` } : {}),
      ...(d.tags[i] ? [row(`tagfx${i}`, `Efeito da etiqueta ${i + 1}`, nameOf(TAG_FX, c.tagFx[d.tags[i]] ?? 'liso'), (dir) => setTagFx(d.tags[i], dir), i === 0 ? locked(TAG_FX) : {})] : [])
    ]).flat(),
    banner: [
      d.banner.kind === 'preset'
        ? row('banner', named('banner'), nameOf(BANNER_PRESETS, d.banner.key), (dir) => {
            const b = latest.current.banner
            if (b.kind === 'preset') change('banner', { banner: { kind: 'preset', key: cycle(keys(BANNER_PRESETS), b.key, dir) } })
          })
        // trocar por um pré-definido obrigava a carregar outra vez a imagem dele
        : { id: 'banner', title: named('banner'), value: 'A tua imagem', help: 'Para a trocar, usa o perfil do modo normal.', press: () => undefined },
      ...(bannerImage(d.banner) ? [slide('bannerY', 'Enquadrar o banner', 100, '%')] : []),
      slide('bannerDark', 'Escurecer o banner', 70, '%'),
      pick('header', named('cabecalho'), HEADER_LAYOUTS),
      slide('bannerHeight', 'Altura do banner', MAX_BANNER_HEIGHT, ' px', MIN_BANNER_HEIGHT),
      row('medals', 'Medalhas de nível', onOff(c.medals), () => custom((v) => ({ medals: !v.medals }))),
      ...(bannerFades(c) ? [] : [pick('bannerEdge', named('fim-banner'), BANNER_EDGES)])
    ],
    cores: [
      row('accent', named('cor'), c.accent === 'jogo' ? 'Do jogo favorito' : c.accent.startsWith('#') ? 'A tua cor' : nameOf(ACCENT_SWATCHES, c.accent), (dir) => custom((v) => ({ accent: cycle(accents, v.accent, dir) }))),
      row('tint', named('cor-arte'), nameOf(TINTS, c.tint), stepTint),
      pick('background', named('fundo'), PAGE_BACKGROUNDS.filter((b) => b.key !== 'imagem' || profile.backgroundUrl !== null)),
      ...(c.background === 'liso' ? [] : [slide('blur', 'Desfoque do fundo', MAX_PAGE_BLUR, ' px')]),
      pick('material', named('paineis'), CARD_MATERIALS, { help: 'O material do cabeçalho e das secções.' }),
      pick('corner', 'Cantos dos painéis', CARD_CORNERS)
    ],
    efeitos: [
      pick('outline', named('moldura'), [...OUTLINES, ...secretChoices((x) => (x.set.frame ? x.set.name : null))]),
      ...(softSrc(c.outline) ? [slide('outlineForce', 'Força da moldura', 100, '%', 20)] : []),
      pick('particles', named('particulas'), [...PARTICLES, ...secretChoices((x) => x.set.fx)], { help: 'Vivem no cartão e no cabeçalho.' }),
      ...(c.particles === 'nenhuma' ? [] : [pick('particlesAt', 'Onde há partículas', PARTICLES_AT)]),
      ...(c.particles === 'nenhuma' || secretSet(c.particles) ? [] : [
        pick('particlesTint', 'Cor das partículas', PARTICLES_TINTS), slide('particlesAmount', 'Quantidade de partículas', PARTICLES_MAX, '%', PARTICLES_MIN),
        slide('particlesSpeed', 'Velocidade das partículas', PARTICLES_MAX, '%', PARTICLES_MIN)
      ]),
      pick('entrance', named('abertura'), ENTRANCES, { help: 'O que os amigos veem ao abrir o teu perfil.' })
    ],
    disposicao: [
      row('layout', named('montagem'), nameOf(PROFILE_LAYOUTS, c.layout), () => custom((v) => (v.layout === 'blocos' ? { layout: 'agora' } : { layout: 'blocos', blocks: v.blocks ?? blocksFromSections(v.order, v.hidden) })),
        { help: 'Cada maneira guarda as suas escolhas. Os blocos montam-se no modo normal, em Editar perfil, Disposição.' }),
      ...(c.layout === 'blocos' ? [] : c.order).map((k) => row(`sec-${k}`, nameOf(PROFILE_SECTIONS, k), onOff(!c.hidden.includes(k)),
        () => custom((v) => ({ hidden: v.hidden.includes(k) ? v.hidden.filter((x) => x !== k) : [...v.hidden, k] }))))
    ],
    cartao: [
      row('cardStyle', named('cartao-versao'), nameOf(CARD_STYLES, c.cardStyle), () => { if (c.cardFree) custom((v) => ({ cardStyle: v.cardStyle === 'nova' ? 'classica' : 'nova' })) },
        { help: c.cardFree ? 'O cartão que os amigos veem ao passar o rato por ti. A Nova edita-se no modo normal.' : 'O cartão que os amigos veem ao passar o rato por ti. Faz primeiro a Nova no modo normal, em Editar perfil, Cartão.' }),
      // as que abrem com código só aparecem a quem já as abriu
      pick('cardScene', named('cartao-efeito'), CARD_SCENES.filter((s) => !s.code || mine.includes(s.key))),
      row('cardFrame', named('cartao-moldura'), nameOf(CARD_FRAMES, cardFrameOf(c)), (dir) => custom((v) => withCardFrame(v, cycle(keys(CARD_FRAMES), cardFrameOf(v), dir)))),
      pick('cardShine', named('cartao-brilho'), CARD_SHINES),
      pick('cardEntrance', named('cartao-entrada'), CARD_ENTRANCES)
    ],
    lista: [pick('plate', named('lista'), PLATES.filter((x) => x.key !== 'minha' || profile.plateUrl !== null))],
    pet: [
      row('pet', named('pet'), c.pet ? PETS[c.pet].name : 'Nenhum', (dir) => custom((v) => ({ pet: cycle([null, ...openPets(profile.pets)], v.pet, dir), petWear: {} })),
        { help: profile.pets.some((p) => !p.open) ? 'Vive no teu perfil. Os outros abrem com conquistas ou com um código.' : 'Vive no teu perfil.' }),
      ...(c.pet ? [row('petAt', 'Onde vive o pet', nameOf(PET_SPOTS, c.petAt), (dir) => custom((v) => ({ petAt: cycle(keys(PET_SPOTS), v.petAt, dir) })))] : []),
      ...(c.pet ? wearRows(c.pet) : [])
    ]
  }
  const rows: BpRow[] = [
    row('status', 'Estado', STATUS_NAME[d.status], (dir) => change('status', { status: cycle(PROFILE_STATUSES, latest.current.status, dir) }), { group: 'O teu estado', help: 'O que os teus amigos veem.' }),
    ...MENUS.flatMap((m) => menu(m.key, menus[m.key])),
    { id: 'mais', group: 'Mais', title: 'Nome, bio e imagens', help: 'Abre o perfil no modo normal; usa o ecrã tátil ou o rato.', press: onOpenProfile }
  ]
  const at = Math.min(cur, rows.length - 1)

  // com o desenho e não depois dele: um botão carregado logo a seguir já encontra as linhas certas
  useLayoutEffect(() => {
    actionRef.current = (a) => {
      if (a === 'back') onClose()
      else if (a === 'up') setCur(Math.max(0, at - 1))
      else if (a === 'down') setCur(Math.min(rows.length - 1, at + 1))
      else if (a === 'left') rows[at].step?.(-1)
      else if (a === 'right') rows[at].step?.(1)
      else if (a === 'confirm') rows[at].press()
      else if (a === 'prevTab' || a === 'nextTab') {
        const starts = rows.flatMap((r, i) => (r.group ? [i] : []))
        const to = a === 'nextTab' ? starts.find((i) => i > at) : starts.filter((i) => i < at).pop()
        if (to !== undefined) setCur(to)
      }
    }
    return () => { actionRef.current = null }
  })
  const focused = useRef<HTMLElement | null>(null)
  useEffect(() => { focused.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }) }, [at])

  const favorite = page?.playing?.game ?? page?.favorite ?? null
  const art = c.background === 'jogo' ? (favorite ? artOf(favorite) : null) : c.background === 'banner' ? sceneSrc(c.scene, 'b') ?? secrets.find((x) => secretKey(x.set.key) === c.scene)?.art.parado ?? bannerImage(d.banner) : c.background === 'imagem' ? profile.backgroundUrl : null
  const name = profile.name ?? 'Jogador'
  return (
    <ThemeContext.Provider value={t}>
      <style>{EDITOR_CSS + HEAD_CSS}</style>
      <BpRows
        title="Editar perfil" note={error ?? (groupHint ? `${groupHint} saltam de menu.` : undefined)} alert={error !== null} width={760} rows={rows} on={(i) => at === i}
        item={(i) => ({ onMouseEnter: () => setCur(i), ref: at === i ? (el) => { focused.current = el } : undefined })}
      />
      <div role="img" aria-label="Como fica o teu perfil" style={{ position: 'absolute', left: 920, top: 150, width: 904, height: 790, borderRadius: 32, overflow: 'hidden', background: t.bg, color: t.text, boxShadow: '0 30px 60px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.14)' }}>
        {art && <img src={art} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: `blur(${c.blur / 2}px)`, transform: 'scale(1.12)', opacity: 0.6 }} />}
        {/* o cabeçalho verdadeiro do perfil, à largura de uma janela e ampliado para se ler no sofá */}
        <div style={{ position: 'absolute', left: 20, top: 20, width: 786, transform: 'scale(1.1)', transformOrigin: '0 0', pointerEvents: 'none' }}>
          <Material kind={c.material} corner={c.corner}>
            <ProfileHead
              label="Cabeçalho do perfil" custom={c} name={name} title={d.title} titleEffect={d.titleEffect} level={profile.level}
              xpIntoLevel={profile.xpIntoLevel} xpForNext={profile.xpForNext} avatarUrl={profile.customAvatarUrl ?? profile.avatarUrl} emblem={d.emblem} tags={d.tags}
              banner={<Banner banner={d.banner} custom={c} />} actions={null} sheet={page && sheetOf(page, profile.stats.legendary, c.hidden)}
            >
              {page?.bio && <p style={{ margin: 0, fontSize: T(14), lineHeight: 1.45 }}>{page.bio}</p>}
            </ProfileHead>
            {c.layout === 'blocos' ? <div style={{ marginTop: 14 }}><BlockGrid blocks={c.blocks ?? []} facts={blockFacts} /></div> : <Sections custom={c} />}
          </Material>
        </div>
      </div>
    </ThemeContext.Provider>
  )
}

/** As secções ligadas, só com o nome, no lugar que ocupam no perfil. */
function Sections({ custom }: { custom: ProfileCustom }): JSX.Element {
  const t = useTheme()
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 12, marginTop: 14 }}>
      {sectionLayout(custom.order, custom.hidden).map(({ key, span, rows }) => (
        <div key={key} style={{ gridColumn: `span ${span}`, gridRow: rows && `span ${rows}`, padding: '14px 16px', borderRadius: rad(16), fontSize: T(14), fontWeight: 600, ...pane(t) }}>{nameOf(PROFILE_SECTIONS, key)}</div>
      ))}
    </div>
  )
}
