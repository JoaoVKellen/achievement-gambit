import { useEffect, useMemo, useState } from 'react'
import type { AchievementView, GameCard } from '../../../shared/api'
import { optsOf } from '../../../shared/appStyle'
import { useAppStyle, useSkin } from '../appStyle'
import type { ScreenName } from '../components/Sidebar'
import { Cover } from '../components/GameArt'
import { fmtNum } from '../format'
import { coverLabel } from '../palcos/PalcoLibrary'
import { escala } from './agua'
import { puxar, useArte, useDizer, useFala } from './arte'
import { ORDEM, Peixe } from './Peixe'

/** A Biblioteca em prateleiras de madeira; a pesquisa e os filtros são os de sempre, por cima. */
export function UrsoLibrary({ games, count, end, onOpen }: { games: GameCard[]; count: number; end: JSX.Element | null; onOpen: (id: number) => void }): JSX.Element {
  const on = games.filter((g) => g.installed).length
  useDizer(on === 0 ? 'Aqui ainda não há nada instalado.' : `${on === 1 ? 'Um jogo instalado' : `${fmtNum(on)} jogos instalados`}. Escolhe um, que eu puxo.`)
  return (
    <div>
      <div className="ur-prateleiras" role="group" aria-label="Jogos">
        {games.slice(0, count).map((g) => (
          <div key={g.id}>
            <button type="button" className="ur-capa" data-game-art={g.id} data-fora={g.installed ? undefined : ''} aria-label={coverLabel(g)} title={g.name} onClick={() => onOpen(g.id)}>
              <Cover g={g} sharp />{!g.installed && <em>Por instalar</em>}
            </button>
          </div>
        ))}
      </div>
      {end}
    </div>
  )
}

const NOMES = { lendaria: ['Lendário', 'Lendários'], epica: ['Épico', 'Épicos'], rara: ['Raro', 'Raros'], incomum: ['Incomum', 'Incomuns'], comum: ['Comum', 'Comuns'] } as const
/** O balde: quantos peixes de cada raridade já se apanharam. */
export function UrsoBalde({ list }: { list: AchievementView[] }): JSX.Element {
  const { got, rare } = useMemo(() => {
    const got = { lendaria: 0, epica: 0, rara: 0, incomum: 0, comum: 0 }
    let rare = 0
    for (const a of list) {
      const tier = a.rarityTier === 'sem-dados' ? 'comum' : a.rarityTier
      if (a.unlockedAt !== null) got[tier]++
      else if (tier === 'lendaria' || tier === 'epica') rare++
    }
    return { got, rare }
  }, [list])
  useDizer(list.length === 0 ? null : rare === 0 ? 'Já não há peixe grande no rio. Apanhaste-os todos!' : `${rare === 1 ? 'Há 1 peixe épico ou melhor' : `Há ${fmtNum(rare)} peixes épicos ou melhores`} ainda no rio.`)
  return (
    <section className="ur-caixa ur-balde" aria-label="O teu balde">
      {ORDEM.map((r) => <div key={r}><Peixe tier={r} /><div><b>{fmtNum(got[r])}</b><span>{NOMES[r][got[r] === 1 ? 0 : 1]}</span></div></div>)}
    </section>
  )
}

/** ecrãs onde o urso fica à vista, ao lado do que se lê */
const AO_LADO: ScreenName[] = ['home', 'library', 'achievements', 'game']
/** O balão do urso, e ele próprio: um clique e puxa a cana. */
export function UrsoVivo({ screen }: { screen: ScreenName }): JSX.Element | null {
  const arte = useArte(false)
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const skin = useSkin()
  const speaks = optsOf(useAppStyle())[3] === 'sim'
  const text = useFala()
  useEffect(() => {
    const f = (): void => setSize({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  if (skin !== 'urso' || !arte || !AO_LADO.includes(screen) || size.w < 1100) return null
  const k = escala(size.w, size.h, screen !== 'home')
  return (
    <>
      <button type="button" className="ur-toque" aria-label="Puxar a cana do urso" onClick={puxar} style={{ right: 120 * k, bottom: 142 * k, width: 430 * k, height: 570 * k }} />
      {speaks && text && <div key={text} className="ur-caixa ur-fala" role="status" data-testid="urso-fala" style={{ bottom: 712 * k + 34, right: screen === 'home' ? 64 : 30 }}>{text}</div>}
    </>
  )
}
