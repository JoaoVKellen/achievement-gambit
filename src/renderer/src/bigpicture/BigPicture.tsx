import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as ReactMouseEvent, type MutableRefObject, type ReactNode } from 'react'
import type { AchievementView, GameCard, OverlayView, PadKind } from '../../../shared/api'
import { glyphsFor, moveInGrid, type PadGlyphs, type SwitchConfirm } from '../../../shared/gamepad'
import { GENERAL_ONLY, api, useData } from '../data'
import { useDevices } from '../devices'
import { fmtAgo, fmtDuration, fmtHours, fmtNum, fmtPct } from '../format'
import { Slider, canMove, useFade } from '../components/motion'
import { clipFrom, type OriginRect } from '../origin'
import { actionLabel, mainPlatform, useLauncherOptional } from '../launch'
import { NoteLine } from '../components/GameNote'
import { Cover, Eq, useMedia } from '../components/MusicIsland'
import { PLATFORM_NAMES, RARITY, solidFor, useTheme } from '../theme'
import { FONT_STACKS, useAppStyle, useSkin } from '../appStyle'
import { isConsole, isPalco, optsOf, type PalcoKey } from '../../../shared/appStyle'
import { Backdrop as ThemeBackdrop } from '../components/Backdrop'
import { Wallpaper, useWallpaper } from '../components/Wallpaper'
import { ConsoleHome } from '../consolas/ConsoleHome'
import { withElsewhere } from '../elsewhere'
import type { PadEvent } from '../gamepad'
import { openWindow } from './padWindow'
import { BpProfileEditor } from './BpProfileEditor'
import { BpDevices } from './BpDevices'
import { BpStores, useStoresScreen } from './BpStores'
import { BpSettings, BpVersion, useBpSettings } from './BpSettings'
import { Bolso } from './Bolso'
import { KEYS, moveKey, typeKey } from '../palcos/palco'
import { PALCO_CSS } from '../palcos/css'
import { PalcoBpGame, PalcoBpHome, PalcoBpLibrary, PalcoLegend, PalcoStage, PalcoTop, homeItems, libCols } from '../palcos/PalcoBp'
import { PalcoBackdrop, colorAt, palcoVars } from '../palcos/parts'
import { Art, BP_CSS, T, PadGlyph, heroArt, pctOf, plain, tileArt, useBattery, type BigPictureProps } from './pieces'

/**
 * Modo Big Picture (0.12.0, proposta v8 do canvas): ecrã inteiro para a TV, tudo pelo comando.
 * Desenhado a 1920×1080 e escalado à janela; num ecrã mais alto (16:10 da Steam Deck) o palco cresce para baixo. Um só elemento em foco de cada vez (cresce, ganha
 * sombra e reflexo), a arte do jogo em foco enche o fundo, separadores numa pílula de vidro e um
 * Centro de controlo por cima. O rato também funciona: passar por cima foca, clicar seleciona e o
 * botão direito volta atrás.
 */

const W = 1920
const H = 1080
/** mais alto do que 4:3 já não cresce */
const MAX_H = 1440
const TABS = ['Início', 'Biblioteca', 'Conquistas', 'Perfil', 'Definições'] as const
const PROFILE_TAB = 3
const SETTINGS_TAB = 4
const LIB_COLS = 4
const BP_WAIT_MS = 120
/** entrada (com a espera pelo ecrã inteiro) e saída */
export const BP_IN_MS = 640
export const BP_OUT_MS = 300
const ACH_COLS = 3
/** faixa dos separadores, faixa da legenda e escala do Início dos temas de consola (feito para uma janela de 1280) */
const BP_TOP = 136
const BP_FOOT = 96
const BP_ZOOM = 1.45

function focusLook(on: boolean): CSSProperties {
  return {
    transform: on ? 'scale(1.1) translateY(-6px)' : 'scale(1)',
    boxShadow: on ? '0 34px 60px rgba(0,0,0,0.6), 0 0 0 3px var(--bp-foco,rgba(255,255,255,0.7))' : '0 10px 24px rgba(0,0,0,0.35)',
    opacity: on ? 1 : 0.82,
    zIndex: on ? 2 : 1
  }
}

function Shoulder({ label }: { label: string }): JSX.Element {
  return <span aria-hidden="true" style={{ minWidth: 44, height: 30, padding: '0 8px', boxSizing: 'border-box', borderRadius: 9, border: '2px solid rgba(255,255,255,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: T(14), fontWeight: 800, color: 'rgba(255,255,255,0.8)' }}>{label}</span>
}

const BG_FADE_MS = 800
/** o teclado da pesquisa abre na tecla Q */
const FIRST_KEY = KEYS.findIndex((k) => k.id === 'q')
const PALCO_FONT = { prisma: 'prisma', cinema: 'encaixe', conves: 'conves' } as const

/** Fundo do Big Picture: a arte do jogo em foco aparece por cima da anterior, nítida ou desfocada. */
function Backdrop({ src, id, appId, sharp }: { src: string | null; id: number | null; appId: number | null; sharp: boolean }): JSX.Element {
  const { shown, under } = useFade(src, BG_FADE_MS)
  const look = { position: 'absolute', inset: 0, filter: sharp ? 'none' : 'blur(50px) saturate(150%)', transform: sharp ? 'none' : 'scale(1.15)' } as const
  return (
    <>
      {under && <div key={under} data-testid="bp-bg-old" style={look}><Art src={under} id={0} /></div>}
      {id !== null && <div key={src ?? 'none'} data-testid="bp-bg" className="bp-bg" style={{ ...look, opacity: shown ? 1 : 0 }}><Art src={src} id={id} appId={sharp ? appId : null} kind="hero" /></div>}
    </>
  )
}

/** Escala o palco para caber na janela (TV a 4K, monitor, janela pequena) e dá-lhe a altura do ecrã. */
export function stageFor(width: number, height: number): { scale: number; h: number } {
  const h = width > 0 && height > 0 ? Math.min(MAX_H, Math.max(H, Math.round((W * height) / width))) : H
  return { scale: Math.min(width / W, height / h) || 1, h }
}

function useStage(): { scale: number; h: number } {
  const [stage, setStage] = useState(() => stageFor(window.innerWidth, window.innerHeight))
  useEffect(() => {
    const on = (): void => setStage(stageFor(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return stage
}

type Zone = 'tabs' | 'content'

/** sem comando, o teclado faz o mesmo que ele */
const KEY_ACTIONS: Record<string, PadEvent> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'confirm', Backspace: 'back', PageUp: 'pageUp', PageDown: 'pageDown' }
/** onde as teclas são de quem está a escrever ou a mexer num valor */
const FIELDS = 'input, textarea, select, [contenteditable="true"], [role="slider"]'

/** O Big Picture no tema escolhido em Definições › Big Picture. */
export function BigPicture(props: BigPictureProps): JSX.Element | null {
  const { data, error } = useData((a) => a.getSettings(), [], 'settings', GENERAL_ONLY)
  // sem isto, quem usa outro tema via o do Ourox a piscar ao abrir na Steam Deck
  if (!data && !error) return <div data-testid="big-picture" style={{ position: 'fixed', inset: 0, background: '#050506', zIndex: 50 }} />
  const bp = data?.bigPicture
  if (bp?.theme === 'bolso') return <Bolso {...props} look={bp} />
  return <OuroxBigPicture {...props} bigText={bp?.bigText} palco={isPalco(bp?.theme) ? bp.theme : null} color={bp?.color} />
}

function OuroxBigPicture({ actionRef, padKind, padConnected, switchConfirm, solid, deck = false, onExit, onOpenSettings = onExit, onOpenProfile = onExit, from = null, leaving = false, bigText = false, palco = null, color = 0 }: BigPictureProps & {
  bigText?: boolean
  /** Cristal, Cinema ou Convés: outro Início, outra Biblioteca, outra página do jogo e outra barra; o resto é igual */
  palco?: PalcoKey | null
  color?: number
}): JSX.Element {
  const root = useRef<HTMLDivElement>(null)
  // entra a crescer da arte que estava à vista; espera um instante, porque a janela passa a ecrã inteiro ao mesmo tempo
  useLayoutEffect(() => {
    if (!canMove()) return
    root.current?.animate(
      from ? [{ clipPath: clipFrom(from) }, { clipPath: 'inset(0% 0% 0% 0% round 0px)' }] : [{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: BP_IN_MS - BP_WAIT_MS, delay: BP_WAIT_MS, easing: 'cubic-bezier(.3,.75,.2,1)', fill: 'backwards' }
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const { scale, h } = useStage()
  const g = glyphsFor(padKind ?? 'xbox', switchConfirm, deck)
  const launcher = useLauncherOptional()

  const home = useData((a) => a.getHome(), [], undefined, GENERAL_ONLY)
  const library = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  const page = useData((a) => a.getProfilePage(), [], undefined, GENERAL_ONLY)

  const [tab, setTab] = useState(0)
  const [zone, setZone] = useState<Zone>('content')
  const [idx, setIdx] = useState<number[]>([0, 0, 0, 0, 0])
  /** 0: todos, 1: instalados, 2: por instalar (só nos palcos) */
  const [libFilter, setLibFilter] = useState(0)
  const installedOnly = libFilter === 1
  /** a tecla escolhida no teclado do ecrã; null com ele fechado */
  const [keyboard, setKeyboard] = useState<number | null>(null)
  const achList = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const [gameId, setGameId] = useState<number | null>(null)
  const [gameBtn, setGameBtn] = useState(0)
  /** a editar o perfil: o editor recebe os botões do comando */
  const [editing, setEditing] = useState(false)
  const editorAction = useRef<((a: PadEvent) => void) | null>(null)
  const [cc, setCc] = useState(false)
  const [ccIdx, setCcIdx] = useState(0)
  const [pointer, setPointer] = useState(false)
  const [padGone, setPadGone] = useState(false)
  const pointerTimer = useRef(0)

  const allGames = useMemo(() => {
    const list = [...(library.data ?? [])]
    list.sort((a, b) => (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || a.name.localeCompare(b.name, 'pt'))
    return list
  }, [library.data])
  const recent = useMemo(() => {
    const r = home.data?.recentGames ?? []
    if (!palco) return withElsewhere(r.length > 0 ? r : allGames, home.data?.elsewhere ?? null, 6)
    const more = allGames.filter((x) => x.lastPlayedAt !== null && !r.some((y) => y.id === x.id))
    return withElsewhere(r.length > 0 ? [...r, ...more] : allGames, home.data?.elsewhere ?? null, 9)
  }, [home.data, allGames, palco])
  // só depois de os jogos chegarem: senão, no Cristal o foco começava na Biblioteca e saltava
  const homeReady = home.data !== null || home.error || allGames.length > 0
  const items = useMemo(() => (palco && homeReady ? homeItems(palco, recent) : []), [palco, recent, homeReady])
  const libList = useMemo(() => {
    const q = plain(query.trim())
    return allGames.filter((x) => (libFilter === 0 || (libFilter === 1) === x.installed) && (q === '' || plain(x.name).includes(q)))
  }, [allGames, libFilter, query])
  const unlocks = useMemo(() => (home.data?.recentUnlocks ?? []).slice(0, 6), [home.data])
  const showcase = useMemo(() => {
    const out: GameCard[] = []
    const add = (c: GameCard | null | undefined): void => { if (c && !out.some((x) => x.id === c.id)) out.push(c) }
    add(page.data?.favorite)
    for (const e of page.data?.showcase ?? []) if (e.kind === 'game') add(e.game)
    for (const c of recent) if (out.length < 3) add(c)
    return out.slice(0, 3)
  }, [page.data, recent])

  const devices = useDevices()
  /** ligar ou desligar outro aparelho: a janela recebe os botões do comando */
  const [linking, setLinking] = useState(false)
  const linkAction = useRef<((a: PadEvent) => void) | null>(null)
  const closeLinking = useCallback(() => setLinking(false), [])
  const stores = useStoresScreen(devices.view)
  const storesAction = useRef<((a: PadEvent) => void) | null>(null)
  const settingRows = useBpSettings(onOpenSettings, { view: devices.view, run: devices.run, open: () => setLinking(true) }, stores.show)

  // no Perfil o primeiro lugar é o botão de editar e os outros são a vitrine
  const counts = [palco ? items.length : recent.length, libList.length, unlocks.length, showcase.length + 1, settingRows.length]
  // nos temas de consola o Início daqui é o mesmo da app, com o comando
  const skin = useSkin()
  const themed = !palco && isConsole(skin) ? skin : null
  const theme = useTheme()
  const style = useAppStyle()
  const wall = useWallpaper(style.backdrop)
  // cada um arruma os jogos à sua maneira: lista, grelha de quatro ou fila
  const homeCols = themed === 'onda' ? 1 : Math.max(1, counts[0])
  const perRow = palco ? libCols(palco) : LIB_COLS
  const cols = [homeCols, perRow, ACH_COLS, Math.max(1, showcase.length), 1]
  const cur = Math.min(idx[tab], Math.max(0, counts[tab] - 1))

  const gameAt = (t: number, i: number): number | null => {
    if (t === 0) return (palco ? items[i]?.game?.id : recent[i]?.id) ?? null
    if (t === 1) return libList[i]?.id ?? null
    if (t === 2) return unlocks[i]?.gameId ?? null
    if (t === 3) return showcase[i - 1]?.id ?? null
    return null
  }
  // arte de fundo: o jogo em foco (ou aberto)
  const bgGame: GameCard | null = useMemo(() => {
    const find = (id: number | null): GameCard | null => (id === null ? null : allGames.find((x) => x.id === id) ?? recent.find((x) => x.id === id) ?? null)
    if (gameId !== null) return find(gameId)
    if (tab === 2) return find(unlocks[cur]?.gameId ?? null) ?? recent[0] ?? null
    return find(gameAt(tab, cur)) ?? recent[0] ?? null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, tab, cur, allGames, recent, items, unlocks, libList, showcase])

  const setCur = (t: number, i: number): void => setIdx((v) => { const n = v.slice(); n[t] = i; return n })
  const openGame = (id: number | null): void => { if (id !== null) { setGameId(id); setGameBtn(0) } }

  // na Steam Deck, com um jogo aberto por trás, há como voltar a ele
  const session = useData((a) => a.getOverlay(), [])
  const behind = deck && session.data?.running ? session.data.game : null
  const [stuck, setStuck] = useState(false)
  const returnToGame = (): void => {
    setCc(false)
    api().returnToGame().then((ok) => setStuck(!ok), () => setStuck(true))
  }
  useEffect(() => {
    if (!stuck) return
    const t = window.setTimeout(() => setStuck(false), 6000)
    return () => window.clearTimeout(t)
  }, [stuck])

  const startSearch = (): void => {
    setZone('content')
    if (palco) { setTab(1); setKeyboard(FIRST_KEY); window.setTimeout(() => searchRef.current?.focus(), 0); return }
    searchRef.current?.focus()
    if (deck) void api().openSteamKeyboard().catch(() => undefined)
  }

  // o teclado é da Biblioteca dos palcos: ao sair dela por onde for, fecha-se
  if (keyboard !== null && (!palco || tab !== 1 || gameId !== null)) setKeyboard(null)
  // no tema Ourox só há "Instalados": o "Por instalar" ficava ligado sem se ver
  if (!palco && libFilter === 2) setLibFilter(0)

  const pressKey = (k: number): void => { setKeyboard(k); setQuery((q) => typeKey(q, KEYS[k].id)); setCur(1, 0) }
  const closeKeyboard = (): void => { setKeyboard(null); searchRef.current?.blur(); setZone('content') }
  const pickFilter = (f: number): void => { setLibFilter((f + 3) % 3); setCur(1, 0); setZone('content') }
  /** abre o que está escolhido na fila do Início dos palcos: um jogo ou um separador */
  const openItem = (i: number): void => {
    const x = items[i]
    if (x?.game) openGame(x.game.id)
    else if (x?.tab !== undefined) { setTab(x.tab); setZone('content') }
  }

  const ccActions: CcAction[] = [
    ...(behind ? [{ id: 'voltar' as const, run: returnToGame }] : []),
    { id: 'musica', run: () => media.control('toggle') },
    { id: 'amigos', run: () => undefined },
    { id: 'sair', run: () => exit() }
  ]
  const media = useMedia(2000)

  const exit = useCallback(() => { setCc(false); onExit() }, [onExit])

  /** botão da página do jogo: 0 = Jogar/Instalar, 1 = Voltar (o rato manda o botão clicado, não o que estava marcado) */
  const pressGameBtn = (b: number): void => {
    if (b === 1) { setGameId(null); return }
    const gm = allGames.find((x) => x.id === gameId) ?? recent.find((x) => x.id === gameId)
    if (gm && launcher) void launcher.start(gm, gm.installed ? 'play' : 'install')
  }
  // a barra do Cristal não tem separadores: o foco fica onde está
  const toTabs = (): void => { if (palco !== 'prisma') setZone('tabs') }
  const handle = useCallback((a: PadEvent): void => {
    setPadGone(false)
    if (stores.open) { storesAction.current?.(a); return }
    if (a === 'menu' || a === 'view+menu') { setCc((v) => !v); setCcIdx(0); return }
    if (cc) {
      if (a === 'up') setCcIdx((i) => Math.max(0, i - 1))
      else if (a === 'down') setCcIdx((i) => Math.min(ccActions.length - 1, i + 1))
      else if (a === 'back') setCc(false)
      else if (a === 'confirm') ccActions[Math.min(ccIdx, ccActions.length - 1)].run()
      return
    }
    if (linking) { linkAction.current?.(a); return }
    if (editing) { editorAction.current?.(a); return }
    if (gameId !== null) {
      if (a === 'left') setGameBtn(0)
      else if (a === 'right') setGameBtn(1)
      else if (a === 'back') setGameId(null)
      else if (a === 'confirm') pressGameBtn(gameBtn)
      else if (a === 'up' || a === 'down') achList.current?.scrollBy?.({ top: a === 'up' ? -168 : 168, behavior: 'smooth' })
      return
    }
    if (keyboard !== null) {
      if (a === 'up' || a === 'down' || a === 'left' || a === 'right') setKeyboard(moveKey(keyboard, a))
      else if (a === 'confirm') pressKey(keyboard)
      else if (a === 'back' || a === 'search') closeKeyboard()
      return
    }
    if (palco && tab === 1 && (a === 'prevTab' || a === 'nextTab' || a === 'option')) { pickFilter(libFilter + (a === 'prevTab' ? -1 : 1)); return }
    if (a === 'prevTab' || a === 'nextTab') {
      setTab((t) => Math.min(TABS.length - 1, Math.max(0, t + (a === 'prevTab' ? -1 : 1))))
      setZone('content')
      return
    }
    // a escrever na procura: o comando sai dela para os resultados
    if (document.activeElement === searchRef.current && searchRef.current) {
      searchRef.current.blur()
      setZone('content')
      setCur(1, 0)
      return
    }
    if ((tab === 1 || (palco && tab === 0)) && a === 'search') { startSearch(); return }
    if (tab === 1 && a === 'back' && query !== '') { setQuery(''); setCur(1, 0); return }
    // nos palcos, voltar atrás num ecrã vai ao Início; no Cristal não há separadores onde parar
    if (palco && tab > 0 && a === 'back' && (palco === 'prisma' || tab === 1)) { setTab(0); setZone('content'); return }
    if (a === 'pageUp' || a === 'pageDown') {
      if (counts[tab] === 0) return
      setZone('content')
      const jump = tab === 1 ? perRow * 3 : tab === SETTINGS_TAB ? 5 : counts[tab]
      setCur(tab, Math.min(counts[tab] - 1, Math.max(0, cur + (a === 'pageUp' ? -jump : jump))))
      return
    }
    if (zone === 'tabs') {
      if (a === 'left') setTab((t) => Math.max(0, t - 1))
      else if (a === 'right') setTab((t) => Math.min(TABS.length - 1, t + 1))
      else if ((a === 'down' || a === 'confirm') && counts[tab] > 0) setZone('content')
      return
    }
    if (tab === SETTINGS_TAB && (a === 'left' || a === 'right')) { settingRows[cur]?.step?.(a === 'left' ? -1 : 1); return }
    if (tab === SETTINGS_TAB && a === 'confirm') { settingRows[cur]?.press(); return }
    if (tab === PROFILE_TAB && a === 'confirm' && cur === 0) { if (home.data?.profile) setEditing(true); return }
    // o botão de editar fica por cima da vitrine, que é uma fila
    if (tab === PROFILE_TAB && (a === 'up' || a === 'down' || a === 'left' || a === 'right')) {
      if (a === 'up' && cur === 0) toTabs()
      else if (a === 'up') setCur(tab, 0)
      else if (a === 'down') { if (cur === 0 && showcase.length > 0) setCur(tab, 1) }
      else if (cur > 0) setCur(tab, Math.min(showcase.length, Math.max(1, cur + (a === 'left' ? -1 : 1))))
      return
    }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
      const n = moveInGrid(cur, counts[tab], cols[tab], a)
      if (n === null) toTabs()
      else setCur(tab, n)
    } else if (a === 'back') toTabs()
    else if (a === 'confirm' && palco && tab === 0) openItem(cur)
    else if (a === 'confirm') openGame(gameAt(tab, cur))
    else if (a === 'option' && tab === 1) { setLibFilter((v) => (v === 1 ? 0 : 1)); setCur(1, 0) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stores.open, cc, ccIdx, linking, editing, home.data, gameId, gameBtn, zone, tab, cur, counts.join(','), allGames, recent, libList, unlocks, showcase, settingRows, launcher, media, exit, query, behind, keyboard, libFilter, palco, items])

  // com o desenho e não depois dele: um botão carregado logo que os jogos aparecem já os encontra
  useLayoutEffect(() => {
    actionRef.current = (a) => { setPointer(false); handle(a) }
    return () => { actionRef.current = null }
  }, [actionRef, handle])

  // teclado: setas, Enter e Backspace são os do comando; Esc sai do Big Picture (com o Centro de controlo aberto, fecha-o primeiro)
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const a = KEY_ACTIONS[e.key]
      if (a && !e.ctrlKey && !e.metaKey && !e.altKey && !openWindow()) {
        const field = document.activeElement?.matches(FIELDS)
        // da procura desce-se para os resultados
        if (field && !(a === 'down' && keyboard === null && document.activeElement === searchRef.current)) return
        if (e.repeat && (a === 'confirm' || a === 'back')) return
        e.preventDefault()
        e.stopPropagation()
        setPointer(false)
        handle(a)
        return
      }
      if (e.key !== 'Escape' || e.repeat || openWindow()) return
      e.preventDefault()
      if (keyboard !== null) closeKeyboard()
      else if (document.activeElement === searchRef.current && searchRef.current) searchRef.current.blur()
      else if (stores.open) storesAction.current?.('back')
      else if (cc) setCc(false)
      else if (linking) linkAction.current?.('back')
      else if (editing) setEditing(false)
      // na Deck o Esc pode vir de um botão da Steam: não fecha a app
      else if (!deck) exit()
    }
    // na captura: antes de a janela aberta ouvir o Esc e desaparecer
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [stores.open, cc, linking, editing, exit, deck, keyboard, handle])

  // o comando foi desligado a meio: pergunta se volta ao modo normal
  const wasConnected = useRef(padConnected)
  useEffect(() => {
    if (wasConnected.current && !padConnected) setPadGone(true)
    if (padConnected) setPadGone(false)
    wasConnected.current = padConnected
  }, [padConnected])

  // o elemento em foco fica sempre à vista (Biblioteca com muitos jogos)
  const focusedRef = useRef<HTMLElement | null>(null)
  useEffect(() => { focusedRef.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }) }, [tab, cur, zone])

  useEffect(() => () => window.clearTimeout(pointerTimer.current), [])
  const onMouseMove = (): void => {
    if (!pointer) setPointer(true)
    window.clearTimeout(pointerTimer.current)
    pointerTimer.current = window.setTimeout(() => setPointer(false), 3000)
  }
  const back = (): void => handle('back')

  const contentOn = !cc && keyboard === null && !editing && !linking && gameId === null && zone === 'content'
  const itemProps = (t: number, i: number, open: () => void): { onMouseEnter: () => void; onClick: (e: ReactMouseEvent) => void; ref?: (el: HTMLElement | null) => void } => ({
    onMouseEnter: () => { if (pointer && !cc) { setTab(t); setZone('content'); setCur(t, i) } },
    // com o dedo não há passar por cima: um toque abre logo
    onClick: (e) => {
      const touch = (e.nativeEvent as PointerEvent).pointerType === 'touch'
      if (touch || (contentOn && cur === i)) { setZone('content'); setCur(t, i); open() } else { setZone('content'); setCur(t, i) }
    },
    ref: contentOn && tab === t && cur === i ? (el) => { focusedRef.current = el } : undefined
  })

  const bgSrc = bgGame ? heroArt(bgGame) : null
  const sharp = gameId !== null || tab === 0

  const themedHome = themed !== null && gameId === null && tab === 0 && !editing && recent.length > 0

  const hero = tab === 0 ? recent[cur] ?? null : recent[0] ?? null
  const profile = home.data?.profile ?? null
  const elsewhere = hero && home.data?.elsewhere?.game.id === hero.id ? home.data.elsewhere : null

  return (
    <div
      ref={root} data-testid="big-picture" data-palco={palco ?? undefined} data-letra={bigText ? 'grande' : undefined} className={`${leaving ? 'bp-leaving ' : ''}${solid ? 'bp-solid ' : ''}${pointer ? '' : 'bp-hide-cursor'}`}
      onMouseMove={onMouseMove} onContextMenu={(e) => { e.preventDefault(); back() }}
      style={{ position: 'fixed', inset: 0, background: '#050506', overflow: 'hidden', zIndex: 50, fontFamily: palco ? FONT_STACKS[PALCO_FONT[palco]].body : themed ? 'var(--ag-body)' : 'Inter, system-ui, sans-serif', color: '#F2F3F7', ...(palco && palcoVars(palco, colorAt(palco, color))) }}
    >
      <style>{BP_CSS}{palco && PALCO_CSS}</style>
      <div
        role="application" aria-label="Big Picture"
        style={{ position: 'absolute', left: '50%', top: '50%', width: W, height: h, marginLeft: -W / 2, marginTop: -h / 2, transform: `scale(${scale})`, transformOrigin: 'center', isolation: 'isolate', overflow: 'hidden', background: '#0E0F13' }}
      >
        {/* fundo: arte do jogo em foco */}
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -2 }}>
          {palco
            ? <PalcoBackdrop kind={palco === 'prisma' ? 'prisma' : 'cena'} color={colorAt(palco, color)} art={bgSrc} open={gameId !== null} dim={gameId === null && (tab > 0 || editing)} />
            : <Backdrop src={bgSrc} id={bgGame?.id ?? null} appId={bgGame?.steamAppId ?? null} sharp={sharp} />}
        </div>
        {themedHome && <div data-testid="bp-tema" style={{ position: 'absolute', inset: 0, zIndex: 0, isolation: 'isolate', background: theme.wall, color: theme.text }}>
          {wall ? <Wallpaper url={wall} dim={style.dim} soft={style.soft} /> : <ThemeBackdrop kind={style.backdrop} skin={themed} opts={optsOf(style)} art={hero && heroArt(hero)} />}
          <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: BP_TOP, background: theme.dark ? 'linear-gradient(rgba(4,6,12,.75),transparent)' : '#3B4A55', borderBottom: theme.dark ? undefined : `4px solid ${theme.accentBright}` }} />
          <div className="bp-inicio" style={{ position: 'absolute', left: 48, right: 48, top: BP_TOP + 16, zoom: BP_ZOOM }}>
            <ConsoleHome kind={themed} games={recent} elsewhere={home.data?.elsewhere ?? null} cur={cur} onCur={(i) => { setZone('content'); setCur(0, i) }} onOpen={openGame} onPlay={(x) => { if (launcher) void launcher.start(x, x.installed ? 'play' : 'install') }} height={`${Math.round((h - BP_TOP - 16 - BP_FOOT) / BP_ZOOM)}px`} />
          </div>
        </div>}
        {!palco && <><div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, background: gameId !== null ? 'linear-gradient(90deg, rgba(8,9,12,0.92) 0%, rgba(8,9,12,0.7) 40%, rgba(8,9,12,0.1) 75%)' : tab === 0 ? 'linear-gradient(90deg, rgba(8,9,12,0.78) 0%, rgba(8,9,12,0.35) 45%, rgba(8,9,12,0) 70%)' : 'rgba(8,9,12,0.5)' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, background: 'linear-gradient(0deg, rgba(8,9,12,0.92) 0%, rgba(8,9,12,0.55) 26%, rgba(8,9,12,0) 52%)' }} /></>}

        {palco ? (
          <PalcoStage kind={palco} h={h} z={5}>
            <PalcoTop
              kind={palco} tab={tab} title={gameId !== null ? bgGame?.name ?? '' : editing ? 'Perfil' : null} tabsFocused={!cc && gameId === null && zone === 'tabs'} deck={deck}
              onPick={(t) => { setTab(t); setZone('tabs') }} onBack={() => { if (gameId !== null) setGameId(null); else if (editing) setEditing(false); else setTab(0) }}
              name={profile?.name ?? 'Jogador'} level={profile?.level ?? 1} avatar={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} music={media.media?.title ?? null} dark={gameId !== null || colorAt(palco, color) === 'jogo'} onExit={exit}
            />
          </PalcoStage>
        ) : <TopBar
          pad={padConnected} deck={deck}
          g={g} tab={tab} showTabs={gameId === null && !editing} tabsFocused={!cc && gameId === null && zone === 'tabs'}
          onPick={(t) => { setTab(t); setZone('tabs') }} media={media.media} avatar={profile?.customAvatarUrl ?? profile?.avatarUrl ?? null} name={profile?.name ?? null}
          onExit={exit}
        />}

        {palco && gameId === null && !editing && tab === 0 && (
          <PalcoBpHome
            kind={palco} h={h} items={items} at={cur} on={contentOn} item={(i) => itemProps(0, i, () => openItem(i))} elsewhere={home.data?.elsewhere ?? null}
            empty={home.data || library.data ? 'Ainda não há jogos. Liga as tuas lojas em Definições › Lojas e contas.' : 'A carregar…'}
          />
        )}
        {palco && gameId === null && !editing && tab === 1 && (
          <PalcoBpLibrary
            kind={palco} h={h} games={libList} total={library.data?.length ?? null} at={cur} on={contentOn} item={(i) => itemProps(1, i, () => openGame(libList[i].id))}
            filter={libFilter} onFilter={pickFilter} query={query} onQuery={(q) => { setQuery(q); setCur(1, 0) }} searchRef={searchRef} keyboard={keyboard} onKey={pressKey}
            onSearch={() => { if (deck) startSearch() }} pad={padConnected} g={g}
          />
        )}

        {gameId === null && !palco && tab === 0 && !themedHome && (
          <>
            {hero ? (
              <div style={{ position: 'absolute', left: 96, top: 250, width: 900, display: 'flex', flexDirection: 'column', gap: 18 }}>
                <span style={{ fontSize: T(18), fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#C9D4FF' }}>{[hero.preferredPlatform ? PLATFORM_NAMES[hero.preferredPlatform] : null, hero.installed ? 'Instalado' : 'Não instalado'].filter(Boolean).join(' · ')}</span>
                <h1 style={{ margin: 0, fontSize: 92, lineHeight: 0.98, fontWeight: 800, letterSpacing: '-0.035em', textShadow: '0 6px 30px rgba(0,0,0,0.45)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{hero.name}</h1>
                {elsewhere && <span style={{ fontSize: T(24), fontWeight: 600, color: '#C9D4FF' }}>Último jogo em {elsewhere.device}{hero.lastPlayedAt ? ` · ${fmtAgo(hero.lastPlayedAt)}` : ''}</span>}
                <span style={{ fontSize: T(24), color: '#D5D8E0' }}>{fmtHours(hero.hoursPlayed)} jogadas{hero.achievementsTotal > 0 ? ` · ${pctOf(hero)}% concluído` : ''}</span>
                <NoteLine gameId={hero.id} size={T(24)} color="#C9D4FF" />
                {hero.achievementsTotal > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginTop: 6 }}>
                    <div style={{ width: 420, height: 8, borderRadius: 8, background: 'rgba(255,255,255,0.18)' }}><div style={{ width: `${pctOf(hero)}%`, height: 8, borderRadius: 8, background: '#fff' }} /></div>
                    <span style={{ fontSize: T(20), fontWeight: 600 }}>{hero.achievementsUnlocked} de {hero.achievementsTotal} conquistas</span>
                  </div>
                )}
              </div>
            ) : (
              <Empty text={home.data || library.data ? 'Ainda não há jogos. Liga as tuas lojas em Definições › Lojas e contas.' : 'A carregar…'} />
            )}
            <div style={{ position: 'absolute', left: 80, right: 80, bottom: 140, display: 'flex', flexDirection: 'column', gap: 22 }}>
              {recent.length > 0 && <span style={{ fontSize: T(24), fontWeight: 700, paddingLeft: 4 }}>Continuar a jogar</span>}
              <div style={{ display: 'flex', gap: 40 }}>
                {recent.map((c, i) => {
                  const on = contentOn && tab === 0 && cur === i
                  return (
                    <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 260 }}>
                      <button type="button" className="bp-btn bp-fx" aria-label={c.name} {...itemProps(0, i, () => openGame(c.id))} style={{ position: 'relative', width: 260, height: 146, borderRadius: 18, overflow: 'hidden', background: '#1A1C22', ...focusLook(on) }}>
                        <Art src={tileArt(c)} id={c.id} appId={c.steamAppId} />
                        <div className="bp-sheen" aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: on ? 1 : 0 }} />
                      </button>
                      <span className="bp-fx" style={{ fontSize: T(20), fontWeight: 600, textAlign: 'center', opacity: on ? 1 : 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {gameId === null && !palco && tab === 1 && (
          <div style={{ position: 'absolute', left: 96, right: 96, top: 150, bottom: 100, display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em', marginRight: 18 }}>Biblioteca</span>
              <span style={{ padding: '10px 22px', borderRadius: 999, background: installedOnly ? 'transparent' : '#fff', color: installedOnly ? '#fff' : '#0B0C10', fontSize: T(19), fontWeight: 600 }} className={installedOnly ? 'bp-glass' : undefined}>Todos · {allGames.length}</span>
              <span style={{ padding: '10px 22px', borderRadius: 999, background: installedOnly ? '#fff' : 'transparent', color: installedOnly ? '#0B0C10' : '#fff', fontSize: T(19), fontWeight: 600 }} className={installedOnly ? undefined : 'bp-glass'}>Instalados · {allGames.filter((x) => x.installed).length}</span>
              {padConnected && <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: T(18), color: '#D5D8E0', marginLeft: 8 }}><PadGlyph g={g} which="option" size={28} />Mudar filtro</span>}
              <label className="bp-glass" style={{ marginLeft: 'auto', width: 440, height: 56, boxSizing: 'border-box', padding: '0 22px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 14 }}>
                {padConnected ? <PadGlyph g={g} which="search" size={28} /> : <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M15.5 15.5L21 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>}
                <input
                  ref={searchRef} type="text" value={query} placeholder="Procurar" aria-label="Procurar na biblioteca" spellCheck={false}
                  onChange={(e) => { setQuery(e.target.value); setCur(1, 0) }}
                  onClick={() => { if (deck) void api().openSteamKeyboard().catch(() => undefined) }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur(); setZone('content') } }}
                  style={{ flex: 1, minWidth: 0, background: 'transparent', border: 0, outline: 'none', color: '#fff', font: 'inherit', fontSize: T(22), fontWeight: 600 }}
                />
              </label>
            </div>
            <div className="bp-scroll" style={{ flex: 1, minHeight: 0, padding: '18px 32px 24px', margin: '-18px -32px 0' }}>
              {libList.length === 0 ? <Empty text={!library.data ? 'A carregar…' : query.trim() ? `Nenhum jogo com “${query.trim()}”.` : 'Nenhum jogo aqui.'} inline /> : (
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${LIB_COLS}, minmax(0, 1fr))`, gap: 40 }}>
                  {libList.map((c, i) => {
                    const on = contentOn && tab === 1 && cur === i
                    return (
                      <button key={c.id} type="button" className="bp-btn bp-fx" aria-label={c.name} {...itemProps(1, i, () => openGame(c.id))} style={{ position: 'relative', height: 200, borderRadius: 22, overflow: 'hidden', background: '#1A1C22', color: '#fff', ...focusLook(on) }}>
                        <Art src={tileArt(c)} id={c.id} appId={c.steamAppId} />
                        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(8,9,12,0.88) 0%, rgba(8,9,12,0) 60%)' }} />
                        <div className="bp-sheen" aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: on ? 1 : 0 }} />
                        <div style={{ position: 'absolute', left: 20, right: 20, bottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                            <span style={{ fontSize: T(22), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                            <span style={{ fontSize: T(19), color: '#C9CED8' }}>{c.installed ? 'Instalado' : 'Não instalado'} · {fmtHours(c.hoursPlayed)}</span>
                          </div>
                          {c.achievementsTotal > 0 && <span style={{ fontSize: T(18), fontWeight: 700 }}>{pctOf(c)}%</span>}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {gameId === null && tab === 2 && <AchievementsTab profile={profile} games={allGames} unlocks={unlocks} on={(i) => contentOn && tab === 2 && cur === i} item={(i, a) => itemProps(2, i, () => openGame(a.gameId))} />}

        {gameId === null && tab === PROFILE_TAB && !editing && (
          <div style={{ position: 'absolute', left: 96, right: 96, top: 170, display: 'flex', flexDirection: 'column', gap: 40 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 36 }}>
              {profile?.customAvatarUrl ?? profile?.avatarUrl
                ? <img src={(profile.customAvatarUrl ?? profile.avatarUrl) as string} alt="" style={{ width: 168, height: 168, borderRadius: '50%', objectFit: 'cover', boxShadow: '0 0 0 6px rgba(255,255,255,0.85), 0 30px 60px rgba(0,0,0,0.5)' }} />
                : <div aria-hidden="true" style={{ width: 168, height: 168, borderRadius: '50%', background: '#3B4458', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 72, fontWeight: 800 }}>{(profile?.name ?? '?').charAt(0).toUpperCase()}</div>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: 64, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>{profile?.name ?? 'Jogador'}</span>
                <span style={{ fontSize: T(24), fontWeight: 600, color: '#C9D4FF' }}>Nível {profile?.level ?? 1}{profile?.title ? ` · ${profile.title}` : ''}</span>
                {page.data?.bio && <span style={{ fontSize: T(20), color: '#C9CED8' }}>{page.data.bio}</span>}
              </div>
              {profile && (
                <button type="button" className="bp-btn bp-fx" {...itemProps(PROFILE_TAB, 0, () => setEditing(true))} style={{ marginLeft: 'auto', height: 72, padding: '0 34px', borderRadius: 999, fontSize: T(24), fontWeight: 700, color: '#fff', background: 'rgba(255,255,255,0.16)', ...focusLook(contentOn && cur === 0) }}>
                  Editar perfil
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 32 }}>
              <Stat value={fmtNum(profile?.stats.games ?? 0)} label="jogos" />
              <Stat value={fmtNum(profile?.stats.achievements ?? 0)} label="conquistas" />
              <Stat value={String(page.data?.numbers.complete ?? 0)} label="jogos a 100%" />
              <Stat value={`${fmtNum(Math.round(profile?.stats.hoursPlayed ?? 0))} h`} label="tempo de jogo" />
            </div>
            {showcase.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
                <span style={{ fontSize: T(24), fontWeight: 700 }}>Vitrine</span>
                <div style={{ display: 'flex', gap: 48 }}>
                  {showcase.map((c, i) => {
                    const on = contentOn && cur === i + 1
                    return (
                      <button key={c.id} type="button" className="bp-btn bp-fx" aria-label={c.name} {...itemProps(PROFILE_TAB, i + 1, () => openGame(c.id))} style={{ position: 'relative', width: 480, height: 250, borderRadius: 24, overflow: 'hidden', background: '#1A1C22', color: '#fff', ...focusLook(on) }}>
                        <Art src={tileArt(c)} id={c.id} appId={c.steamAppId} />
                        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg, rgba(8,9,12,0.85) 0%, rgba(8,9,12,0) 55%)' }} />
                        <div className="bp-sheen" aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: on ? 1 : 0 }} />
                        <span style={{ position: 'absolute', left: 24, right: 24, bottom: 20, fontSize: T(24), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}{c.achievementsTotal > 0 ? ` · ${pctOf(c)}%` : ''}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {editing && profile && (
          <BpProfileEditor
            profile={profile} page={page.data} actionRef={editorAction} groupHint={padConnected ? `${g.lb} e ${g.rb}` : null}
            onClose={() => setEditing(false)} onOpenProfile={onOpenProfile}
          />
        )}

        {gameId === null && tab === SETTINGS_TAB && <BpSettings rows={settingRows} on={(i) => contentOn && cur === i} item={(i) => itemProps(SETTINGS_TAB, i, () => undefined)} />}

        {stores.open && <BpStores key={stores.open} start={stores.open} g={g} pad={padConnected} deck={deck} canLink={!!devices.view?.available && !devices.view.linked} actionRef={storesAction} onPc={() => { stores.close(); setLinking(true) }} onClose={stores.close} />}
        {linking && devices.view && <BpDevices view={devices.view} busy={devices.busy} run={devices.run} deck={deck} actionRef={linkAction} onClose={closeLinking} />}

        {palco && gameId !== null && <PalcoBpGame kind={palco} h={h} card={allGames.find((x) => x.id === gameId) ?? recent.find((x) => x.id === gameId) ?? null} id={gameId} btn={cc ? -1 : gameBtn} onBtn={setGameBtn} onPress={(b) => { setGameBtn(b); pressGameBtn(b) }} pointer={pointer} list={achList} />}
        {!palco && gameId !== null && <GamePage id={gameId} btn={cc ? -1 : gameBtn} onBtn={(b) => setGameBtn(b)} onPress={(b) => { setGameBtn(b); pressGameBtn(b) }} pointer={pointer} />}

        {behind && !cc && (
          <button
            type="button" className={`bp-btn ${themedHome ? 'bp-glass-dark' : 'bp-glass'}`} onClick={returnToGame}
            style={{ position: 'absolute', left: 64, bottom: 28, height: 60, maxWidth: 760, padding: '0 28px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 14, fontSize: T(20), fontWeight: 700, color: '#fff', zIndex: 4 }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" fill="currentColor" /></svg>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Voltar a {behind.name}</span>
            {session.data?.padCombo && <span style={{ fontWeight: 500, color: '#D5D8E0', whiteSpace: 'nowrap' }}>mantém {session.data.padCombo}</span>}
          </button>
        )}
        {stuck && (
          <div className="bp-glass-dark" role="alert" style={{ position: 'absolute', left: '50%', top: 140, transform: 'translateX(-50%)', padding: '18px 30px', borderRadius: 999, fontSize: T(20), fontWeight: 600, zIndex: 9 }}>
            Não deu para voltar ao jogo. Carrega no botão STEAM e escolhe-o lá.
          </div>
        )}

        {/* legenda do comando (sem comando ligado, as teclas dele não aparecem) */}
        {tab === 0 && gameId === null && !editing && !linking && <BpVersion style={{ position: 'absolute', left: 96, bottom: 40, zIndex: 4, fontSize: T(20), color: themedHome ? theme.text : '#D5D8E0' }} />}
        {palco && padConnected && !cc && <PalcoLegend kind={palco} h={h} g={g} where={gameId !== null ? 'jogo' : keyboard !== null ? 'teclado' : editing || linking || stores.open ? 'outro' : tab === 0 ? 'inicio' : tab === 1 ? 'biblioteca' : 'outro'} />}
        {!palco && padConnected && <div data-testid="bp-legend" style={{ position: 'absolute', right: 64, bottom: 40, display: 'flex', gap: 30, fontSize: T(18), color: themedHome ? theme.text : '#D5D8E0', zIndex: 4 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><PadGlyph g={g} which="confirm" />Selecionar</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><PadGlyph g={g} which="back" />Voltar</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><PadGlyph g={g} which="menu" />Centro de controlo</span>
        </div>}

        {padGone && !cc && !deck && (
          <div className="bp-glass-dark" role="alert" style={{ position: 'absolute', left: '50%', top: 140, transform: 'translateX(-50%)', padding: '12px 14px 12px 26px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 16, fontSize: T(20), fontWeight: 600, zIndex: 9 }}>
            Comando desligado. Voltar ao modo normal?
            <button type="button" className="bp-btn" onClick={exit} style={{ padding: '10px 20px', borderRadius: 999, background: '#fff', color: '#0B0C10', fontWeight: 700 }}>Voltar</button>
            <button type="button" className="bp-btn" onClick={() => setPadGone(false)} style={{ padding: '10px 20px', borderRadius: 999, background: 'rgba(255,255,255,0.12)', fontWeight: 700 }}>Ficar</button>
          </div>
        )}

        {cc && <ControlCenter actions={ccActions} idx={Math.min(ccIdx, ccActions.length - 1)} setIdx={setCcIdx} media={media} session={session.data} deck={deck} onClose={() => setCc(false)} />}
      </div>
    </div>
  )
}

function Empty({ text, inline = false }: { text: string; inline?: boolean }): JSX.Element {
  return <div style={inline ? { fontSize: T(24), color: '#C9CED8', padding: 40 } : { position: 'absolute', left: 96, top: 300, width: 900, fontSize: 32, fontWeight: 600, color: '#D5D8E0', lineHeight: 1.4 }}>{text}</div>
}

function Stat({ value, label }: { value: string; label: string }): JSX.Element {
  return (
    <div className="bp-glass" style={{ borderRadius: 28, padding: '26px 30px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <span style={{ fontSize: 44, fontWeight: 800 }}>{value}</span>
      <span style={{ fontSize: T(19), color: '#C9CED8' }}>{label}</span>
    </div>
  )
}

function TopBar({ g, pad, deck, tab, showTabs, tabsFocused, onPick, media, avatar, name, onExit }: {
  g: PadGlyphs; pad: boolean; deck: boolean; tab: number; showTabs: boolean; tabsFocused: boolean; onPick: (t: number) => void
  media: ReturnType<typeof useMedia>['media']; avatar: string | null; name: string | null; onExit: () => void
}): JSX.Element {
  const [now, setNow] = useState(() => new Date())
  const battery = useBattery(deck)
  useEffect(() => { const h = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(h) }, [])
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: 40, height: 64, padding: '0 64px', display: 'flex', alignItems: 'center', zIndex: 5 }}>
      {/* na Deck não há botão de sair nem lugar para o nome: os separadores começam à esquerda */}
      {!deck && <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', gap: 22 }}>
        <span style={{ fontSize: T(24), fontWeight: 700, letterSpacing: '-0.01em' }}>Ourox</span>
        {/* saída sempre à vista, para quem está com o rato ou o teclado */}
        <button
          type="button" className="bp-btn bp-glass" onClick={onExit} aria-label="Sair do Big Picture" title="Sair do Big Picture (Esc)"
          style={{ height: 52, padding: '0 10px 0 20px', borderRadius: 999, display: 'flex', alignItems: 'center', gap: 12, fontSize: T(18), fontWeight: 600, color: '#F2F3F7' }}
        >
          Sair
          <kbd aria-hidden="true" style={{ fontFamily: 'inherit', fontSize: T(14), fontWeight: 700, padding: '6px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.16)' }}>Esc</kbd>
        </button>
      </div>}
      <div style={{ flex: '0 0 auto', display: 'flex' }}>
        {showTabs && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {pad && <Shoulder label={g.lb} />}
            <nav className="bp-glass" aria-label="Separadores" style={{ position: 'relative', display: 'flex', gap: 4, padding: 6, borderRadius: 999 }}>
              <Slider style={{ borderRadius: 999, background: tabsFocused ? '#fff' : 'rgba(255,255,255,0.20)', boxShadow: tabsFocused ? '0 12px 30px rgba(0,0,0,0.4)' : 'none' }} />
              {TABS.map((label, i) => {
                const sel = i === tab
                const foc = sel && tabsFocused
                return (
                  <button
                    key={label} type="button" className="bp-btn bp-fx" aria-current={sel ? 'page' : undefined} onClick={() => onPick(i)}
                    style={{ position: 'relative', padding: '12px 30px', borderRadius: 999, fontSize: T(24), fontWeight: 600, color: foc ? '#0B0C10' : sel ? '#fff' : 'rgba(255,255,255,0.72)' }}
                  >{label}</button>
                )
              })}
            </nav>
            {pad && <Shoulder label={g.rb} />}
          </div>
        )}
      </div>
      <div style={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 18, paddingLeft: 24 }}>
        {media && (
          <div className={`bp-glass${media.playing ? '' : ' ag-paused'}`} style={{ height: 52, flex: '0 1 auto', minWidth: 0, maxWidth: 280, boxSizing: 'border-box', borderRadius: 999, padding: '0 18px 0 6px', overflow: 'hidden', display: 'flex', alignItems: 'center', gap: 12, ['--ag-eq' as string]: '#fff' }}>
            <span style={{ width: 40, height: 40, borderRadius: '50%', overflow: 'hidden', flex: '0 0 auto' }}><Cover src={media.cover} size={40} radius={20} /></span>
            <span style={{ minWidth: 0, fontSize: T(19), fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{media.title}</span>
            <Eq height={16} />
          </div>
        )}
        {battery && (
          <span aria-label={`Bateria: ${battery.pct}%${battery.charging ? ', a carregar' : ''}`} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: T(22), fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: battery.pct <= 15 && !battery.charging ? '#FFB4A8' : '#F2F3F7' }}>
            <svg width="38" height="20" viewBox="0 0 38 20" aria-hidden="true">
              <rect x="1" y="1" width="32" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
              <rect x="35" y="6" width="3" height="8" rx="1.5" fill="currentColor" />
              <rect x="4" y="4" width={Math.max(2, (26 * battery.pct) / 100)} height="12" rx="2.5" fill={battery.charging ? '#7EE0A8' : 'currentColor'} />
            </svg>
            {battery.pct}%
          </span>
        )}
        <span style={{ fontSize: T(26), fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{clock}</span>
        {avatar
          ? <img src={avatar} alt="" style={{ flex: '0 0 auto', width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', boxShadow: '0 0 0 3px rgba(255,255,255,0.8)' }} />
          : <div aria-hidden="true" style={{ flex: '0 0 auto', width: 52, height: 52, borderRadius: '50%', background: '#3B4458', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: T(22), fontWeight: 700 }}>{(name ?? '?').charAt(0).toUpperCase()}</div>}
      </div>
    </div>
  )
}

function Ring({ r, pct, color }: { r: number; pct: number; color: string }): JSX.Element {
  const c = 2 * Math.PI * r
  return (
    <>
      <circle cx="170" cy="170" r={r} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="24" />
      {pct > 0 && <circle cx="170" cy="170" r={r} fill="none" stroke={color} strokeWidth="24" strokeLinecap="round" className="bp-ring" strokeDasharray={`${(c * Math.min(1, pct)).toFixed(1)} ${c.toFixed(1)}`} />}
    </>
  )
}

function AchievementsTab({ profile, games, unlocks, on, item }: {
  profile: { stats: { achievements: number; legendary: number }; xpIntoLevel: number; xpForNext: number; level: number } | null
  games: GameCard[]; unlocks: AchievementView[]
  on: (i: number) => boolean
  item: (i: number, a: AchievementView) => { onMouseEnter: () => void; onClick: (e: ReactMouseEvent) => void; ref?: (el: HTMLElement | null) => void }
}): JSX.Element {
  const withList = games.filter((x) => x.achievementsTotal > 0)
  const done = withList.reduce((s, x) => s + x.achievementsUnlocked, 0)
  const total = withList.reduce((s, x) => s + x.achievementsTotal, 0)
  const completion = total > 0 ? done / total : 0
  const complete = withList.filter((x) => x.achievementsUnlocked >= x.achievementsTotal).length
  const level = profile && profile.xpForNext > 0 ? profile.xpIntoLevel / profile.xpForNext : 0
  const full = withList.length > 0 ? complete / withList.length : 0
  return (
    <>
      <div style={{ position: 'absolute', left: 96, top: 170, width: 560, display: 'flex', flexDirection: 'column', gap: 28 }}>
        <span style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-0.02em' }}>Conquistas</span>
        <div className="bp-glass" style={{ borderRadius: 36, padding: 36, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28 }}>
          <svg width="340" height="340" viewBox="0 0 340 340" role="img" aria-label={`Conclusão ${Math.round(completion * 100)}%, nível ${Math.round(level * 100)}%, jogos a 100% ${Math.round(full * 100)}%`}>
            <g transform="rotate(-90 170 170)">
              <Ring r={150} pct={completion} color="#8CA9FF" />
              <Ring r={118} pct={level} color="#F2B3E6" />
              <Ring r={86} pct={full} color="#7EE0A8" />
            </g>
            <text x="170" y="166" textAnchor="middle" fill="#fff" fontFamily="Inter, sans-serif" fontSize="44" fontWeight="800">{fmtNum(done)}</text>
            <text x="170" y="196" textAnchor="middle" fill="#C9CED8" fontFamily="Inter, sans-serif" fontSize="20">conquistas</text>
          </svg>
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 12, fontSize: T(19) }}>
            <Legend color="#8CA9FF" label="Conclusão" value={fmtPct(Math.round(completion * 1000) / 10)} />
            <Legend color="#F2B3E6" label={`Nível ${profile?.level ?? 1}`} value={`${Math.round(level * 100)}%`} />
            <Legend color="#7EE0A8" label="Jogos a 100%" value={`${complete} de ${withList.length}`} />
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 736, top: 248, width: 1092, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <span style={{ fontSize: T(24), fontWeight: 700 }}>Desbloqueadas recentemente</span>
        {unlocks.length === 0 ? <Empty text="Ainda não há conquistas desbloqueadas." inline /> : (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${ACH_COLS}, minmax(0, 1fr))`, gap: 36 }}>
            {unlocks.map((a, i) => {
              const r = RARITY[a.rarityTier]
              return (
                <button key={a.id} type="button" className="bp-btn bp-fx bp-glass" aria-label={`${a.name}, ${a.gameName}`} {...item(i, a)} style={{ minHeight: 250, padding: 24, borderRadius: 28, display: 'flex', flexDirection: 'column', gap: 12, color: '#fff', boxSizing: 'border-box', ...focusLook(on(i)) }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', width: '100%' }}>
                    {a.iconUrl
                      ? <img src={a.iconUrl} alt="" style={{ width: 76, height: 76, borderRadius: 20, objectFit: 'cover', display: 'block' }} />
                      : <div aria-hidden="true" style={{ width: 76, height: 76, borderRadius: 20, background: solidFor(a.gameId) }} />}
                    <span style={{ padding: '6px 14px', borderRadius: 999, fontSize: T(15), fontWeight: 700, background: 'rgba(255,255,255,0.16)' }}>{r.label}</span>
                  </div>
                  <span style={{ fontSize: T(24), fontWeight: 700, lineHeight: 1.15, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.name}</span>
                  <span style={{ fontSize: T(19), color: '#C9CED8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.gameName}</span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', fontSize: T(19), marginTop: 'auto' }}>
                    <span style={{ color: '#C9CED8' }}>{a.rarityPct !== null ? `${fmtPct(a.rarityPct)} dos jogadores` : ''}</span>
                    <span style={{ fontWeight: 700 }}>+{a.xp} XP</span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </>
  )
}

function Legend({ color, label, value }: { color: string; label: string; value: string }): JSX.Element {
  return <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}><span style={{ width: 14, height: 14, borderRadius: '50%', background: color }} /><span style={{ flex: 1 }}>{label}</span><span style={{ fontWeight: 700 }}>{value}</span></div>
}

function GamePage({ id, btn, onBtn, onPress, pointer }: { id: number; btn: number; onBtn: (b: number) => void; onPress: (b: number) => void; pointer: boolean }): JSX.Element {
  const game = useData((a) => a.getGame(id), [id], undefined, GENERAL_ONLY)
  const gm = game.data
  if (!gm) return <Empty text={game.error ? 'Não foi possível abrir este jogo.' : 'A carregar…'} />
  const next = gm.official
    .filter((a) => a.unlockedAt === null && !a.pending)
    .sort((a, b) => {
      const pa = a.progress ? a.progress.current / Math.max(1, a.progress.total) : -1
      const pb = b.progress ? b.progress.current / Math.max(1, b.progress.total) : -1
      return pb - pa || (b.rarityPct ?? 0) - (a.rarityPct ?? 0)
    })
    .slice(0, 4)
  const plat = mainPlatform(gm)
  const labels = [actionLabel(gm), 'Voltar']
  return (
    <>
      <div style={{ position: 'absolute', left: 96, top: 210, width: 1000, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <span style={{ fontSize: T(18), fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#C9D4FF' }}>{[plat ? PLATFORM_NAMES[plat] : null, gm.installed ? 'Instalado' : 'Não instalado'].filter(Boolean).join(' · ')}</span>
        <h1 style={{ margin: 0, fontSize: 108, lineHeight: 0.95, fontWeight: 800, letterSpacing: '-0.04em', textShadow: '0 6px 30px rgba(0,0,0,0.45)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{gm.name}</h1>
        <span style={{ fontSize: T(24), color: '#D5D8E0' }}>
          {fmtHours(gm.hoursPlayed)} jogadas{gm.achievementsTotal > 0 ? ` · ${gm.achievementsUnlocked} de ${gm.achievementsTotal} conquistas · ${pctOf(gm)}%` : ''}
          {gm.lastPlayedAt ? ` · jogado ${fmtAgo(gm.lastPlayedAt)}` : ''}
        </span>
        <NoteLine gameId={gm.id} size={T(24)} color="#C9D4FF" />
        <div style={{ display: 'flex', gap: 20, marginTop: 18 }}>
          {labels.map((label, i) => {
            const on = btn === i
            return (
              <button
                key={label} type="button" className={`bp-btn bp-fx${on ? '' : ' bp-glass'}`}
                onMouseEnter={() => { if (pointer) onBtn(i) }} onClick={() => onPress(i)}
                style={{ height: 76, padding: '0 40px', borderRadius: 999, fontSize: T(24), fontWeight: 700, display: 'flex', alignItems: 'center', gap: 14, background: on ? '#fff' : 'rgba(255,255,255,0.12)', color: on ? '#0B0C10' : '#fff', transform: on ? 'scale(1.08)' : 'none', boxShadow: on ? '0 20px 44px rgba(0,0,0,0.5)' : 'none' }}
              >
                {i === 0 && labels[0] === 'Jogar' && <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" fill="currentColor" /></svg>}
                {label}
              </button>
            )
          })}
        </div>
      </div>
      {next.length > 0 && (
        <div style={{ position: 'absolute', left: 96, right: 96, bottom: 120, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <span style={{ fontSize: T(22), fontWeight: 700 }}>Próximas conquistas</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 28 }}>
            {next.map((a) => (
              <div key={a.id} className="bp-glass" style={{ borderRadius: 24, padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ fontSize: T(21), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.name}</span>
                <span style={{ fontSize: T(19), color: '#C9CED8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {a.progress ? `${a.progress.current} de ${a.progress.total}` : a.rarityPct !== null ? `${RARITY[a.rarityTier].label} · ${fmtPct(a.rarityPct)} dos jogadores` : a.description ?? ''}
                </span>
                <div style={{ height: 6, borderRadius: 6, background: 'rgba(255,255,255,0.15)' }}>
                  <div style={{ width: `${a.progress ? Math.round((a.progress.current / Math.max(1, a.progress.total)) * 100) : 0}%`, height: 6, borderRadius: 6, background: '#fff' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

function CcCard({ on, onHover, onClick, children, style }: { on: boolean; onHover: () => void; onClick: () => void; children: ReactNode; style?: CSSProperties }): JSX.Element {
  return (
    <button
      type="button" className="bp-btn bp-fx" onMouseEnter={onHover} onClick={onClick}
      style={{ padding: 22, borderRadius: 30, color: '#fff', background: on ? 'rgba(255,255,255,0.20)' : 'rgba(255,255,255,0.07)', transform: on ? 'scale(1.03)' : 'none', boxShadow: on ? '0 20px 40px rgba(0,0,0,0.45), 0 0 0 2px rgba(255,255,255,0.6)' : 'none', ...style }}
    >{children}</button>
  )
}

/** O que se escolhe no Centro de controlo, de cima para baixo. */
interface CcAction { id: 'voltar' | 'musica' | 'amigos' | 'sair'; run: () => void }

function ControlCenter({ actions, idx, setIdx, media, session: s, deck, onClose }: {
  actions: CcAction[]; idx: number; setIdx: (i: number) => void; media: ReturnType<typeof useMedia>; session: OverlayView | null; deck: boolean; onClose: () => void
}): JSX.Element {
  const at = (id: CcAction['id']): number => actions.findIndex((x) => x.id === id)
  const card = (id: CcAction['id']): { on: boolean; onHover: () => void; onClick: () => void } => ({
    on: idx === at(id), onHover: () => setIdx(at(id)), onClick: () => { setIdx(at(id)); actions[at(id)].run() }
  })
  const leave = card('sair')
  const discord = useData((a) => a.getDiscord(), [], undefined, ['discord'])
  const m = media.media
  const friends = (discord.data?.status === 'ligado' ? discord.data.friends : []).filter((f) => f.status !== 'offline').slice(0, 3)
  const elapsed = s?.running && s.sessionStartedAt ? fmtDuration(Date.now() / 1000 - s.sessionStartedAt) : null
  return (
    <>
      <div aria-hidden="true" onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(5,6,8,0.45)', zIndex: 8 }} />
      <aside className="bp-glass-dark" aria-label="Centro de controlo" style={{ position: 'absolute', right: 40, top: 40, bottom: 40, width: 580, borderRadius: 44, padding: 36, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 22, zIndex: 9 }}>
        <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.02em' }}>Centro de controlo</span>
        {at('voltar') >= 0 && s?.game && (
          <CcCard {...card('voltar')} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z" fill="currentColor" /></svg>
            <span style={{ fontSize: T(24), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Voltar a {s.game.name}</span>
          </CcCard>
        )}
        <CcCard {...card('musica')} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {m ? (
            <div className={m.playing ? '' : 'ag-paused'} style={{ display: 'flex', gap: 18, alignItems: 'center', width: '100%' }}>
              <Cover src={m.cover} size={96} radius={18} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: T(24), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</span>
                <span style={{ fontSize: T(18), color: '#C9CED8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.artist}</span>
              </div>
              <span aria-label={m.playing ? 'Pausa' : 'Tocar'} style={{ width: 56, height: 56, borderRadius: '50%', background: '#fff', color: '#0B0C10', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {m.playing
                  ? <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg>
                  : <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor" /></svg>}
              </span>
            </div>
          ) : <span style={{ fontSize: T(20), color: '#C9CED8' }}>Sem música a tocar</span>}
        </CcCard>
        <CcCard {...card('amigos')} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <span style={{ fontSize: T(20), fontWeight: 700 }}>{discord.data?.status === 'ligado' ? `Amigos online · ${friends.length}` : 'Amigos'}</span>
          {discord.data?.status !== 'ligado' ? <span style={{ fontSize: T(19), color: '#C9CED8' }}>{deck ? 'O Discord ainda não está ligado.' : 'Liga o Discord no modo normal, em Amigos.'}</span>
            : friends.length === 0 ? <span style={{ fontSize: T(19), color: '#C9CED8' }}>Ninguém online agora.</span>
              : friends.map((f) => (
                <div key={f.id} style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', fontSize: T(18) }}>
                  {f.avatarUrl ? <img src={f.avatarUrl} alt="" style={{ width: 40, height: 40, borderRadius: '50%' }} /> : <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: '50%', background: solidFor(f.name.length), display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{f.name.charAt(0).toUpperCase()}</span>}
                  <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</span>
                  <span style={{ color: f.playing ? '#7EE0A8' : '#C9CED8' }}>{f.playing?.name ?? 'Online'}</span>
                </div>
              ))}
        </CcCard>
        {s?.game && (
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 6px', fontSize: T(19), color: '#C9CED8', gap: 12 }}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{elapsed ? `Esta sessão: ${elapsed}` : `Último: ${s.game.name}`}</span>
            <span style={{ whiteSpace: 'nowrap' }}>{s.sessionUnlocks} conquistas · +{s.sessionXp} XP</span>
          </div>
        )}
        <div style={{ flex: 1 }} />
        <button
          type="button" className="bp-btn bp-fx" onMouseEnter={leave.onHover} onClick={leave.onClick}
          style={{ height: 72, borderRadius: 999, fontSize: T(22), fontWeight: 700, textAlign: 'center', background: leave.on ? '#fff' : 'rgba(255,255,255,0.10)', color: leave.on ? '#0B0C10' : '#fff', transform: leave.on ? 'scale(1.03)' : 'none', boxShadow: leave.on ? '0 20px 40px rgba(0,0,0,0.45)' : 'none' }}
        >{deck ? 'Fechar o Ourox' : 'Sair do Big Picture'}</button>
      </aside>
    </>
  )
}

/** Aviso no modo normal quando se liga um comando (proposta v8: "Comando ligado"). */
export function ControllerPrompt({ g, onYes, onNo, always, onAlways }: { g: PadGlyphs; onYes: () => void; onNo: () => void; always: boolean; onAlways: (v: boolean) => void }): JSX.Element {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(5,6,8,0.5)', fontFamily: 'Inter, system-ui, sans-serif', color: '#F2F3F7' }}>
      <style>{BP_CSS}</style>
      <div className="bp-glass-dark" role="dialog" aria-modal="true" aria-labelledby="bp-prompt-title" style={{ width: 460, borderRadius: 30, padding: 30, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
        <div aria-hidden="true" style={{ width: 72, height: 72, borderRadius: 22, background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="42" height="30" viewBox="0 0 42 30"><path d="M11 3h20c5 0 8 4 9 9l1.5 9c.7 4-2 7-5.5 7-2.6 0-4.2-1.6-5.6-3.6L28.5 22h-15l-1.9 2.4C10.2 26.4 8.6 28 6 28c-3.5 0-6.2-3-5.5-7L2 12c1-5 4-9 9-9z" fill="none" stroke="#fff" strokeWidth="2" /><path d="M11 10v8M7 14h8" stroke="#fff" strokeWidth="2" strokeLinecap="round" /><circle cx="30" cy="11.5" r="1.8" fill="#fff" /><circle cx="34" cy="15.5" r="1.8" fill="#fff" /></svg>
        </div>
        <span id="bp-prompt-title" style={{ fontSize: 22, fontWeight: 800 }}>{g.name} ligado</span>
        <span style={{ fontSize: 15, color: '#C9CED8', lineHeight: 1.5 }}>Queres mudar para o Big Picture? Podes voltar a qualquer momento em Sair do Big Picture.</span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%', marginTop: 6 }}>
          <button type="button" className="bp-btn" onClick={onYes} autoFocus style={{ height: 52, borderRadius: 999, background: '#fff', color: '#0B0C10', fontSize: 16, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10}}>
            <span style={{ filter: 'invert(1)' }}><PadGlyph g={g} which="confirm" size={26} /></span>Mudar para o Big Picture
          </button>
          <button type="button" className="bp-btn" onClick={onNo} style={{ height: 52, borderRadius: 999, background: 'rgba(255,255,255,0.10)', color: '#fff', fontSize: 16, fontWeight: 700, border: '1px solid rgba(255,255,255,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <PadGlyph g={g} which="back" size={26} />Agora não
          </button>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, color: '#C9CED8', marginTop: 4, cursor: 'pointer' }}>
          <input type="checkbox" checked={always} onChange={(e) => onAlways(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#8CA9FF' }} />
          Mudar sempre, sem perguntar
        </label>
      </div>
    </div>
  )
}
