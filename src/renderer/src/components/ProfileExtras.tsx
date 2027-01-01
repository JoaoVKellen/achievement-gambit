import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { GENRE_NAMES, type LifeMark, type MusicSearch, type ProfilePageView } from '../../../shared/api'
import { MAX_SHELF, MAX_TOP_ITEM, MAX_TOP_TITLE, cleanSong, cleanTopFive, shelfOrder, type ProfileSong, type TopFive } from '../../../shared/profileCustom'
import { recentMedals } from '../../../shared/profileLook'
import { GENERAL_ONLY, api, useData } from '../data'
import { fmtNum } from '../format'
import { rad } from '../glass'
import { medalSrc } from '../look'
import { useTheme, type Theme } from '../theme'
import { Cover } from './GameArt'
import { ProgressBar } from './ProgressBar'
import { SectionHead, box } from './ProfileSections'

/** Secções do perfil que o jogador liga em Editar perfil › Disposição. onChange só existe a editar. */

const field = (t: Theme): CSSProperties => ({ height: 34, boxSizing: 'border-box', minWidth: 0, padding: '0 10px', borderRadius: rad(12), border: `1px solid ${t.sep}`, background: t.fill, color: t.text, font: 'inherit', fontSize: 13 })
const button = (t: Theme, strong = false): CSSProperties => ({ height: 34, padding: '0 14px', borderRadius: rad(12), border: strong ? 0 : `1px solid ${t.sep}`, background: strong ? t.accentBtn : 'transparent', color: strong ? t.onAccent : t.text, font: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' })
const Empty = ({ children }: { children: string }): JSX.Element => {
  const t = useTheme()
  return <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: t.sub }}>{children}</p>
}

/* ───────────── estante de troféus ───────────── */

export function TrophyShelf({ level, items, shelf, onChange }: { level: number; items: ProfilePageView['completed']; shelf: number[]; onChange?: (ids: number[]) => void }): JSX.Element {
  const t = useTheme()
  const medals = recentMedals(level, 5)
  const games = shelfOrder(items, shelf).slice(0, MAX_SHELF)
  const move = (from: number, to: number): void => {
    const ids = games.map((x) => x.game.id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    onChange?.(ids)
  }
  const arrow = (off: boolean): CSSProperties => ({ width: 30, height: 26, padding: 0, border: `1px solid ${t.sep}`, borderRadius: rad(8), background: 'transparent', color: t.text, font: 'inherit', cursor: off ? 'default' : 'pointer', opacity: off ? 0.35 : 1 })
  return (
    <section aria-labelledby="estante-h" style={box(t)}>
      <SectionHead id="estante-h" title="Estante de troféus">{onChange && games.length > 1 && <span>As setas mudam a ordem dos jogos.</span>}</SectionHead>
      {medals.length === 0 && games.length === 0 ? <Empty>A primeira medalha chega no nível 10. Os jogos a 100% também ficam aqui.</Empty> : (
        <div>
          <ul className="ag-scroll" style={{ listStyle: 'none', margin: 0, padding: '6px 10px 0', display: 'flex', alignItems: 'flex-end', gap: 14, overflowX: 'auto' }}>
            {medals.map((m) => (
              <li key={`m${m.level}`} style={{ flex: 'none' }}><img src={medalSrc(m.medal as string)} alt={`Medalha de nível ${m.level}, ${m.material}`} title={`${m.title} · nível ${m.level}`} width={76} height={76} style={{ display: 'block', filter: 'drop-shadow(0 5px 6px rgba(0,0,0,0.35))' }} /></li>
            ))}
            {games.map(({ game }, i) => (
              <li key={game.id} title={game.name} style={{ flex: '0 0 74px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {onChange && (
                  <span style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <button type="button" disabled={i === 0} aria-label={`${game.name}: para a esquerda`} onClick={() => move(i, i - 1)} style={arrow(i === 0)}>←</button>
                    <button type="button" disabled={i === games.length - 1} aria-label={`${game.name}: para a direita`} onClick={() => move(i, i + 1)} style={arrow(i === games.length - 1)}>→</button>
                  </span>
                )}
                <div role="img" aria-label={`${game.name}, a 100%`} className="pf-case"><Cover g={game} /></div>
              </li>
            ))}
          </ul>
          <div aria-hidden="true" style={{ height: 14, borderRadius: rad(4), background: 'linear-gradient(#A66C43,#7A4B2C 35%)', boxShadow: '0 8px 12px rgba(0,0,0,0.30)' }} />
        </div>
      )}
    </section>
  )
}

/* ───────────── linha da vida ───────────── */

export function lifeText(m: LifeMark): string {
  if (m.kind === 'first') return `Primeira conquista, em ${m.gameName}`
  if (m.kind === 'complete') return `Primeiro jogo a 100%: ${m.gameName}`
  if (m.kind === 'perfect') return `${fmtNum(m.n)} jogos a 100%, com ${m.gameName}`
  return `Conquista número ${fmtNum(m.n)}, em ${m.gameName}`
}

export function LifeLine({ items }: { items: LifeMark[] }): JSX.Element {
  const t = useTheme()
  return (
    <section aria-labelledby="linha-h" style={box(t)}>
      <SectionHead id="linha-h" title="Linha da vida" />
      {items.length === 0 ? <Empty>Começa com a primeira conquista.</Empty> : (
        <ol style={{ listStyle: 'none', margin: 0, padding: '2px 0 2px 16px', borderLeft: `3px solid ${t.accentText}`, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {items.map((m) => (
            <li key={`${m.kind}${m.n}`} style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <time dateTime={new Date(m.at * 1000).toISOString().slice(0, 10)} style={{ fontSize: 13, fontWeight: 700 }}>{new Date(m.at * 1000).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })}</time>
              <span style={{ fontSize: 13, color: t.sub }}>{lifeText(m)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/* ───────────── ADN de jogador ───────────── */

export function GenreDna({ genres }: { genres: ProfilePageView['genres'] }): JSX.Element {
  const t = useTheme()
  return (
    <section aria-labelledby="adn-h" style={box(t)}>
      <SectionHead id="adn-h" title="ADN de jogador">{genres.length > 0 && <span>Pelas horas jogadas</span>}</SectionHead>
      {genres.length === 0 ? <Empty>Os géneros aparecem aqui quando houver horas em jogos que também existem na Steam.</Empty> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', gap: '10px 12px', alignItems: 'center', fontSize: 13 }}>
          {genres.map((g) => (
            <div key={g.key} style={{ display: 'contents' }}>
              <span>{GENRE_NAMES[g.key]}</span>
              <ProgressBar value={g.pct} max={100} height={10} color={t.accentText} />
              <b style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{g.pct}%</b>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/* ───────────── os meus cinco ───────────── */

export function TopFiveList({ value, onChange }: { value: TopFive; onChange?: (v: TopFive) => void }): JSX.Element {
  const t = useTheme()
  const [draft, setDraft] = useState(value)
  const key = JSON.stringify(cleanTopFive(value))
  // a lista que se mandou guardar volta com os campos ainda a ser escritos: não os apaga
  const sent = useRef<string | null>(null)
  useEffect(() => {
    if (sent.current === key) return
    sent.current = null
    setDraft(value)
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (): void => {
    const next = cleanTopFive(draft)
    const nextKey = JSON.stringify(next)
    if (nextKey === key) return
    sent.current = nextKey
    onChange?.(next)
  }
  const heading = value.title ? `Os meus cinco: ${value.title}` : 'Os meus cinco'
  return (
    <section aria-labelledby="cinco-h" style={box(t)}>
      <SectionHead id="cinco-h" title={heading} />
      {onChange ? (
        <div onBlur={save} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input type="text" aria-label="Tema da lista" placeholder="Tema, por exemplo: finais que não esqueço" maxLength={MAX_TOP_TITLE} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} style={field(t)} />
          {[0, 1, 2, 3, 4].map((i) => (
            <label key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <b style={{ width: 14, color: t.accentText }}>{i + 1}</b>
              <input type="text" aria-label={`Lugar ${i + 1}`} list="cinco-jogos" maxLength={MAX_TOP_ITEM} value={draft.items[i] ?? ''} style={{ ...field(t), flex: 1 }}
                onChange={(e) => { const items = Array.from({ length: 5 }, (_, n) => draft.items[n] ?? ''); items[i] = e.target.value; setDraft({ ...draft, items }) }} />
            </label>
          ))}
          <GameNames id="cinco-jogos" />
        </div>
      ) : value.items.some(Boolean) ? (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {value.items.map((x, i) => x && (
            <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'baseline', fontSize: 14 }}><b style={{ width: 16, fontSize: 20, color: t.accentText }}>{i + 1}</b>{x}</li>
          ))}
        </ol>
      ) : <Empty>Uma lista de cinco, com o tema que quiseres. Escreve-a em Editar perfil.</Empty>}
    </section>
  )
}

function GameNames({ id }: { id: string }): JSX.Element {
  const { data } = useData((a) => a.getLibrary({}), [], undefined, GENERAL_ONLY)
  return <datalist id={id}>{(data ?? []).map((g) => <option key={g.id} value={g.name} />)}</datalist>
}

/* ───────────── banda sonora ───────────── */

export function Soundtrack({ song, onChange }: { song: ProfileSong | null; onChange?: (s: ProfileSong | null) => void }): JSX.Element {
  const t = useTheme()
  const [note, setNote] = useState<string | null>(null)
  const play = (s: ProfileSong): void => {
    setNote(null)
    api().playProfileSong(s)
      .then((r) => setNote(r === 'playing' ? 'A tocar no teu Spotify.' : 'Aberta no Spotify, no navegador.'))
      .catch(() => setNote('Não foi possível abrir a música.'))
  }
  return (
    <section aria-labelledby="som-h" style={box(t)}>
      <SectionHead id="som-h" title="Banda sonora" />
      {song ? (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <span aria-hidden="true" style={{ position: 'relative', width: 68, height: 68, flex: '0 0 68px', borderRadius: '50%', background: 'repeating-radial-gradient(circle,#141216 0 3px,#221F25 3px 4px)' }}>
            <span style={{ position: 'absolute', inset: 17, borderRadius: '50%', background: song.cover ? `center / cover no-repeat url(${JSON.stringify(song.cover)})` : t.accentBtn }} />
            <span style={{ position: 'absolute', inset: 31, borderRadius: '50%', background: '#141216' }} />
          </span>
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <b style={{ fontSize: 16, overflowWrap: 'anywhere' }}>{song.title}</b>
            <span style={{ fontSize: 13, color: t.sub }}>{song.artist}</span>
          </span>
          <button type="button" onClick={() => play(song)} aria-label={`Ouvir ${song.title}`} style={button(t, true)}>Ouvir</button>
        </div>
      ) : <Empty>{onChange ? 'Escolhe a música do teu perfil.' : 'Ainda sem música. Escolhe-a em Editar perfil.'}</Empty>}
      {note && <span role="status" style={{ fontSize: 12, color: t.sub }}>{note}</span>}
      {onChange && <SongPicker song={song} onChange={onChange} />}
    </section>
  )
}

function SongPicker({ song, onChange }: { song: ProfileSong | null; onChange: (s: ProfileSong | null) => void }): JSX.Element {
  const t = useTheme()
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<MusicSearch | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const pick = (s: ProfileSong | null): void => { setNote(null); setFound(null); setQuery(''); onChange(s) }
  const current = (): void => {
    setNote(null)
    api().getMedia().then((m) => {
      const s = m && cleanSong({ title: m.title, artist: m.artist, cover: m.cover, uri: m.itemUri ?? null })
      if (s) pick(s)
      else setNote('Não há nenhuma música a tocar agora.')
    }).catch(() => setNote('Não foi possível ler a música que está a tocar.'))
  }
  const search = (e: FormEvent): void => {
    e.preventDefault()
    if (!query.trim()) return
    setNote(null)
    api().searchMusic(query.trim()).then((r) => {
      setFound(r)
      if (r.state !== 'ok') setNote(r.state === 'offline' ? 'O Spotify não respondeu.' : 'Para pesquisar, liga o Spotify em Definições › Música.')
      else if (r.tracks.length === 0) setNote('Nenhuma música encontrada.')
    }).catch(() => setNote('Não foi possível pesquisar.'))
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" onClick={current} style={button(t)}>Usar a que está a tocar</button>
        {song && <button type="button" onClick={() => pick(null)} style={button(t)}>Tirar</button>}
      </div>
      <form onSubmit={search} style={{ display: 'flex', gap: 8 }}>
        <input type="search" aria-label="Procurar música no Spotify" placeholder="Procurar no Spotify" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...field(t), flex: 1 }} />
        <button type="submit" style={button(t)}>Procurar</button>
      </form>
      {note && <span role="alert" style={{ fontSize: 12, color: t.sub }}>{note}</span>}
      {found?.state === 'ok' && found.tracks.slice(0, 5).map((x) => (
        <button key={x.uri} type="button" onClick={() => pick(cleanSong({ title: x.name, artist: x.artist, cover: x.cover ?? null, uri: x.uri }))} style={{ ...button(t), height: 'auto', padding: '8px 12px', textAlign: 'left' }}>
          {x.name} <span style={{ color: t.sub, fontWeight: 400 }}>{x.artist}</span>
        </button>
      ))}
    </div>
  )
}
