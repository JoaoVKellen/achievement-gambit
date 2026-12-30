import { rad } from '../glass'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { StoreAchievementsView, StoreGameRef } from '../../../shared/api'
import { AboutTab, GalleryTab, RequirementsTab } from '../components/GameDetails'
import { BuyTab } from '../components/BuyTab'
import { IconBack, IconCheck, IconHeart } from '../components/Icons'
import { RarityPill } from '../components/RarityPill'
import { Empty, Panel, Screen, Segmented } from '../components/ui'
import { GENERAL_ONLY, api, useData } from '../data'
import { useAmbientArt } from '../ambient'
import { Sharper } from '../components/Sharper'
import { fmtNum } from '../format'
import { useTheme } from '../theme'

export type StoreTab = 'acerca' | 'galeria' | 'requisitos' | 'conquistas' | 'comprar'

const steamImg = (appId: number, file: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`
const steamPage = (appId: number): string => `https://store.steampowered.com/app/${appId}/`

/** Jogo da Loja a abrir: appid, nome e, se o catálogo a tinha, a imagem do cartão (enquanto a Steam não responde). */
export type StoreGameOpen = StoreGameRef & { imageUrl?: string | null }

function Banner({ appId, imageUrl }: { appId: number; imageUrl?: string | null }): JSX.Element {
  const sources = [steamImg(appId, 'library_hero.jpg'), steamImg(appId, 'header.jpg'), ...(imageUrl ? [imageUrl] : [])]
  const [stage, setStage] = useState(0)
  useEffect(() => setStage(0), [appId])
  const src = sources[stage]
  return (
    <>
      <div style={{ position: 'absolute', inset: 0, background: '#1B1F2A' }} />
      {src && (
        <img
          key={src} src={src} alt="" data-testid="store-banner" onError={() => setStage((s) => s + 1)}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        />
      )}
      {stage === 0 && <Sharper key={appId} appId={appId} kind="hero" />}
      <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: 'linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.3) 55%, rgba(0,0,0,0.05) 100%)' }} />
    </>
  )
}

/** Texto das conquistas quando não há lista para mostrar. */
export function achievementsNote(v: StoreAchievementsView): string | null {
  if (v.status === 'erro') return 'Não foi possível ler as conquistas na Steam. Tenta mais tarde.'
  if (v.status === 'sem-chave') {
    return v.total > 0
      ? `Este jogo tem ${fmtNum(v.total)} ${v.total === 1 ? 'conquista' : 'conquistas'} na Steam. Para veres os nomes, guarda a chave da Steam em Definições › Lojas e contas.`
      : 'Para veres as conquistas, guarda a chave da Steam em Definições › Lojas e contas.'
  }
  return v.list.length === 0 ? 'Este jogo não tem conquistas na Steam.' : null
}

function AchievementsTab({ appId }: { appId: number }): JSX.Element {
  const t = useTheme()
  const { data, error } = useData((a) => a.getStoreAchievements(appId), [appId], undefined, GENERAL_ONLY)
  if (!data && !error) return <Panel><Empty>A ler as conquistas na Steam…</Empty></Panel>
  if (!data) return <Panel><Empty>Não foi possível ler as conquistas na Steam. Tenta mais tarde.</Empty></Panel>
  const note = achievementsNote(data)
  if (note) return <Panel><Empty>{note}</Empty></Panel>
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ fontSize: 13, color: t.sub }}>
        {fmtNum(data.list.length)} {data.list.length === 1 ? 'conquista' : 'conquistas'} na Steam, das mais comuns para as mais raras.
        Se juntares o jogo à biblioteca sem ser pela Steam, ficam lá por confirmar.
      </span>
      <Panel>
        <ul aria-label="Conquistas do jogo" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {data.list.map((a, i) => (
            <li key={`${a.name}-${i}`} className="ag-row" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? `1px solid ${t.sep}` : 'none' }}>
              {a.iconUrl
                ? <img src={a.iconUrl} alt="" width={44} height={44} loading="lazy" style={{ flex: '0 0 auto', borderRadius: rad(12), display: 'block' }} />
                : <span style={{ flex: '0 0 auto', width: 44, height: 44, borderRadius: rad(12), background: t.fill }} />}
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>{a.name}</span>
                {a.description && <span style={{ fontSize: 13, color: t.sub }}>{a.description}</span>}
              </span>
              <RarityPill pct={a.rarityPct} />
              <span style={{ flex: '0 0 auto', minWidth: 56, textAlign: 'right', fontSize: 13, fontWeight: 700, color: t.accentText }}>+{fmtNum(a.xp)} XP</span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  )
}

/**
 * Loja › página de um jogo: a página da Steam (Acerca de, galeria, requisitos), as conquistas e o comparador de
 * preços, com Comprar (na loja oficial ou nas de keys), lista de desejos e "Adicionar à biblioteca".
 */
export function StoreGame({
  game, onBack, backLabel = 'Loja', onOpenGame, onOpenSettings, initialTab = 'acerca'
}: {
  game: StoreGameOpen
  onBack: () => void
  backLabel?: string
  onOpenGame?: (id: number) => void
  onOpenSettings?: () => void
  initialTab?: StoreTab
}): JSX.Element {
  const t = useTheme()
  const ref: StoreGameRef = { appId: game.appId, title: game.title }
  const { data, error, reload } = useData((a) => a.getStoreGame(ref), [game.appId, game.title], undefined, ['loja'])
  const [tab, setTab] = useState<StoreTab>(initialTab)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const tabsRef = useRef<HTMLDivElement>(null)
  useEffect(() => { setTab(initialTab); setNote(null) }, [game.appId, initialTab])
  useAmbientArt(steamImg(game.appId, 'header.jpg'))

  const details = data?.details ?? null
  const name = data?.name ?? game.title
  const inLibrary = data?.libraryGameId ?? null
  const wishId = data?.wishlistId ?? null
  const goBuy = (): void => {
    setTab('comprar')
    window.setTimeout(() => tabsRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }), 0)
  }
  const toggleWish = (): void => {
    if (busy) return
    setBusy(true)
    const call = wishId !== null
      ? api().removeFromWishlist(wishId)
      : api().addToWishlist({ appId: game.appId, title: name, imageUrl: steamImg(game.appId, 'header.jpg') })
    call.then(reload, () => setNote('Não foi possível mudar a lista de desejos.')).finally(() => setBusy(false))
  }
  const addToLibrary = (): void => {
    if (busy) return
    setBusy(true)
    api()
      .addStoreGame({ appId: game.appId, title: name })
      .then((r) => {
        setNote(r.ok
          ? 'Juntámos o jogo à biblioteca, em Nativo. Quando o tiveres instalado, abre-o lá e usa Escolher executável.'
          : 'Este jogo já está na tua biblioteca.')
        reload()
      }, () => setNote('Não foi possível juntar o jogo à biblioteca.'))
      .finally(() => setBusy(false))
  }
  const openSteam = (): void => void api().openStoreOffer(ref, steamPage(game.appId)).catch(() => undefined)

  const ghost: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 18px', border: '1px solid rgba(255,255,255,0.4)', borderRadius: rad(12), background: 'transparent', color: '#FFFFFF', font: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }
  const chip: CSSProperties = { padding: '4px 10px', borderRadius: rad(999), background: 'rgba(255,255,255,0.16)', color: '#FFFFFF', fontSize: 12, fontWeight: 600 }
  const facts = [
    details?.releaseDate ? (details.comingSoon ? `Sai ${details.releaseDate}` : details.releaseDate) : null,
    ...(details?.genres.slice(0, 3) ?? []),
    details?.metacritic ? `Metacritic ${details.metacritic.score}` : null
  ].filter((x): x is string => !!x)

  return (
    <Screen gap={24} top={28}>
      <button type="button" onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, alignSelf: 'flex-start', border: 0, background: 'none', padding: 0, font: 'inherit', fontSize: 14, fontWeight: 500, color: t.accentText, cursor: 'pointer' }}>
        <IconBack />{backLabel}
      </button>

      <section data-testid="store-game" style={{ position: 'relative', overflow: 'hidden', borderRadius: rad(20), padding: 32, boxSizing: 'border-box', minHeight: 320, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 16 }}>
        <Banner appId={game.appId} imageUrl={game.imageUrl} />
        {facts.length > 0 && (
          <div style={{ position: 'relative', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {facts.map((f) => <span key={f} style={chip}>{f}</span>)}
          </div>
        )}
        <h1 className="ag-onimg" style={{ position: 'relative', margin: 0, color: '#FFFFFF', fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.1 }}>{name}</h1>
        {details?.shortDescription && (
          <p style={{ position: 'relative', margin: 0, maxWidth: 720, color: 'rgba(255,255,255,0.88)', fontSize: 14, lineHeight: 1.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {details.shortDescription}
          </p>
        )}
        <div style={{ position: 'relative', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" onClick={goBuy}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 44, padding: '0 22px', border: 0, borderRadius: rad(12), background: '#FFFFFF', color: '#1C1C1E', font: 'inherit', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            Comprar
          </button>
          <button type="button" onClick={toggleWish} disabled={busy || !data} aria-pressed={wishId !== null}
            style={{ ...ghost, background: wishId !== null ? 'rgba(255,255,255,0.16)' : 'transparent', opacity: !data ? 0.6 : 1 }}>
            <IconHeart filled={wishId !== null} />{wishId !== null ? 'Na lista de desejos' : 'Lista de desejos'}
          </button>
          {inLibrary !== null ? (
            <button type="button" onClick={() => onOpenGame?.(inLibrary)} disabled={!onOpenGame} style={ghost}>
              <IconCheck size={16} />Na tua biblioteca
            </button>
          ) : (
            <button type="button" onClick={addToLibrary} disabled={busy || !data} style={{ ...ghost, opacity: !data ? 0.6 : 1 }}>
              Adicionar à biblioteca
            </button>
          )}
          <button type="button" onClick={openSteam} style={ghost}>Ver na Steam</button>
        </div>
        {note && <p role="status" style={{ position: 'relative', margin: 0, fontSize: 13, color: '#FFFFFF' }}>{note}</p>}
      </section>

      <div ref={tabsRef} style={{ scrollMarginTop: 16 }}>
        <Segmented
          label="Secções do jogo da loja" value={tab} onChange={setTab}
          options={[
            { value: 'acerca', label: 'Acerca de' },
            { value: 'galeria', label: details ? `Galeria (${details.movies.length + details.screenshots.length})` : 'Galeria' },
            { value: 'requisitos', label: 'Requisitos' },
            { value: 'conquistas', label: 'Conquistas' },
            { value: 'comprar', label: 'Comprar' }
          ]}
        />
      </div>

      {tab === 'comprar' && <BuyTab store={ref} onOpenSettings={onOpenSettings} />}
      {tab === 'conquistas' && <AchievementsTab appId={game.appId} />}
      {(tab === 'acerca' || tab === 'galeria' || tab === 'requisitos') && data === null && !error && <Panel><Empty>A carregar a página da loja…</Empty></Panel>}
      {(tab === 'acerca' || tab === 'galeria' || tab === 'requisitos') && data === null && error && <Panel><Empty>Não foi possível ler a página da loja. Tenta mais tarde.</Empty></Panel>}
      {tab === 'acerca' && data !== null && <AboutTab details={details} />}
      {tab === 'galeria' && data !== null && <GalleryTab details={details} />}
      {tab === 'requisitos' && data !== null && <RequirementsTab details={details} />}
    </Screen>
  )
}
