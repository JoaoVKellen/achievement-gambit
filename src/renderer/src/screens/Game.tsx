import { useEffect, useState } from 'react'
import type { GameView, Platform } from '../../../shared/api'
import { AchievementRow } from '../components/AchievementRow'
import { AboutTab, GalleryTab, RequirementsTab } from '../components/GameDetails'
import { BuyTab } from '../components/BuyTab'
import { IconBack, IconPlay } from '../components/Icons'
import { NativeOptions } from '../components/NativeOptions'
import { EmulationOptions } from '../components/EmulationOptions'
import { OriginBadge } from '../components/OriginBadge'
import { PlatformLabel, emulationText } from '../components/PlatformLabel'
import { Empty, Panel, Screen, Segmented, StatTile } from '../components/ui'
import { api, gameKey, nativeExeMessage, useData } from '../data'
import { useAmbientArt } from '../ambient'
import { actionLabel, isEmulatedOnly, launchChoices, mainPlatform, useLauncher } from '../launch'
import { capitalize, fmtDay, fmtHours, fmtNum } from '../format'
import { PLATFORM_NAMES, solidFor, useTheme } from '../theme'

type Filter = 'todas' | 'desbloqueadas' | 'por-fazer'
type Tab = 'conquistas' | 'acerca' | 'galeria' | 'requisitos' | 'comprar'

const steamImg = (appId: number, file: string): string =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`

/** library_hero.jpg, depois header.jpg, depois cor sólida. */
export function bannerSources(g: Pick<GameView, 'steamAppId' | 'coverUrl'>): string[] {
  if (g.steamAppId !== null) return [steamImg(g.steamAppId, 'library_hero.jpg'), steamImg(g.steamAppId, 'header.jpg')]
  return g.coverUrl ? [g.coverUrl] : []
}

function Banner({ game }: { game: GameView }): JSX.Element {
  const sources = bannerSources(game)
  const [stage, setStage] = useState(0)
  useEffect(() => setStage(0), [game.id, game.steamAppId, game.coverUrl])
  const src = sources[stage]
  // a arte do cartão já está carregada: fica por baixo até a grande chegar, para o banner nunca abrir vazio
  const base = stage === 0 && sources.length > 1 ? sources[1] : null
  const [loaded, setLoaded] = useState<string | null>(null)
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: solidFor(game.id) }} />
      {base && (
        <img
          key={`base:${base}`} src={base} alt="" decoding="sync" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      )}
      {src && (
        <img
          key={src} src={src} alt="" data-testid="game-banner" decoding="sync" onLoad={() => setLoaded(src)} onError={() => setStage((s) => s + 1)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: base && loaded !== src ? 0 : 1, transition: 'opacity .35s ease' }}
        />
      )}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.25) 55%, rgba(0,0,0,0) 100%)' }} />
    </>
  )
}

const COVER_ERRORS: Record<'cancelado' | 'vazio' | 'grande' | 'formato' | 'steam', string | null> = {
  cancelado: null,
  vazio: 'Esse ficheiro está vazio.',
  grande: 'A imagem tem de ter menos de 8 MB.',
  formato: 'Só dá para usar PNG, JPG, WebP ou GIF.',
  steam: 'Os jogos da Steam usam sempre a imagem da Steam.'
}

/** lojas de PC (um jogo delas pode estar instalado sem a app o ver) */
const PC_STORE_PLATFORMS: Platform[] = ['steam', 'epic', 'gog', 'ubisoft', 'ea', 'xbox', 'battlenet', 'rockstar']

export function Game({ id, onBack, backLabel = 'Biblioteca', onOpenSettings }: { id: number; onBack: () => void; backLabel?: string; onOpenSettings?: () => void }): JSX.Element {
  const t = useTheme()
  const { data: game, error } = useData((a) => a.getGame(id), [id], gameKey(id))
  const [filter, setFilter] = useState<Filter>('todas')
  const [tab, setTab] = useState<Tab>('conquistas')
  const [showOptions, setShowOptions] = useState(false)
  const [coverNote, setCoverNote] = useState<string | null>(null)
  // { d } para distinguir "a carregar" (null) de "a loja não tem página" ({ d: null })
  const store = useData((a) => a.getGameDetails(id).then((d) => ({ d })), [id], `details:${id}`)
  const details = store.data?.d ?? null
  useEffect(() => setTab('conquistas'), [id])
  const launch = useLauncher()
  useAmbientArt(game ? (game.steamAppId !== null ? steamImg(game.steamAppId, 'header.jpg') : game.coverUrl) : null)

  if (error && !game) return <Screen><p style={{ color: t.sub }}>Não foi possível abrir este jogo.</p></Screen>
  if (!game) return <Screen>{null}</Screen>

  const keep = (unlocked: boolean): boolean => filter === 'todas' || (filter === 'desbloqueadas') === unlocked
  const official = game.official.filter((a) => keep(a.unlockedAt !== null))
  const app = game.app.filter((a) => keep(a.unlockedAt !== null))
  const xp = [...game.official, ...game.app].reduce((n, a) => n + (a.unlockedAt !== null ? a.xp : 0), 0)
  const primary: Platform | null = mainPlatform(game)
  const choices = launchChoices(game, game.installed ? 'play' : 'install')
  // com uma loja lembrada, as outras ficam como "Jogar na X"; sem ela, o botão principal pergunta
  const others = game.installed && game.chosenPlatform ? choices.filter((p) => p !== primary) : []
  const chip = { padding: '4px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.16)', color: '#FFFFFF', fontSize: 12, fontWeight: 600 } as const

  return (
    <Screen gap={24} top={28}>
      <button type="button" onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 500, color: t.accentText, cursor: 'pointer' }}>
        <IconBack />{backLabel}
      </button>

      <section data-game-art={game.id} style={{ position: 'relative', overflow: 'hidden', borderRadius: 20, padding: 32, boxSizing: 'border-box', minHeight: 320, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 16 }}>
        <Banner game={game} />
        <div style={{ position: 'relative', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {game.platforms.map((p) => <span key={p} style={chip}><PlatformLabel p={p} label={p === 'emulacao' ? emulationText(game.emulation) : undefined} /></span>)}
          <span style={chip}>{game.installed ? 'Instalado' : 'Não instalado'}</span>
        </div>
        <h1 style={{ position: 'relative', margin: 0, color: '#FFFFFF', fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{game.name}</h1>
        {details?.shortDescription && (
          <p style={{ position: 'relative', margin: 0, maxWidth: 720, color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {details.shortDescription}
          </p>
        )}
        <div style={{ position: 'relative', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {game.installed || isEmulatedOnly(game) ? (
            <button type="button" onClick={() => void launch.start(game, 'play')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 22px', border: 0, borderRadius: 12, background: '#FFFFFF', color: '#1C1C1E', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
              <IconPlay />Jogar
            </button>
          ) : game.native ? (
            <button type="button" onClick={() => void launch.start(game)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 22px', border: 0, borderRadius: 12, background: '#FFFFFF', color: '#1C1C1E', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
              Escolher executável
            </button>
          ) : choices.length > 0 ? (
            <button type="button" onClick={() => void launch.start(game, 'install')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 22px', border: 0, borderRadius: 12, background: '#FFFFFF', color: '#1C1C1E', font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer' }}>
              {actionLabel(game)}
            </button>
          ) : null}
          {!game.installed && !game.native && !isEmulatedOnly(game) && game.platforms.some((p) => PC_STORE_PLATFORMS.includes(p)) && (
            <button type="button" title="Se o jogo já está instalado e a app não o vê, aponta o .exe e o Jogar passa a abri-lo"
              onClick={() => {
                setCoverNote(null)
                void api().chooseGameExe(game.id).then((r) => setCoverNote(nativeExeMessage(r)), () => setCoverNote('Não foi possível escolher o executável.'))
              }}
              style={{ height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
              Já instalado? Escolher .exe
            </button>
          )}
          {game.installed && others.map((p) => (
            <button key={p} type="button" onClick={() => void launch.start(game, 'play', p)}
              style={{ height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>Jogar na <PlatformLabel p={p} size={16} /></span>
            </button>
          ))}
          {(game.native || game.emulation) && (
            <button type="button" aria-expanded={showOptions} onClick={() => setShowOptions((v) => !v)}
              style={{ height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: showOptions ? 'rgba(255,255,255,0.16)' : 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
              Opções
            </button>
          )}
          {game.steamAppId === null && (
            <button type="button"
              onClick={() => {
                setCoverNote(null)
                void api().setGameCover(game.id, 'escolher').then((r) => setCoverNote(r.ok ? null : COVER_ERRORS[r.error]), () => setCoverNote('Não foi possível mudar a imagem.'))
              }}
              style={{ height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
              Mudar imagem
            </button>
          )}
          {game.steamAppId === null && game.coverUrl?.startsWith('gambit-capa:') && (
            <button type="button"
              onClick={() => { setCoverNote(null); void api().setGameCover(game.id, 'automatica').catch(() => undefined) }}
              style={{ height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
              Imagem automática
            </button>
          )}
          {game.steamAppId !== null && (
            <a href={`https://steamdb.info/app/${game.steamAppId}/`} target="_blank" rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 12, background: 'transparent', color: '#FFFFFF', fontSize: 15, fontWeight: 500, textDecoration: 'none', boxSizing: 'border-box' }}>
              Ver no SteamDB
            </a>
          )}
        </div>
        {coverNote && <p role="alert" style={{ position: 'relative', margin: 0, fontSize: 13, color: '#FFFFFF' }}>{coverNote}</p>}
        {game.chosenPlatform && choices.length > 1 && (
          <p style={{ position: 'relative', margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>
            Loja lembrada: {PLATFORM_NAMES[game.chosenPlatform]} ·{' '}
            <button
              type="button" onClick={() => void api().setChosenPlatform(game.id, null).catch(() => undefined)}
              style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: '#FFFFFF', textDecoration: 'underline', cursor: 'pointer' }}
            >
              Perguntar sempre
            </button>
          </p>
        )}
      </section>

      {game.native && showOptions && <NativeOptions game={game} onRemoved={onBack} />}
      {!game.native && game.emulation && showOptions && <EmulationOptions game={game} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        <StatTile label="Tempo de jogo" value={fmtHours(game.hoursPlayed)} />
        <StatTile label="Última sessão" value={game.lastPlayedAt === null ? 'Nunca' : capitalize(fmtDay(game.lastPlayedAt))} />
        <StatTile label="Conquistas oficiais" value={`${fmtNum(game.achievementsUnlocked)} / ${fmtNum(game.achievementsTotal)}`} />
        <StatTile label="XP ganho neste jogo" value={fmtNum(xp)} color={t.accentText} />
      </div>

      <Segmented
        label="Secções do jogo" value={tab} onChange={setTab}
        options={[
          { value: 'conquistas', label: 'Conquistas' },
          { value: 'acerca', label: 'Acerca de' },
          { value: 'galeria', label: details ? `Galeria (${details.movies.length + details.screenshots.length})` : 'Galeria' },
          { value: 'requisitos', label: 'Requisitos' },
          { value: 'comprar', label: 'Comprar' }
        ]}
      />

      {tab === 'comprar' && <BuyTab gameId={game.id} onOpenSettings={onOpenSettings} />}
      {tab !== 'conquistas' && tab !== 'comprar' && store.data === null && !store.error && <Panel><Empty>A carregar a página da loja…</Empty></Panel>}
      {tab !== 'conquistas' && tab !== 'comprar' && store.data === null && store.error && <Panel><Empty>Não foi possível ler a página da loja. Tenta mais tarde.</Empty></Panel>}
      {tab === 'acerca' && store.data !== null && <AboutTab details={details} />}
      {tab === 'galeria' && store.data !== null && <GalleryTab details={details} />}
      {tab === 'requisitos' && store.data !== null && <RequirementsTab details={details} />}

      {tab === 'conquistas' && (<>
      <Segmented
        label="Filtrar conquistas" value={filter} onChange={setFilter}
        options={[{ value: 'todas', label: 'Todas' }, { value: 'desbloqueadas', label: 'Desbloqueadas' }, { value: 'por-fazer', label: 'Por fazer' }]}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 24, alignItems: 'start' }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Conquistas oficiais</h2>
            {game.official[0] && <OriginBadge origin={game.official[0].origin} platform={game.official[0].platform} />}
          </div>
          <Panel>
            {official.length === 0
              ? <Empty>{game.official.length === 0 ? 'Este jogo não tem conquistas oficiais.' : 'Nenhuma conquista neste filtro.'}</Empty>
              : official.map((a, i) => <AchievementRow key={a.id} a={a} last={i === official.length - 1} />)}
          </Panel>
        </section>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Conquistas Achievement Gambit</h2>
            <OriginBadge origin="app" platform={null} />
          </div>
          <Panel>
            {app.length === 0
              ? <Empty>{game.app.length === 0 ? 'Ainda não há conquistas da app para este jogo.' : 'Nenhuma conquista neste filtro.'}</Empty>
              : app.map((a, i) => <AchievementRow key={a.id} a={a} last={i === app.length - 1} />)}
          </Panel>
        </section>
      </div>
      </>)}
    </Screen>
  )
}
