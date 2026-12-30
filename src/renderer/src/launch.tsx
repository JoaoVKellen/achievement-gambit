import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ActivityView, GameCard, LaunchResult, Platform } from '../../shared/api'
import type { EmulatorId } from '../../shared/emulation'
import { systemInfo } from '../../shared/emulation'
import { ProgressBar } from './components/ProgressBar'
import { PlatformLabel } from './components/PlatformLabel'
import { PlayButton } from './components/PlayButton'
import { PadHints } from './bigpicture/padWindow'
import { usePop } from './components/motion'
import { LaunchStage, STAGE_OUT_MS } from './components/LaunchStage'
import { artOrigin, trackOrigin, type OriginRect } from './origin'
import { api, launchMessage, nativeExeMessage } from './data'
import { glass, rad } from './glass'
import { PLATFORM_SHORT, solidFor, useTheme } from './theme'

export type LaunchKind = 'play' | 'install'
export type LaunchGame = Pick<
  GameCard,
  'id' | 'name' | 'platforms' | 'preferredPlatform' | 'chosenPlatform' | 'installedPlatforms' | 'installed'
>

/** Lojas por onde dá para jogar (onde está instalado) ou para instalar este jogo. */
export function launchChoices(g: LaunchGame, kind: LaunchKind): Platform[] {
  if (kind === 'play') {
    if (g.installedPlatforms.length > 0) return g.installedPlatforms
    const p = g.preferredPlatform ?? g.platforms[0]
    return p ? [p] : []
  }
  return g.platforms.filter((p) => p !== 'native' && p !== 'emulacao')
}

/** A loja a usar sem perguntar, 'perguntar' quando há várias e nenhuma lembrada, ou null se não há nenhuma. */
export function pickPlatform(g: LaunchGame, kind: LaunchKind): Platform | 'perguntar' | null {
  const c = launchChoices(g, kind)
  if (c.length === 0) return null
  if (g.chosenPlatform && c.includes(g.chosenPlatform)) return g.chosenPlatform
  if (c.length === 1) return c[0]
  return 'perguntar'
}

/** Lojas de consola: os jogos não se lançam no PC, o botão abre a loja da consola. */
export const CONSOLE_PLATFORMS: Platform[] = ['psn', 'nintendo']

/** Jogo só sem loja (secção Nativo): lança-se pelo executável escolhido. */
export function isNativeOnly(g: Pick<LaunchGame, 'platforms'>): boolean {
  return g.platforms.every((p) => p === 'native')
}

/** Jogo de consola que só se abre por um emulador do jogador. */
export function isEmulatedOnly(g: Pick<LaunchGame, 'platforms'>): boolean {
  return g.platforms.length > 0 && g.platforms.every((p) => p === 'emulacao')
}

/** "Jogar", "Instalar", "Escolher executável" (jogo sem loja sem .exe) ou, para jogos só de consola, "Ver na loja". */
export function actionLabel(g: LaunchGame): 'Jogar' | 'Instalar' | 'Ver na loja' | 'Escolher executável' {
  if (g.installed || isEmulatedOnly(g)) return 'Jogar'
  if (isNativeOnly(g)) return 'Escolher executável'
  const c = launchChoices(g, 'install')
  return c.length > 0 && c.every((p) => CONSOLE_PLATFORMS.includes(p)) ? 'Ver na loja' : 'Instalar'
}

/** Loja que aparece no cartão e no botão principal. */
export function mainPlatform(g: LaunchGame): Platform | null {
  const c = launchChoices(g, g.installed ? 'play' : 'install')
  if (g.chosenPlatform && c.includes(g.chosenPlatform)) return g.chosenPlatform
  if (g.preferredPlatform && c.includes(g.preferredPlatform)) return g.preferredPlatform
  return c[0] ?? g.preferredPlatform ?? g.platforms[0] ?? null
}

interface LaunchApi {
  /** Jogar (se instalado) ou Instalar; pergunta a loja quando há várias e nenhuma foi lembrada. */
  start(g: LaunchGame, kind?: LaunchKind, platform?: Platform): Promise<void>
}

const LaunchContext = createContext<LaunchApi | null>(null)

interface ActivitiesApi {
  /** instalações e arranques a decorrer */
  items: ActivityView[]
  /** volta a mostrar o pop-up de uma instalação recolhida na ilha */
  show(id: number): void
  /** a ilha da barra de título está à vista; devolve a função que o desfaz */
  useIsland(): () => void
}
const NO_ACTIVITIES: ActivitiesApi = { items: [], show: () => undefined, useIsland: () => () => undefined }
const ActivitiesContext = createContext<ActivitiesApi>(NO_ACTIVITIES)
export const useActivities = (): ActivitiesApi => useContext(ActivitiesContext)

/** Como useLauncher, mas sem erro fora do LaunchProvider (ecrãs testados sozinhos). */
export function useLauncherOptional(): LaunchApi | null {
  return useContext(LaunchContext)
}

export function useLauncher(): LaunchApi {
  const ctx = useContext(LaunchContext)
  if (!ctx) throw new Error('useLauncher fora do LaunchProvider')
  return ctx
}

interface Pending {
  game: LaunchGame
  kind: LaunchKind
  choices: Platform[]
}

/** Jogo de emulação com vários emuladores para o sistema e nenhum escolhido. */
interface EmuPending {
  game: LaunchGame
  systemName: string
  emulators: { id: EmulatorId; name: string }[]
}

export function LaunchProvider({ children }: { children: ReactNode }): JSX.Element {
  const [pending, setPending] = useState<Pending | null>(null)
  const [emuPending, setEmuPending] = useState<EmuPending | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [poke, setPoke] = useState(0)
  /** jogo em que se carregou em Jogar, e de onde: o ecrã de partida espera pela atividade dele */
  const [armed, setArmed] = useState<{ gameId: number; origin: OriginRect | null } | null>(null)
  const [items, setItems] = useState<ActivityView[]>([])
  const [island, setIsland] = useState(false)
  /** instalações cujo pop-up já se recolheu na ilha */
  const [tucked, setTucked] = useState<number[]>([])
  const show = useCallback((id: number) => setTucked((xs) => xs.filter((x) => x !== id)), [])
  const useIsland = useCallback(() => { setIsland(true); return () => setIsland(false) }, [])
  const tuck = useCallback((id: number) => setTucked((xs) => (xs.includes(id) ? xs : [...xs, id])), [])
  const activities = useMemo(() => ({ items, show, useIsland }), [items, show, useIsland])
  useEffect(trackOrigin, [])
  const arm = useCallback((gameId: number, origin: OriginRect | null) => setArmed({ gameId, origin }), [])

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 7000)
    return () => clearTimeout(t)
  }, [error])

  const run = useCallback(async (g: LaunchGame, kind: LaunchKind, p?: Platform): Promise<void> => {
    setError(null)
    // agora: a loja pode demorar a responder e a lista pode entretanto mexer-se
    const origin = artOrigin(g.id)
    try {
      const r: LaunchResult = kind === 'play' ? await api().play(g.id, p) : await api().install(g.id, p as Platform)
      if (r.error === 'escolher-emulador' && r.emulators && r.emulators.length > 0) {
        setEmuPending({ game: g, systemName: r.system ? systemInfo(r.system).name : 'este sistema', emulators: r.emulators })
        return
      }
      setError(launchMessage(r))
      if (r.ok && kind === 'play') arm(g.id, origin)
    } catch {
      setError('Não foi possível abrir o jogo.')
    }
    setPoke((n) => n + 1)
  }, [arm])

  const start = useCallback(
    async (g: LaunchGame, kind: LaunchKind = g.installed ? 'play' : 'install', platform?: Platform): Promise<void> => {
      // jogo sem loja e sem executável: escolhe-se o .exe (depois o botão passa a Jogar)
      if (!g.installed && isNativeOnly(g)) {
        setError(null)
        try {
          setError(nativeExeMessage(await api().chooseGameExe(g.id)))
        } catch {
          setError('Não foi possível escolher o executável.')
        }
        return
      }
      if (platform) return run(g, kind, platform)
      // jogo de consola só por emulação: abre sempre pelo emulador (se o ficheiro faltar, diz porquê)
      if (isEmulatedOnly(g)) return run(g, 'play', 'emulacao')
      const pick = pickPlatform(g, kind)
      if (pick === 'perguntar') {
        setPending({ game: g, kind, choices: launchChoices(g, kind) })
        return
      }
      if (pick === null) {
        if (kind === 'play') return run(g, kind)
        setError('Este jogo não tem nenhuma loja onde o instalar.')
        return
      }
      return run(g, kind, pick)
    },
    [run]
  )

  const value = useMemo(() => ({ start }), [start])

  return (
    <LaunchContext.Provider value={value}>
      <ActivitiesContext.Provider value={activities}>{children}</ActivitiesContext.Provider>
      {pending && (
        <StoreChoice
          pending={pending}
          onCancel={() => setPending(null)}
          onChoose={(p, remember) => {
            const { game, kind } = pending
            setPending(null)
            if (remember) void api().setChosenPlatform(game.id, p).catch(() => undefined)
            void run(game, kind, p)
          }}
        />
      )}
      {emuPending && (
        <EmulatorChoice
          pending={emuPending}
          onCancel={() => setEmuPending(null)}
          onChoose={(id, remember) => {
            const { game } = emuPending
            const origin = artOrigin(game.id)
            setEmuPending(null)
            setError(null)
            void api().playEmulated(game.id, id, remember)
              .then((r) => { setError(launchMessage(r)); if (r.ok) arm(game.id, origin) }, () => setError('Não foi possível abrir o jogo.'))
              .finally(() => setPoke((n) => n + 1))
          }}
        />
      )}
      <Stage armed={armed} items={items} onDone={() => setArmed(null)} />
      <ActivityToasts poke={poke} error={error} onCloseError={() => setError(null)} onItems={setItems} quiet={armed?.gameId ?? null}
        tucked={island ? tucked : NONE} onTuck={island ? tuck : undefined} />
    </LaunchContext.Provider>
  )
}

const NONE: number[] = []
/** tempo que o pop-up de uma instalação fica aberto antes de se recolher na ilha */
export const TUCK_AFTER_MS = 7000

/** Mostra o ecrã de partida enquanto o jogo escolhido está a abrir, e deixa-o sair com calma. */
function Stage({ armed, items, onDone }: { armed: { gameId: number; origin: OriginRect | null } | null; items: ActivityView[]; onDone: () => void }): JSX.Element | null {
  const live = armed ? items.find((a) => a.gameId === armed.gameId && a.kind === 'play') ?? null : null
  const [shown, setShown] = useState<{ activity: ActivityView; origin: OriginRect | null } | null>(null)
  const opening = live?.phase === 'a-iniciar'
  useEffect(() => {
    if (live && armed && (opening || shown?.activity.id === live.id)) setShown({ activity: live, origin: armed.origin })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, armed, opening])
  useEffect(() => {
    if (!shown || opening) return
    const h = setTimeout(() => { setShown(null); onDone() }, STAGE_OUT_MS)
    return () => clearTimeout(h)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown !== null, opening])
  if (!shown) return null
  return <LaunchStage key={shown.activity.id} activity={shown.activity} title={activityText(shown.activity).title} origin={shown.origin} leaving={!opening} onClose={onDone} />
}

/** Pop-up a perguntar a loja quando o jogo está em várias. */
export function StoreChoice({
  pending, onChoose, onCancel
}: { pending: Pending; onChoose: (p: Platform, remember: boolean) => void; onCancel: () => void }): JSX.Element {
  const t = useTheme()
  const [remember, setRemember] = useState(false)
  const { game, kind, choices } = pending
  // começa na loja da última vez
  const [last, setLast] = useState<Platform | null>(null)
  const buttons = useRef<Partial<Record<Platform, HTMLButtonElement | null>>>({})
  useEffect(() => {
    if (kind !== 'play') return
    let on = true
    api().getLastStore(game.id).then((p) => { if (on && p && buttons.current[p]) { setLast(p); buttons.current[p]?.focus() } }, () => undefined)
    return () => { on = false }
  }, [game.id, kind])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  const pop = usePop()
  const verb = kind === 'play' ? 'jogar' : 'instalar'
  return (
    <div
      className="ag-scrim" onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)' }}
    >
      <div
        className="ag-pane" ref={pop} role="dialog" aria-modal="true" aria-label={`Escolher a loja para ${verb} ${game.name}`}
        style={{ ...glass(t, true), width: 380, maxWidth: 'calc(100vw - 48px)', padding: 22, borderRadius: rad(20), display: 'flex', flexDirection: 'column', gap: 14, color: t.text }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Onde queres {verb}?</div>
          <div style={{ marginTop: 4, fontSize: 13, color: t.sub }}>{game.name} está em {choices.length} lojas.</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {choices.map((p, i) => (
            <button
              key={p} type="button" ref={(el) => { buttons.current[p] = el }} autoFocus={i === 0} onClick={() => onChoose(p, remember)} className="ag-chip"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44, padding: '0 16px', borderRadius: rad(12),
                border: `1px solid ${t.edge}`, background: t.accentSoft, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer'
              }}
            >
              <PlatformLabel p={p} size={16} />
              <span style={{ fontSize: 12, fontWeight: 500, color: t.sub }}>
                {p === last ? 'Última vez aqui' : kind === 'play' ? 'Jogar' : 'Instalar'}
              </span>
            </button>
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub, cursor: 'pointer' }}>
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Lembrar a escolha para este jogo
        </label>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <PadHints confirm={kind === 'play' ? 'Jogar' : 'Instalar'} back="Cancelar" search="Lembrar" />
          <button
            type="button" data-cancelar="" onClick={onCancel}
            style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer', marginLeft: 'auto' }}
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

/** Pop-up a perguntar o emulador quando há vários para o sistema do jogo. */
export function EmulatorChoice({
  pending, onChoose, onCancel
}: { pending: EmuPending; onChoose: (id: EmulatorId, remember: boolean) => void; onCancel: () => void }): JSX.Element {
  const t = useTheme()
  const [remember, setRemember] = useState(true)
  const { game, systemName, emulators } = pending
  const pop = usePop()
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])
  return (
    <div
      className="ag-scrim" onClick={(e) => { if (e.target === e.currentTarget) onCancel() }}
      style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.35)' }}
    >
      <div
        className="ag-pane" ref={pop} role="dialog" aria-modal="true" aria-label={`Escolher o emulador para jogar ${game.name}`}
        style={{ ...glass(t, true), width: 380, maxWidth: 'calc(100vw - 48px)', padding: 22, borderRadius: rad(20), display: 'flex', flexDirection: 'column', gap: 14, color: t.text }}
      >
        <div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Com que emulador?</div>
          <div style={{ marginTop: 4, fontSize: 13, color: t.sub }}>Tens {emulators.length} emuladores para {systemName}.</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {emulators.map((e, i) => (
            <button
              key={e.id} type="button" autoFocus={i === 0} onClick={() => onChoose(e.id, remember)} className="ag-chip"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44, padding: '0 16px', borderRadius: rad(12),
                border: `1px solid ${t.edge}`, background: t.accentSoft, color: t.text, font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer'
              }}
            >
              <span>{e.name}</span>
              <span style={{ fontSize: 12, fontWeight: 500, color: t.sub }}>Jogar</span>
            </button>
          ))}
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: t.sub, cursor: 'pointer' }}>
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Lembrar a escolha para os jogos de {systemName}
        </label>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <PadHints confirm="Jogar" back="Cancelar" search="Lembrar" />
          <button
            type="button" data-cancelar="" onClick={onCancel}
            style={{ height: 34, padding: '0 14px', borderRadius: rad(999), border: `1px solid ${t.edge}`, background: 'transparent', color: t.text, font: 'inherit', fontSize: 13, cursor: 'pointer', marginLeft: 'auto' }}
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}

function fmtGb(bytes: number): string {
  return `${(bytes / 1024 ** 3).toLocaleString('pt-PT', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} GB`
}

/** A loja (ou o executável) não abriu o jogo a tempo: o que costuma ser e o que fazer. */
const NO_SIGNAL: Partial<Record<Platform, { app: string; sub?: string }>> = {
  steam: { app: 'Steam' },
  epic: { app: 'Epic Games Launcher' },
  ea: { app: 'EA app', sub: 'EA Play' },
  ubisoft: { app: 'Ubisoft Connect', sub: 'Ubisoft+' },
  gog: { app: 'GOG Galaxy' },
  xbox: { app: 'app Xbox', sub: 'Game Pass' },
  battlenet: { app: 'Battle.net' },
  rockstar: { app: 'Rockstar Games Launcher' }
}

export function noSignalText(platform: Platform): { title: string; detail: string } {
  if (platform === 'emulacao') return { title: 'O emulador não abriu o jogo', detail: 'Abre o emulador uma vez sozinho para ver se precisa de alguma configuração. Em Definições › Emulação podes escolher outro.' }
  if (platform === 'native') return { title: 'O jogo não abriu', detail: 'O executável não arrancou. Em Opções do jogo podes escolher outro.' }
  const store = PLATFORM_SHORT[platform]
  const n = NO_SIGNAL[platform]
  if (!n) return { title: 'O jogo não abriu', detail: `Vê se a ${store} está à espera de alguma coisa (login, atualização).` }
  const sub = n.sub ? ` Se veio do ${n.sub}, a subscrição tem de estar ativa.` : ''
  return {
    title: `A ${store} não abriu o jogo`,
    detail: `Confirma que entraste na ${n.app} com a conta que tem o jogo.${sub} Se a loja estiver a atualizar, espera um pouco.`
  }
}

/** Texto do pop-up para cada fase. */
export function activityText(a: ActivityView): { title: string; detail: string | null } {
  const store = PLATFORM_SHORT[a.platform]
  switch (a.phase) {
    case 'a-abrir':
      return { title: `A abrir a ${store}…`, detail: a.platform === 'steam' ? 'Confirma a instalação na janela da Steam.' : null }
    case 'a-instalar':
      return {
        title: `A instalar na ${store}…`,
        detail: a.percent !== null
          ? `${a.percent}%${a.bytesDone !== null && a.bytesTotal !== null ? ` · ${fmtGb(a.bytesDone)} de ${fmtGb(a.bytesTotal)}` : ''}`
          : 'Podes continuar a usar a app. Avisamos quando acabar.'
      }
    case 'instalado':
      return { title: 'Instalado', detail: 'Pronto a jogar.' }
    case 'a-iniciar':
      return { title: a.platform === 'emulacao' ? 'A abrir o emulador…' : `A iniciar pela ${store}…`, detail: null }
    case 'a-jogar':
      return { title: 'Bom jogo!', detail: 'A sessão está a ser contada.' }
    case 'sem-sinal':
      return noSignalText(a.platform)
  }
}

/** Pop-ups discretos no canto: instalações e arranques em curso, e erros ao abrir. */
export function ActivityToasts({
  poke, error, onCloseError, onItems, quiet = null, tucked = NONE, onTuck
}: {
  poke: number; error: string | null; onCloseError: () => void
  /** as atividades a decorrer, a cada leitura */
  onItems?: (items: ActivityView[]) => void
  /** jogo cujo arranque já enche a janela: o pop-up dele não aparece por cima */
  quiet?: number | null
  /** instalações recolhidas na ilha */
  tucked?: number[]
  onTuck?: (id: number) => void
}): JSX.Element | null {
  const t = useTheme()
  const [items, setItems] = useState<ActivityView[]>([])
  const launcher = useContext(LaunchContext)
  const seq = useRef(0)

  const load = useCallback(() => {
    const n = ++seq.current
    api().getActivities().then((a) => { if (n === seq.current) setItems(a) }, () => undefined)
  }, [])

  useEffect(load, [load, poke])
  useEffect(() => api().onDataChanged(load), [load])
  // só pergunta ao núcleo enquanto há alguma coisa a decorrer
  useEffect(() => {
    if (items.length === 0) return
    const id = setInterval(load, 1000)
    return () => clearInterval(id)
  }, [items.length, load])

  const tell = useRef(onItems)
  tell.current = onItems
  useEffect(() => { tell.current?.(items) }, [items])
  const listed = items.filter((a) => !(a.gameId === quiet && a.phase === 'a-iniciar') && !(a.phase === 'a-instalar' && tucked.includes(a.id)))
  const open = onTuck ? listed.filter((a) => a.phase === 'a-instalar').map((a) => a.id).join(',') : ''
  useEffect(() => {
    if (!open || !onTuck) return
    const h = setTimeout(() => open.split(',').forEach((id) => onTuck(Number(id))), TUCK_AFTER_MS)
    return () => clearTimeout(h)
  }, [open, onTuck])
  if (listed.length === 0 && !error) return null
  const close = (id: number): void => {
    setItems((xs) => xs.filter((x) => x.id !== id))
    void api().dismissActivity(id).catch(() => undefined)
  }
  return (
    <div style={{ position: 'fixed', top: 48, right: 20, zIndex: 55, display: 'flex', flexDirection: 'column', gap: 10, width: 340, maxWidth: 'calc(100vw - 40px)' }}>
      {error && (
        <div style={{ ...glass(t, true), borderRadius: rad(16), padding: '12px 14px', display: 'flex', gap: 10, alignItems: 'flex-start', color: t.text }}>
          <span role="alert" style={{ flex: 1, fontSize: 13 }}>{error}</span>
          <CloseButton onClick={onCloseError} />
        </div>
      )}
      {listed.map((a) => {
        const { title, detail } = activityText(a)
        const art = a.steamAppId !== null ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${a.steamAppId}/header.jpg` : a.coverUrl
        const busy = a.phase === 'a-abrir' || a.phase === 'a-instalar' || a.phase === 'a-iniciar'
        return (
          <div
            key={a.id} role="status" aria-label={`${title} ${a.gameName}`}
            style={{ ...glass(t, true), borderRadius: rad(16), overflow: 'hidden', display: 'flex', flexDirection: 'column', color: t.text }}
          >
            <div style={{ display: 'flex', gap: 12, padding: 12, alignItems: 'center' }}>
              <div
                aria-hidden="true"
                style={{ flex: '0 0 auto', width: 72, height: 34, borderRadius: rad(8), background: art ? `center / cover url("${art}") ${solidFor(a.gameId)}` : solidFor(a.gameId) }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: t.accentText }}>{title}</div>
                <div style={{ fontSize: 14, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.gameName}</div>
                {detail && <div style={{ fontSize: 12, color: t.sub, marginTop: 2 }}>{detail}</div>}
              </div>
              {a.phase === 'instalado' && launcher ? (
                <PlayButton size="sm" onClick={() => {
                  close(a.id)
                  void launcher.start(
                    { id: a.gameId, name: a.gameName, platforms: [a.platform], preferredPlatform: a.platform, chosenPlatform: null, installedPlatforms: [a.platform], installed: true },
                    'play', a.platform
                  )
                }} />
              ) : (
                <CloseButton onClick={() => close(a.id)} />
              )}
            </div>
            {busy && (
              a.percent !== null
                ? <div style={{ display: 'flex' }}><ProgressBar value={a.percent} max={100} height={3} /></div>
                : <div className="ag-indeterminate" aria-hidden="true" style={{ height: 3, color: t.accentBtn }} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function CloseButton({ onClick }: { onClick: () => void }): JSX.Element {
  const t = useTheme()
  return (
    <button
      type="button" aria-label="Fechar" onClick={onClick}
      style={{ flex: '0 0 auto', width: 24, height: 24, borderRadius: rad(999), border: 0, background: 'transparent', color: t.sub, font: 'inherit', fontSize: 16, lineHeight: 1, cursor: 'pointer' }}
    >
      ×
    </button>
  )
}
