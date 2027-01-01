import '@fontsource/m-plus-1p/latin-400.css'
import '@fontsource/m-plus-1p/latin-ext-400.css'
import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import type { BigPictureSettings, GameCard, MusicTracks, Platform } from '../../../shared/api'
import { BP_THEMES } from '../../../shared/api'
import { glyphsFor, type PadGlyphs } from '../../../shared/gamepad'
import { GENERAL_ONLY, api, useData } from '../data'
import { useDevices } from '../devices'
import { withElsewhere } from '../elsewhere'
import { fmtAgo, fmtHours } from '../format'
import { actionLabel, launchChoices, mainPlatform, useLauncherOptional } from '../launch'
import { LiveCanvas } from '../cenas/LiveCanvas'
import { useNote } from '../components/GameNote'
import { canMove } from '../components/motion'
import { useMedia } from '../components/MusicIsland'
import { PLAY_ERRORS, useMusicLibrary } from '../components/Playlists'
import type { PadEvent } from '../gamepad'
import { openWindow } from './padWindow'
import { clipFrom } from '../origin'
import { PLATFORM_NAMES, PLATFORM_SHORT, RARITY } from '../theme'
import { BpDevices } from './BpDevices'
import { BpStores, useStoresScreen } from './BpStores'
import { BpProfileEditor } from './BpProfileEditor'
import { BP_THEME_NAMES, BpVersion, useBpSettings, type BpRow } from './BpSettings'
import { BOLSO_CSS } from './bolso/css'
import { Icon, IconDefs, MEDALS, type BoIcon } from './bolso/icons'
import { MONTHS, TINTS, sound, wave } from './bolso/wave'
import { Art, BP_CSS, PadGlyph, heroArt, plain, tileArt, useBattery, type BigPictureProps } from './pieces'

/**
 * Tema Bolso do Big Picture: menu em cruz, como nas consolas portáteis de 2005. As categorias andam na
 * horizontal, a lista de cada uma na vertical, e o cursor fica sempre no mesmo sítio. Tudo é desenhado numa
 * folha de 480×272. Na Steam Deck cresce até encher o ecrã, como numa portátil; num monitor ou numa TV isso
 * punha os ícones com um palmo, por isso cresce menos (FAR) e a folha ganha espaço à volta do menu.
 * Os ícones e os sons são próprios.
 */
const W = 480
const H = 272
/** onde fica a categoria escolhida e a entrada escolhida */
const X = 110
const CAT_Y = 70
const SEL_Y = 136
const catX = (d: number): number => (d < 0 ? X - 86 + (d + 1) * 79 : d > 0 ? X + 85 + (d - 1) * 80 : X)
/** quanto cresce num monitor; com a letra grande volta a encher o ecrã */
const FAR = 0.55
/** entradas desenhadas para cada lado da escolhida: uma biblioteca pode ter milhares */
const NEAR = 8
const ART_WAIT_MS = 700
const HINT_PRESSES = 6
const QUERY_MAX = 24
const FOUND_MAX = 5

export const FILTERS = ['Todos', 'Instalados', 'Por instalar'] as const
type CatKey = 'def' | 'taca' | 'eu' | 'mus' | 'jogo'
const CATS: { key: CatKey; name: string }[] = [
  { key: 'def', name: 'Definições' }, { key: 'taca', name: 'Conquistas' }, { key: 'eu', name: 'Perfil' }, { key: 'mus', name: 'Música' }, { key: 'jogo', name: 'Jogos' }
]
const GAMES = CATS.findIndex((c) => c.key === 'jogo')

interface Item {
  id: string
  title: string
  detail?: string
  icon?: BoIcon | 'medal'
  letter?: string
  tint?: string
  /** imagem de uma conquista ou de uma playlist */
  image?: string | null
  /** entrada de uma lista de jogos: a imagem dele no lugar do ícone */
  game?: GameCard
  /** o jogo cuja arte enche o ecrã, sem ser uma entrada de jogo */
  art?: GameCard
  /** abre esta pasta */
  folder?: string
  press?: () => void
}
interface Panel { at: number; options: string[]; colors?: string[]; pick: (i: number) => void; move?: (i: number) => void; undo?: () => void }
/** um valor que sobe e desce com a cruz */
interface Gauge { title: string; id: string }
interface Dialog { title: string; icon: BoIcon; text: string; options: string[]; at: number; pick?: (i: number) => void }
interface Search { q: string; row: number; col: number; found: number }
interface State {
  cat: number
  at: number[]
  /** pastas abertas, da mais de fora para a mais de dentro */
  deep: { key: string; at: number }[]
  filter: number
  panel: Panel | null
  gauge: Gauge | null
  dialog: Dialog | null
  search: Search | null
  presses: number
}

const KEYS: { id: string; label: string; row: number; col: number; wide?: boolean }[] = [
  ...[...'abcdefghijklmnopqrstuvwxyz0123456789'].map((k, i) => ({ id: k, label: k.toUpperCase(), row: Math.floor(i / 6), col: i % 6 })),
  { id: ' ', label: 'Espaço', row: 6, col: 0, wide: true }, { id: 'apagar', label: 'Apagar', row: 6, col: 2, wide: true }, { id: 'limpar', label: 'Limpar', row: 6, col: 4, wide: true }
]
const keyAt = (row: number, col: number): (typeof KEYS)[number] => KEYS.find((k) => k.row === row && (k.wide ? k.col === (col & ~1) : k.col === col)) ?? KEYS[0]

/** Os jogos que correspondem ao que se escreveu: primeiro os que começam por isso. */
export function findGames(games: GameCard[], query: string): GameCard[] {
  const q = plain(query.trim())
  if (!q) return games.slice(0, FOUND_MAX)
  const rank = (g: GameCard): number => { const n = plain(g.name); return n.startsWith(q) ? 0 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : 3 }
  return games.map((g) => ({ g, r: rank(g) })).filter((x) => x.r < 3).sort((a, b) => a.r - b.r).slice(0, FOUND_MAX).map((x) => x.g)
}

const passes = (g: GameCard, filter: number): boolean => filter === 0 || (filter === 1) === g.installed
const isGames = (key: string | undefined): boolean => !!key && (key === 'todos' || key === 'familia' || key.startsWith('loja:'))
const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`

/** k: quanto cresce a folha; left e top: onde começa o menu, que mantém o lugar que tem numa folha cheia */
function useWindow(zoom: number): { w: number; h: number; k: number; left: number; top: number; screen: { w: number; h: number } } {
  const read = (): { w: number; h: number } => ({ w: window.innerWidth || 1920, h: window.innerHeight || 1080 })
  const [screen, setScreen] = useState(read)
  useEffect(() => {
    const on = (): void => setScreen(read())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const k = Math.min(screen.w / W, screen.h / H) * zoom
  return { w: screen.w / k, h: screen.h / k, k, left: Math.round((Math.min(screen.w / k, W / zoom) - W) * (X / W)), top: (screen.h / k - H) / 2, screen }
}

function Clock({ battery }: { battery: { pct: number; charging: boolean } | null }): JSX.Element {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const h = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(h) }, [])
  const two = (n: number): string => String(n).padStart(2, '0')
  const bars = battery ? Math.max(1, Math.ceil(battery.pct / 34)) : 0
  return (
    <div className="bo-rel bo-t">
      <span>{`${now.getDate()}/${now.getMonth() + 1}  ${two(now.getHours())}:${two(now.getMinutes())}`}</span>
      {battery && (
        <svg viewBox="0 0 21 10" role="img" aria-label={`Bateria: ${battery.pct}%${battery.charging ? ', a carregar' : ''}`}>
          <path d="M3 .6h17.4v8.8H3zM.6 3H3v4H.6z" fill="none" stroke={battery.pct <= 15 && !battery.charging ? '#FF9A8A' : '#fff'} strokeWidth="1.1" />
          {[14.6, 9.6, 4.6].slice(0, bars).map((x) => <path key={x} d={`M${x} 2.2h4v5.6h-4z`} fill={battery.charging ? '#9BF0BE' : '#fff'} />)}
        </svg>
      )}
    </div>
  )
}

export function Bolso({ look, actionRef, padKind, padConnected, switchConfirm, deck = false, onExit, onOpenSettings = onExit, onOpenProfile = onExit, from = null, leaving = false }: BigPictureProps & { look: BigPictureSettings }): JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!canMove()) return
    root.current?.animate(from ? [{ clipPath: clipFrom(from) }, { clipPath: 'inset(0% 0% 0% 0% round 0px)' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 520, delay: 120, easing: 'cubic-bezier(.3,.75,.2,1)', fill: 'backwards' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const view = useWindow(deck || look.bigText ? 1 : FAR)
  const g = glyphsFor(padKind ?? 'xbox', switchConfirm, deck)
  const launcher = useLauncherOptional()
  // um PC de secretária diz que está sempre a 100% e ligado à corrente: não tem bateria para mostrar
  const power = useBattery(true)
  const battery = power && (deck || power.pct < 100 || !power.charging) ? power : null

  // ---- dados
  const home = useData((a) => a.getHome(), [], undefined, GENERAL_ONLY)
  const library = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  const page = useData((a) => a.getProfilePage(), [], undefined, GENERAL_ONLY)
  const session = useData((a) => a.getOverlay(), [])
  const behind = deck && session.data?.running ? session.data.game : null
  const { media, control } = useMedia(2000)
  const { lib } = useMusicLibrary()
  const devices = useDevices()
  const [linking, setLinking] = useState(false)
  const [editing, setEditing] = useState(false)
  const closeLinking = useCallback(() => setLinking(false), [])
  const inner = useRef<((a: PadEvent) => void) | null>(null)
  const shops = useStoresScreen(devices.view)
  const rows = useBpSettings(onOpenSettings, { view: devices.view, run: devices.run, open: () => setLinking(true) }, shops.show)

  // ---- estado: numa referência, para dois toques no mesmo fotograma partirem sempre do último
  const st = useRef<State>({ cat: GAMES, at: CATS.map((c) => (c.key === 'jogo' ? 1 : 0)), deep: [], filter: 0, panel: null, gauge: null, dialog: null, search: null, presses: 0 })
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const s = st.current
  const put = (p: Partial<State>): void => { Object.assign(st.current, p); draw() }
  const [bp, setBp] = useState(look)
  useEffect(() => setBp(look), [look])
  const save = (p: Partial<BigPictureSettings>): void => {
    setBp((v) => ({ ...v, ...p }))
    void api().setBigPictureSettings(p).then(setBp, () => setBp(look))
  }
  const quiet = useRef(!bp.sounds)
  quiet.current = !bp.sounds
  const play = (k: Parameters<typeof sound>[0]): void => { if (!quiet.current) sound(k) }

  const tint = useRef(0)
  const [trying, setTrying] = useState<number | null | undefined>(undefined)
  const month = trying === undefined ? bp.tint : trying
  tint.current = month ?? new Date().getMonth()
  const paint = useMemo(() => wave(() => tint.current), [])

  const games = useMemo(() => [...(library.data ?? [])].sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || a.name.localeCompare(b.name, 'pt')), [library.data])
  const recent = useMemo(() => {
    const r = home.data?.recentGames ?? []
    return withElsewhere(r.length > 0 ? r : games, home.data?.elsewhere ?? null, 6)
  }, [home.data, games])
  const stores = useMemo(() => {
    const n = new Map<Platform, number>()
    for (const x of games) for (const p of x.platforms) n.set(p, (n.get(p) ?? 0) + 1)
    return [...n].sort((a, b) => b[1] - a[1])
  }, [games])

  const top = s.deep[s.deep.length - 1]
  // o que só se lê ao entrar na pasta
  const openAch = top?.key.startsWith('conquistas:') ? Number(top.key.slice(11)) : null
  const ach = useData((a) => (openAch === null ? Promise.resolve(null) : a.getGame(openAch)), [openAch], undefined, GENERAL_ONLY)
  const listId = top?.key.startsWith('playlist:') ? top.key.slice(9) : null
  const [tracks, setTracks] = useState<{ id: string; r: MusicTracks } | null>(null)
  useEffect(() => {
    if (listId === null) return
    let on = true
    api().getPlaylistTracks(listId).then((r) => { if (on) setTracks({ id: listId, r }) }, () => { if (on) setTracks({ id: listId, r: { state: 'error', status: 0 } }) })
    return () => { on = false }
  }, [listId])

  // ---- listas
  const say = (text: string, options = ['OK'], pick?: (i: number) => void): void => {
    put({ dialog: { title: CATS[st.current.cat].name, icon: `cat-${CATS[st.current.cat].key}`, text, options, at: 0, pick } })
  }
  const gameDetail = (x: GameCard): string => {
    const p = mainPlatform(x)
    return [p ? PLATFORM_SHORT[p] : null, x.installed ? null : 'Por instalar', x.hoursPlayed > 0 ? fmtHours(x.hoursPlayed) : null, x.achievementsTotal > 0 ? `${x.achievementsUnlocked} de ${x.achievementsTotal} conquistas` : null].filter(Boolean).join(' · ')
  }
  const gameItem = (x: GameCard): Item => ({ id: `jogo:${x.id}`, title: x.name, detail: gameDetail(x), game: x })
  const empty = (title: string, detail?: string): Item[] => [{ id: 'vazio', title, detail, icon: 'all' }]
  const gamesIn = (key: string): GameCard[] => games.filter((x) => (key === 'todos' || (key === 'familia' ? x.family : x.platforms.includes(key.slice(5) as Platform))))
  const startMusic = (list: string | null, track: string | null): void => {
    void api().playMusic(list, track).then((r) => { if (r !== 'ok') say(PLAY_ERRORS[r]) }, () => say(PLAY_ERRORS.failed))
  }
  const setting = (r: BpRow): Item => ({
    id: `def:${r.id}`, title: r.title, detail: [r.value, r.help].filter(Boolean).join(' · '), icon: 'wr',
    press: r.step ? () => { play('open'); put({ gauge: { id: r.id, title: r.title } }) } : r.press
  })
  /** as linhas das Definições vêm por grupos: cada um é uma pasta */
  const groups = useMemo(() => {
    const out: { name: string; rows: BpRow[] }[] = []
    for (const r of rows) { if (r.group) out.push({ name: r.group, rows: [] }); out[out.length - 1]?.rows.push(r) }
    return out.filter((x) => x.name !== 'Big Picture')
  }, [rows])

  const listOf = (cat: number, key: string | undefined): Item[] => {
    if (key) {
      if (isGames(key)) {
        const l = gamesIn(key).filter((x) => passes(x, s.filter))
        if (l.length > 0) return l.map(gameItem)
        return empty(!library.data ? 'A carregar…' : s.filter === 1 ? 'Nenhum jogo instalado' : s.filter === 2 ? 'Está tudo instalado' : 'Ainda não há jogos')
      }
      if (key.startsWith('grupo:')) return (groups.find((x) => x.name === key.slice(6))?.rows ?? []).map(setting)
      if (key === 'recentes') return (home.data?.recentUnlocks ?? []).map((a) => ({ id: `c:${a.id}`, title: a.name, detail: `${a.gameName} · ${RARITY[a.rarityTier].label} · +${a.xp} XP`, icon: 'medal' as const, tint: MEDALS[a.rarityTier], image: a.iconUrl, press: () => say(`${a.name}\n${a.description ?? a.gameName}`) }))
      if (key === 'porjogo') return games.filter((x) => x.achievementsTotal > 0).map((x) => ({ ...gameItem(x), detail: `${x.achievementsUnlocked} de ${x.achievementsTotal} conquistas`, folder: `conquistas:${x.id}` }))
      if (key.startsWith('conquistas:')) {
        const gm = ach.data?.id === openAch ? ach.data : null
        if (!gm) return empty(ach.error ? 'Não foi possível ler as conquistas' : 'A carregar…')
        const all = [...gm.official, ...gm.app].sort((a, b) => (b.unlockedAt ?? 0) - (a.unlockedAt ?? 0) || (b.rarityPct ?? 0) - (a.rarityPct ?? 0))
        if (all.length === 0) return empty('Este jogo não tem conquistas')
        return all.map((a) => ({
          id: `c:${a.id}`, title: a.name, icon: 'medal' as const, tint: a.unlockedAt ? MEDALS[a.rarityTier] : '#5C6270', image: a.unlockedAt ? a.iconUrl : null,
          detail: a.unlockedAt ? `Desbloqueada ${fmtAgo(a.unlockedAt)} · +${a.xp} XP` : a.progress ? `Por desbloquear · ${a.progress.current} de ${a.progress.total}` : 'Por desbloquear',
          press: () => say(`${a.name}\n${a.description ?? RARITY[a.rarityTier].label}`)
        }))
      }
      if (key === 'vitrine') {
        const out: GameCard[] = []
        const add = (c: GameCard | null | undefined): void => { if (c && !out.some((x) => x.id === c.id)) out.push(c) }
        add(page.data?.favorite)
        for (const e of page.data?.showcase ?? []) if (e.kind === 'game') add(e.game)
        return out.length > 0 ? out.map(gameItem) : empty('A vitrine está vazia')
      }
      if (key.startsWith('playlist:')) {
        const list = lib?.state === 'ok' ? lib.playlists.find((p) => p.id === listId) : undefined
        if (tracks?.id !== listId) return empty('A carregar…')
        if (tracks.r.state !== 'ok') return empty('O Spotify não respondeu', 'Tenta outra vez daqui a pouco.')
        if (tracks.r.tracks.length === 0) return empty('Esta playlist está vazia')
        return tracks.r.tracks.map((t, i) => ({ id: `m:${i}`, title: t.name, detail: t.artist, icon: 'note' as const, press: () => startMusic(list?.uri ?? null, t.uri) }))
      }
      return []
    }
    switch (CATS[cat].key) {
      case 'def': return [
        { id: 'def:tema', title: 'Tema', detail: BP_THEME_NAMES[bp.theme], icon: 'wr', press: () => panel(BP_THEMES.map((t) => BP_THEME_NAMES[t]), BP_THEMES.indexOf(bp.theme), (i) => save({ theme: BP_THEMES[i] })) },
        {
          id: 'def:cor', title: 'Cor', detail: bp.tint === null ? 'Muda todos os meses' : MONTHS[bp.tint], icon: 'wr',
          press: () => panel(['Automática', ...MONTHS], bp.tint === null ? 0 : bp.tint + 1, (i) => { save({ tint: i === 0 ? null : i - 1 }); setTrying(undefined) }, {
            colors: [TINTS[new Date().getMonth()][0], ...TINTS.map((t) => t[0])], move: (i) => setTrying(i === 0 ? null : i - 1), undo: () => setTrying(undefined)
          })
        },
        { id: 'def:sons', title: 'Sons do menu', detail: bp.sounds ? 'Ligados' : 'Desligados', icon: 'wr', press: () => panel(['Ligados', 'Desligados'], bp.sounds ? 0 : 1, (i) => save({ sounds: i === 0 })) },
        ...groups.map((x): Item => ({ id: `grupo:${x.name}`, title: x.name, detail: count(x.rows.length, 'opção', 'opções'), icon: 'wr', folder: `grupo:${x.name}` }))
      ]
      case 'taca': {
        const un = home.data?.recentUnlocks.length ?? 0
        const p = home.data?.profile
        return [
          { id: 'recentes', title: 'Desbloqueadas há pouco', detail: un > 0 ? count(un, 'conquista', 'conquistas') : 'Ainda nenhuma', icon: 'medal', tint: MEDALS.lendaria, folder: un > 0 ? 'recentes' : undefined },
          { id: 'porjogo', title: 'Por jogo', detail: p ? `${count(p.stats.achievements, 'desbloqueada', 'desbloqueadas')} ao todo` : undefined, icon: 'all', folder: 'porjogo' }
        ]
      }
      case 'eu': {
        const p = home.data?.profile
        return [
          { id: 'eu', title: p?.name ?? 'Perfil', detail: p ? [`Nível ${p.level}`, p.title].filter(Boolean).join(' · ') : undefined, icon: 'man', image: p?.customAvatarUrl ?? p?.avatarUrl ?? null, press: () => { if (p) setEditing(true) } },
          { id: 'vitrine', title: 'Vitrine', detail: 'Os jogos que mostras no perfil', icon: 'all', folder: 'vitrine' }
        ]
      }
      case 'mus': return [
        media
          ? { id: 'tocar', title: media.title, detail: [media.artist, media.playing ? 'A tocar' : 'Em pausa'].filter(Boolean).join(' · '), icon: 'note', image: media.cover, press: () => control('toggle') }
          : { id: 'tocar', title: 'Nada a tocar', detail: 'Põe uma música a tocar neste aparelho.', icon: 'note' },
        ...(lib?.state === 'ok' ? lib.playlists.map((p): Item => ({ id: `playlist:${p.id}`, title: p.name, detail: p.tracks === null ? p.owner : count(p.tracks, 'música', 'músicas'), icon: 'card', letter: '♪', image: p.cover, folder: `playlist:${p.id}` })) : [])
      ]
      case 'jogo': {
        const last = recent[0]
        const other = last && home.data?.elsewhere?.game.id === last.id ? home.data.elsewhere.device : null
        const family = games.filter((x) => x.family).length
        return [
          { id: 'procurar', title: 'Procurar jogo', detail: 'Em todas as lojas', icon: 'lupa', press: () => { play('open'); put({ search: { q: '', row: 0, col: 0, found: -1 } }) } },
          last
            ? { id: 'ultimo', title: last.name, detail: `${other ? `Último jogo em ${other}` : 'Último jogo'} · ${gameDetail(last)}`, icon: 'disc', art: last }
            : { id: 'ultimo', title: library.data ? 'Ainda não há jogos' : 'A carregar…', detail: library.data ? 'Liga as tuas lojas em Definições › Lojas e contas.' : undefined, icon: 'disc' },
          { id: 'todos', title: 'Todos os jogos', detail: `${count(games.length, 'jogo', 'jogos')}, ${count(games.filter((x) => x.installed).length, 'instalado', 'instalados')}`, icon: 'all', folder: 'todos' },
          ...(family > 0 ? [{ id: 'familia', title: 'Partilhados pela família', detail: count(family, 'jogo', 'jogos'), icon: 'man' as const, folder: 'familia' }] : []),
          ...stores.map(([p, n]): Item => ({ id: `loja:${p}`, title: PLATFORM_NAMES[p], detail: count(n, 'jogo', 'jogos'), icon: 'card', letter: PLATFORM_SHORT[p].charAt(0), folder: `loja:${p}` }))
        ]
      }
    }
  }
  const list = (): Item[] => listOf(st.current.cat, st.current.deep[st.current.deep.length - 1]?.key)
  const index = (l: Item[]): number => { const v = st.current; const d = v.deep[v.deep.length - 1]; return Math.max(0, Math.min(l.length - 1, d ? d.at : v.at[v.cat])) }
  const goTo = (i: number): void => {
    const v = st.current
    if (v.deep.length > 0) put({ deep: v.deep.map((d, n) => (n === v.deep.length - 1 ? { ...d, at: i } : d)) })
    else put({ at: v.at.map((x, n) => (n === v.cat ? i : x)) })
  }

  // ---- o que cada escolha faz
  const panel = (options: string[], at: number, pick: (i: number) => void, more: Partial<Panel> = {}): void => { play('open'); put({ panel: { options, at, pick, ...more } }) }
  const enter = (key: string): void => { play('ok'); put({ deep: [...st.current.deep, { key, at: 0 }] }) }
  const start = (x: GameCard, platform?: Platform): void => { if (launcher) void launcher.start(x, x.installed ? 'play' : 'install', platform) }
  const setFilter = (n: number): void => {
    const v = st.current
    const kept = list()[index(list())]?.game?.id
    v.filter = (n + FILTERS.length) % FILTERS.length
    play('move')
    const l = gamesIn(v.deep[v.deep.length - 1].key).filter((x) => passes(x, v.filter))
    goTo(Math.max(0, l.findIndex((x) => x.id === kept)))
  }
  const openSearch = (): void => { play('open'); put({ search: { q: '', row: 0, col: 0, found: -1 } }) }
  const inGames = (): boolean => isGames(st.current.deep[st.current.deep.length - 1]?.key)
  const options = (): void => {
    const it = list()[index(list())]
    const x = it?.game ?? it?.art
    const acts: { label: string; run: () => void }[] = []
    if (x) {
      acts.push({ label: actionLabel(x), run: () => start(x) })
      if (x.achievementsTotal > 0 && !it.folder) acts.push({ label: 'Conquistas', run: () => enter(`conquistas:${x.id}`) })
      const where = launchChoices(x, x.installed ? 'play' : 'install')
      if (where.length > 1) acts.push({ label: 'Escolher a loja', run: () => panel(where.map((p) => PLATFORM_SHORT[p]), Math.max(0, where.indexOf(mainPlatform(x) as Platform)), (i) => start(x, where[i])) })
      acts.push({ label: 'Informações', run: () => say([x.name, gameDetail(x), x.lastPlayedAt ? `Jogado ${fmtAgo(x.lastPlayedAt)}` : 'Ainda não o jogaste'].join('\n')) })
    } else if (it?.id === 'tocar' && media) {
      acts.push({ label: media.playing ? 'Pausar' : 'Tocar', run: () => control('toggle') }, { label: 'Seguinte', run: () => control('next') }, { label: 'Anterior', run: () => control('previous') })
      if (media.volume !== undefined) acts.push({ label: 'Volume', run: () => put({ gauge: { id: 'volume-musica', title: 'Volume' } }) })
    }
    if (inGames()) acts.push({ label: 'Filtro', run: () => panel([...FILTERS], st.current.filter, setFilter) })
    if (CATS[st.current.cat].key === 'jogo') acts.push({ label: 'Procurar', run: openSearch })
    if (acts.length === 0) { if (it?.detail) acts.push({ label: 'Informações', run: () => say(`${it.title}\n${it.detail}`) }); else return }
    panel(acts.map((a) => a.label), 0, (i) => acts[i].run())
  }
  /** só pergunta uma vez se o Esc e o botão do menu vierem seguidos */
  const askExit = (): void => {
    play('open')
    if (behind) {
      say(`${behind.name} continua aberto.`, ['Voltar ao jogo', 'Fechar o Ourox', 'Cancelar'], (i) => {
        if (i === 0) api().returnToGame().then((ok) => { if (!ok) say('Não deu para voltar ao jogo.\nCarrega no botão STEAM e escolhe-o lá.') }, () => undefined)
        else if (i === 1) onExit()
      })
    } else say(deck ? 'Queres fechar o Ourox?' : 'Queres sair do Big Picture?', ['Sim', 'Não'], (i) => { if (i === 0) onExit() })
  }
  const choose = (): void => {
    const it = list()[index(list())]
    if (!it) return
    if (it.folder) enter(it.folder)
    else if (it.press) it.press()
    else if (it.game ?? it.art) { play('ok'); start((it.game ?? it.art) as GameCard) }
  }
  const found = (q: string): GameCard[] => findGames(games, q)
  const closeSearch = (): void => { play('back'); put({ search: null }) }
  const type = (id: string): void => {
    const f = st.current.search
    if (!f) return
    play('move')
    const q = id === 'apagar' ? f.q.slice(0, -1) : id === 'limpar' ? '' : f.q.length < QUERY_MAX && (id !== ' ' || f.q) ? f.q + id : f.q
    put({ search: { ...f, q, found: -1 } })
  }
  const openFound = (x: GameCard): void => {
    play('ok')
    put({ search: null, cat: GAMES, filter: 0, deep: [{ key: 'todos', at: Math.max(0, games.findIndex((y) => y.id === x.id)) }] })
  }
  const searchAct = (a: PadEvent, f: Search): void => {
    const res = found(f.q)
    if (a === 'back' || a === 'menu') return closeSearch()
    if (a === 'search') return type('apagar')
    if (f.found >= 0) {
      if (a === 'confirm') { const x = res[f.found]; if (x) openFound(x); return }
      if (a === 'left') { play('move'); return put({ search: { ...f, found: -1 } }) }
      const n = f.found + (a === 'up' ? -1 : a === 'down' ? 1 : 0)
      if (n !== f.found && res[n]) { play('move'); put({ search: { ...f, found: n } }) }
      return
    }
    if (a === 'confirm') return type(keyAt(f.row, f.col).id)
    const wide = f.row === 6
    const step = wide ? 2 : 1
    const col = wide ? f.col & ~1 : f.col
    let next = f
    if (a === 'up' && f.row > 0) next = { ...f, row: f.row - 1 }
    else if (a === 'down' && f.row < 6) next = { ...f, row: f.row + 1 }
    else if (a === 'left' && col > 0) next = { ...f, col: col - step }
    else if (a === 'right') next = col + step > 5 ? { ...f, found: res.length > 0 ? 0 : -1 } : { ...f, col: col + step }
    if (next !== f && (next.found !== f.found || next.row !== f.row || next.col !== f.col)) { play('move'); put({ search: next }) }
  }
  const gaugeOf = (x: Gauge): { value: string; step: (d: -1 | 1) => void } | null => {
    if (x.id === 'volume-musica') return media?.volume === undefined ? null : { value: `${media.volume}%`, step: (d) => control({ volume: Math.min(100, Math.max(0, Math.round((media.volume ?? 0) + d * 5))) }) }
    const r = rows.find((y) => y.id === x.id)
    return r?.step ? { value: r.value ?? '', step: r.step } : null
  }

  /** está aberta uma janela por cima (editor, aparelhos, lojas): o Esc é dela */
  const inside = useRef(false)
  inside.current = !!shops.open || linking || editing

  const act = (a: PadEvent): void => {
    const v = st.current
    v.presses++
    if (shops.open || linking || editing) { inner.current?.(a); return }
    if (v.dialog) {
      const d = v.dialog
      if (a === 'left' || a === 'right') { const n = d.at + (a === 'left' ? -1 : 1); if (d.options[n]) { play('move'); put({ dialog: { ...d, at: n } }) } } else if (a === 'confirm') { play('ok'); put({ dialog: null }); d.pick?.(d.at) } else if (a === 'back' || a === 'menu') { play('back'); put({ dialog: null }) }
      return
    }
    if (v.gauge) {
      if (a === 'up' || a === 'right') { play('move'); gaugeOf(v.gauge)?.step(1) } else if (a === 'down' || a === 'left') { play('move'); gaugeOf(v.gauge)?.step(-1) } else if (a === 'confirm' || a === 'back' || a === 'menu') { play('back'); put({ gauge: null }) }
      return
    }
    if (v.panel) {
      const p = v.panel
      if (a === 'up' || a === 'down') { const n = p.at + (a === 'up' ? -1 : 1); if (p.options[n] !== undefined) { play('move'); p.move?.(n); put({ panel: { ...p, at: n } }) } } else if (a === 'confirm') { play('ok'); put({ panel: null }); p.pick(p.at) } else if (a === 'back' || a === 'option' || a === 'menu' || a === 'left') { play('back'); p.undo?.(); put({ panel: null }) }
      return
    }
    if (v.search) { searchAct(a, v.search); return }
    const l = list()
    const i = index(l)
    switch (a) {
      case 'up': case 'down': { const n = i + (a === 'up' ? -1 : 1); if (l[n]) { play('move'); goTo(n) } else draw(); break }
      case 'pageUp': case 'pageDown': { const n = Math.max(0, Math.min(l.length - 1, i + (a === 'pageUp' ? -10 : 10))); if (n !== i) { play('move'); goTo(n) } break }
      case 'left': case 'back':
        if (v.deep.length > 0) { play('back'); put({ deep: v.deep.slice(0, -1) }) } else if (a === 'left') goCat(v.cat - 1)
        else draw()
        break
      case 'right': if (v.deep.length === 0) goCat(v.cat + 1); break
      case 'prevTab': case 'nextTab': { const d = a === 'prevTab' ? -1 : 1; if (inGames()) setFilter(v.filter + d); else if (v.deep.length === 0) goCat(v.cat + d); break }
      case 'confirm': choose(); draw(); break
      case 'option': options(); break
      case 'search': openSearch(); break
      case 'menu': case 'view+menu': askExit(); break
      default: draw()
    }
  }
  const goCat = (n: number): void => { if (CATS[n]) { play('move'); put({ cat: n }) } }

  const latest = useRef(act)
  latest.current = act
  useLayoutEffect(() => {
    actionRef.current = (a) => { setPointer(false); latest.current(a) }
    return () => { actionRef.current = null }
  }, [actionRef])

  // teclado: setas, Enter e Esc; na pesquisa escreve-se logo
  const typing = useRef(type)
  typing.current = type
  useEffect(() => {
    const map: Record<string, PadEvent> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'confirm', Backspace: 'back', PageUp: 'pageUp', PageDown: 'pageDown', t: 'option', p: 'search', f: 'nextTab' }
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || openWindow()) return
      const el = document.activeElement
      if (el && el !== document.body && !root.current?.contains(el)) { if (e.key === 'Escape' && !e.repeat) latest.current('back'); return }
      const v = st.current
      if (v.search && !v.dialog) {
        const k = e.key === 'Backspace' ? 'apagar' : e.key.length === 1 ? plain(e.key) : ''
        if (k === 'apagar' || /^[a-z0-9 ]$/.test(k)) { e.preventDefault(); typing.current(k); return }
      }
      if (e.key === 'Escape') {
        if (e.repeat) return
        e.preventDefault()
        const root0 = !inside.current && v.deep.length === 0 && !v.dialog && !v.panel && !v.gauge && !v.search
        // na Deck o Esc pode vir de um botão da Steam: não pergunta se sai
        if (!root0) latest.current('back')
        else if (!deck) latest.current('menu')
        return
      }
      const a = map[e.key.length === 1 ? e.key.toLowerCase() : e.key]
      if (!a || (e.repeat && !/^(up|down|left|right|page)/.test(a))) return
      e.preventDefault()
      latest.current(a)
    }
    // na captura: antes de a janela aberta ouvir o Esc e desaparecer
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [deck])

  // o comando foi desligado a meio
  const was = useRef(padConnected)
  useEffect(() => {
    if (was.current && !padConnected && !deck) say('Comando desligado.\nVoltar ao modo normal?', ['Voltar', 'Ficar'], (i) => { if (i === 0) onExit() })
    was.current = padConnected
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [padConnected])

  const [pointer, setPointer] = useState(false)
  const hide = useRef(0)
  useEffect(() => () => window.clearTimeout(hide.current), [])
  const lastWheel = useRef(0)

  // ---- desenho
  const l = list()
  const i = index(l)
  const cur = l[i]
  const shot = cur?.game ?? cur?.art ?? null
  const note = useNote(shot?.id ?? null)
  const [art, setArt] = useState<GameCard | null>(null)
  const shotKey = shot ? `${shot.id}:${heroArt(shot)}` : ''
  const shotRef = useRef(shot)
  shotRef.current = shot
  useEffect(() => {
    if (!shotKey) { setArt(null); return }
    const t = window.setTimeout(() => setArt(shotRef.current), ART_WAIT_MS)
    return () => window.clearTimeout(t)
  }, [shotKey])
  const covered = !!shot && art?.id === shot.id
  const lastArt = useRef<GameCard | null>(null)
  if (art) lastArt.current = art
  const modal = !!(s.dialog || s.search)
  const deepNow = s.deep.length > 0
  const pictures = !!cur?.game
  const press = (n: number): void => { if (s.panel || s.gauge) { act('back'); return } if (n === i) act('confirm'); else { play('move'); goTo(n) } }
  const y = (d: number): number => (d === 0 ? SEL_Y : pictures ? SEL_Y + Math.sign(d) * (70 + (Math.abs(d) - 1) * 44) : d > 0 ? SEL_Y + d * 65 : 10 + (d + 1) * 65)
  const gauge = s.gauge && gaugeOf(s.gauge)
  const side = s.panel ?? null
  const rowTop = (n: number, total: number): number => Math.max(6, Math.min(view.top + 117, view.h - 6 - total * 20)) + n * 20
  const results = s.search ? found(s.search.q) : []
  const big = Math.min(view.screen.w / 1920, view.screen.h / 1080)
  const profile = home.data?.profile ?? null

  return (
    <>
      <div
        ref={root} data-testid="big-picture" data-letra={look.bigText ? 'grande' : undefined} role="application" aria-label="Big Picture" className={`bo ${leaving ? 'bp-leaving ' : ''}${pointer ? '' : 'bp-hide-cursor'}`}
        onMouseMove={() => { if (!pointer) setPointer(true); window.clearTimeout(hide.current); hide.current = window.setTimeout(() => setPointer(false), 3000) }}
        onContextMenu={(e) => { e.preventDefault(); act('back') }}
        onWheel={(e) => { const n = Date.now(); if (n - lastWheel.current < 90 || Math.abs(e.deltaY) < 4) return; lastWheel.current = n; act(e.deltaY > 0 ? 'down' : 'up') }}
      >
        <style>{BP_CSS + BOLSO_CSS}</style>
        <IconDefs />
        <div className="bo-onda" aria-hidden="true" style={{ height: (960 * view.screen.h) / view.screen.w, transform: `scale(${view.screen.w / 960})` }}><LiveCanvas draw={paint} fps={30} /></div>
        <div className={`bo-arte${covered && !modal ? ' on' : ''}`} aria-hidden="true">{lastArt.current && <Art key={lastArt.current.id} src={heroArt(lastArt.current)} id={lastArt.current.id} appId={lastArt.current.steamAppId} kind="hero" />}</div>

        <div className="bo-s" style={{ width: view.w, height: view.h, transform: `scale(${view.k})` }}>
          <div className={`bo-menu${modal ? ' off' : ''}`} style={{ left: view.left, top: view.top, clipPath: side || gauge ? `inset(-${H}px 160px -${H * 2}px -${view.left}px)` : undefined }}>
            {CATS.map((c, n) => {
              const d = n - s.cat
              const on = d === 0
              const x = deepNow ? (on ? 6 : d < 0 ? -90 - view.left : view.w + 80) : catX(d)
              return (
                <button key={c.key} type="button" tabIndex={-1} className={`bo-c${on && !deepNow ? ' on' : ''}`} aria-label={c.name} aria-current={on ? 'page' : undefined}
                  onClick={() => { if (side || gauge) act('back'); else if (deepNow) act('back'); else goCat(n) }}
                  style={{ transform: `translate(${x}px,${CAT_Y}px) scale(${on ? 1 : 0.84})`, opacity: deepNow ? (on ? 1 : 0) : on ? 1 : 0.72 }}>
                  <Icon name={`cat-${c.key}`} /><span className="bo-t">{c.name}</span>
                </button>
              )
            })}
            <div key={`${s.cat}/${s.deep.map((d) => d.key).join('/')}`}>
              {l.slice(Math.max(0, i - NEAR), i + NEAR + 1).map((it) => {
                const n = l.indexOf(it)
                const d = n - i
                const left = it.game ? 82 : 32
                return (
                  <button key={it.id} type="button" tabIndex={-1} className={`bo-i${d === 0 ? ' on' : ''}${it.game ? ' jogo' : ''}`} aria-label={it.title} aria-current={d === 0 || undefined} onClick={() => press(n)}
                    style={{ transform: `translate(${X}px,${y(d)}px)` }}>
                    {it.game
                      ? <span className="bo-p foto"><Art src={tileArt(it.game)} id={it.game.id} appId={d === 0 ? it.game.steamAppId : null} /></span>
                      : it.image
                        ? <span className="bo-p icone"><img src={it.image} alt="" /></span>
                        : <span className="bo-p"><Icon name={it.icon ?? 'all'} letter={it.letter} tint={it.tint} /></span>}
                    <span className="bo-x bo-t" style={{ left, width: (view.w - view.left - X - left - 3) / 1.17 }}><b>{it.title}</b>{it.detail && <small>{it.detail}</small>}{d === 0 && note && <small data-testid="game-note">Onde ficaste · {note.text}</small>}</span>
                  </button>
                )
              })}
            </div>
            {deepNow && <span className="bo-seta" aria-hidden="true" style={{ position: 'absolute', left: pictures ? 26 : 60, top: SEL_Y - 5 }} />}
          </div>

          {!side && !gauge && !modal && <Clock battery={battery} />}
          {!side && !gauge && !modal && inGames() && (
            <div className="bo-filtro bo-t" role="group" aria-label="Filtro">
              <button type="button" tabIndex={-1} aria-label="Filtro anterior" onClick={() => setFilter(s.filter - 1)}>{padConnected ? g.lb : '‹'}</button>
              <span role="status">{`${FILTERS[s.filter]} (${l.filter((x) => x.game).length})`}</span>
              <button type="button" tabIndex={-1} aria-label="Filtro seguinte" onClick={() => setFilter(s.filter + 1)}>{padConnected ? g.rb : '›'}</button>
            </div>
          )}

          <div className={`bo-op${side || gauge ? ' on' : ''}${covered ? ' arte' : ''}`} role="menu" aria-label="Opções" aria-hidden={side || gauge ? undefined : true}>
            {side?.options.map((o, n) => (
              <button key={o} type="button" tabIndex={-1} role="menuitem" className={n === side.at ? 'on' : ''} aria-current={n === side.at || undefined} style={{ top: rowTop(n, side.options.length) }}
                onClick={() => { side.move?.(n); put({ panel: { ...side, at: n } }); act('confirm') }}>
                {side.colors && <i style={{ background: side.colors[n] }} />}{o}
              </button>
            ))}
            {gauge && (<>
              <button type="button" tabIndex={-1} aria-label="Valor seguinte" style={{ top: view.top + 97 }} onClick={() => act('up')}>▲</button>
              <button type="button" tabIndex={-1} className="on" role="status" style={{ top: view.top + 117 }} onClick={() => act('confirm')}>{gauge.value}</button>
              <button type="button" tabIndex={-1} aria-label="Valor anterior" style={{ top: view.top + 137 }} onClick={() => act('down')}>▼</button>
            </>)}
          </div>

          {s.dialog && (
            <div className="bo-j" role="dialog" aria-label={s.dialog.text.split('\n')[0]}>
              <h2 className="bo-t"><Icon name={s.dialog.icon} /><span>{s.dialog.title}</span></h2>
              <hr style={{ top: view.top + 70 }} /><hr style={{ top: view.top + 193 }} />
              <p className="txt bo-t" style={{ top: view.top + 132, whiteSpace: 'pre-line' }}>{s.dialog.text}</p>
              <nav style={{ top: view.top + 204 }}>
                {s.dialog.options.map((o, n) => <button key={o} type="button" tabIndex={-1} className={`bo-t${n === s.dialog?.at ? ' on' : ''}`} aria-current={n === s.dialog?.at || undefined} onClick={() => { put({ dialog: { ...(s.dialog as Dialog), at: n } }); act('confirm') }}>{o}</button>)}
              </nav>
            </div>
          )}

          {s.search && (
            <div className="bo-j" role="dialog" aria-label="Procurar jogo">
              <h2 className="bo-t"><Icon name="lupa" /><span>Procurar jogo</span></h2>
              <div className="bo-pr" style={{ top: view.top }}>
                <div className="bo-q bo-t" role="status">{s.search.q.toUpperCase()}<u />{!s.search.q && <em>Escreve o nome do jogo</em>}</div>
                <hr style={{ top: 44 }} /><hr style={{ top: 227 }} />
                <div className="bo-kb">
                  {KEYS.map((k) => {
                    const on = s.search !== null && s.search.found < 0 && keyAt(s.search.row, s.search.col).id === k.id
                    return <button key={k.id} type="button" tabIndex={-1} className={`${k.wide ? 'w' : ''}${on ? ' on' : ''}`} aria-current={on || undefined} style={{ left: 24 + k.col * 32, top: 51 + k.row * 25 }}
                      onClick={() => { put({ search: { ...(st.current.search as Search), row: k.row, col: k.col } }); type(k.id) }}>{k.label}</button>
                  })}
                </div>
                <div className="bo-rs">
                  {results.map((x, n) => (
                    <button key={x.id} type="button" tabIndex={-1} className={n === s.search?.found ? 'on' : ''} aria-current={n === s.search?.found || undefined} style={{ top: 50 + n * 35 }} onClick={() => openFound(x)}>
                      <span className="foto"><Art src={tileArt(x)} id={x.id} /></span>
                      <span><b>{x.name}</b><small>{[mainPlatform(x) ? PLATFORM_SHORT[mainPlatform(x) as Platform] : null, x.installed ? 'Instalado' : 'Por instalar'].filter(Boolean).join(' · ')}</small></span>
                    </button>
                  ))}
                  {results.length === 0 && <p className="bo-t">Nenhum jogo com esse nome.</p>}
                </div>
              </div>
            </div>
          )}

          {modal
            ? <div className="bo-leg bo-t"><Hint g={g} pad={padConnected} which="confirm" keyName="Enter" label="Escolher" />{s.search && padConnected && <Hint g={g} pad which="search" keyName="" label="Apagar" />}<Hint g={g} pad={padConnected} which="back" keyName="Esc" label="Voltar" /></div>
            : <><BpVersion style={{ position: 'absolute', left: 8, bottom: 6, zIndex: 9, fontSize: 11 }} /><div className="bo-leg menu bo-t" data-testid="bo-legenda" style={{ opacity: s.presses < HINT_PRESSES && !side && !gauge ? 1 : 0 }}><Hint g={g} pad={padConnected} which="option" keyName="T" label="Opções" /><Hint g={g} pad={padConnected} which="search" keyName="P" label="Procurar" /><Hint g={g} pad={padConnected} which="menu" keyName="Esc" label="Sair" /></div></>}
        </div>
      </div>

      {/* o editor do perfil e a ligação a outro aparelho são os mesmos do tema do Ourox, desenhados a 1920 */}
      {(shops.open || (editing && profile) || (linking && devices.view)) && (
        <div className="bo-grande" data-letra={look.bigText ? 'grande' : undefined}><div style={{ height: view.screen.h / big, transform: `translateX(${(view.screen.w - 1920 * big) / 2}px) scale(${big})` }}>
          {editing && profile && <BpProfileEditor profile={profile} page={page.data} actionRef={inner} groupHint={padConnected ? `${g.lb} e ${g.rb}` : null} onClose={() => setEditing(false)} onOpenProfile={onOpenProfile} />}
          {shops.open && <div style={{ position: 'absolute', left: -2000, right: -2000, top: 0, bottom: 0, background: '#0C0D11' }} />}
          {shops.open && <BpStores key={shops.open} start={shops.open} g={g} pad={padConnected} deck={deck} canLink={!!devices.view?.available && !devices.view.linked} actionRef={inner} onPc={() => { shops.close(); setLinking(true) }} onClose={shops.close} />}
          {linking && devices.view && <BpDevices view={devices.view} busy={devices.busy} run={devices.run} deck={deck} actionRef={inner} onClose={closeLinking} />}
        </div></div>
      )}
    </>
  )
}

function Hint({ g, pad, which, keyName, label }: { g: PadGlyphs; pad: boolean; which: 'confirm' | 'back' | 'option' | 'search' | 'menu'; keyName: string; label: string }): JSX.Element {
  return <span>{pad ? <PadGlyph g={g} which={which} size={13} /> : <kbd>{keyName}</kbd>}{label}</span>
}
