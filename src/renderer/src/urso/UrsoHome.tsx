import { useState } from 'react'
import type { GameCard, ProfileView } from '../../../shared/api'
import { optsOf, riverLight } from '../../../shared/appStyle'
import { useAmbientArt } from '../ambient'
import { useAppStyle } from '../appStyle'
import { Art, heroArt } from '../bigpicture/pieces'
import { Cover, logoArt, wideArt } from '../components/GameArt'
import { NoteLine } from '../components/GameNote'
import { ProgressBar } from '../components/ProgressBar'
import { capitalize, fmtAgo, fmtHours, fmtNum, fmtPct } from '../format'
import { actionLabel } from '../launch'
import { rarestOf } from '../palcos/palco'
import { useAbout } from '../palcos/PalcoHome'
import { useGameView } from '../palcos/parts'
import { useDizer } from './arte'
import { useHora } from './luz'

const OLA = { manha: 'Bom dia', tarde: 'Boa tarde', por: 'Boa tarde', noite: 'Boa noite' } as const

/** O que o urso diz de um jogo. */
export function faltam(g: Pick<GameCard, 'name' | 'achievementsTotal' | 'achievementsUnlocked'>): string {
  const n = g.achievementsTotal - g.achievementsUnlocked
  if (g.achievementsTotal === 0) return `Em ${g.name} não há peixe, mas a água é boa.`
  return n <= 0 ? `${g.name} está completo. Balde cheio!` : `${n === 1 ? 'Falta 1 peixe' : `Faltam ${fmtNum(n)} peixes`} em ${g.name}.`
}

/** Os quatro números de um jogo, na linguagem do rio. */
export function Numeros({ g }: { g: GameCard }): JSX.Element {
  const view = useGameView(g.id)
  const rare = view && rarestOf(view.official)
  return (
    <div className="ur-caixa ur-num">
      <div><span>Tempo jogado</span><b>{g.hoursPlayed > 0 ? fmtHours(g.hoursPlayed) : 'Por jogar'}</b></div>
      <div><span>Peixes no balde</span><b>{g.achievementsTotal > 0 ? `${fmtNum(g.achievementsUnlocked)} de ${fmtNum(g.achievementsTotal)}` : 'Não tem'}</b></div>
      <div><span>O mais raro</span><b>{rare ? fmtPct(rare.rarityPct as number) : 'Nenhum'}</b>{rare && <span title={rare.name}>{rare.name}</span>}</div>
      <div><span>Última vez</span><b>{g.lastPlayedAt === null ? 'Nunca' : capitalize(fmtAgo(g.lastPlayedAt))}</b></div>
    </div>
  )
}

/** O Início do tema do urso, em vez do destaque e de "Continuar a jogar". */
export function UrsoHome({ games, cur, onCur, onOpen, onPlay, profile }: {
  games: GameCard[]; cur: number; onCur: (i: number) => void; onOpen: (id: number) => void; onPlay: (g: GameCard) => void; profile: ProfileView | null
}): JSX.Element | null {
  const hora = useHora()
  const luz = riverLight(optsOf(useAppStyle())[2], hora)
  const at = Math.max(0, Math.min(cur, games.length - 1))
  const g = games[at]
  const about = useAbout(g?.id ?? 0)
  const [noLogo, setNoLogo] = useState<string | null>(null)
  useAmbientArt(g ? wideArt(g) : undefined)
  useDizer(g ? faltam(g) : null)
  if (!g) return null
  const logo = logoArt(g)
  return (
    <section className="ur-inicio" aria-label="Últimos jogos">
      <h1 className="ur-ceu">{OLA[luz]}{profile?.name ? `, ${profile.name}` : ''}</h1>
      <div className="ur-caixa ur-destaque">
        <div className="ur-foto" data-game-art={g.id}>
          <Art src={heroArt(g)} id={g.id} appId={g.steamAppId} kind="hero" />
          {logo && noLogo !== logo && <img key={logo} className="ur-logo" src={logo} alt="" onError={() => setNoLogo(logo)} />}
        </div>
        <div>
          <h2>{g.name}</h2>
          {about && <p>{about}</p>}
          <NoteLine gameId={g.id} size={15} />
          {g.achievementsTotal > 0 && <ProgressBar value={g.achievementsUnlocked} max={g.achievementsTotal} />}
          <div className="ur-acao">
            <button type="button" className="ur-bt sim" onClick={() => onPlay(g)}>{actionLabel(g)}</button>
            <button type="button" className="ur-bt" onClick={() => onOpen(g.id)}>Ver o jogo</button>
          </div>
        </div>
      </div>
      <div className="ur-fila">
        {games.slice(0, 5).map((x, i) => (
          <button key={x.id} type="button" className="ur-capa" aria-pressed={i === at} aria-label={x.name} title={x.name} data-fora={x.installed ? undefined : ''} onClick={() => (i === at ? onOpen(x.id) : onCur(i))}><Cover g={x} sharp /></button>
        ))}
      </div>
      <Numeros g={g} />
    </section>
  )
}
