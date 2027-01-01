import { useEffect } from 'react'
import type { ActivityView } from '../../../shared/api'
import { optsOf, riverLight } from '../../../shared/appStyle'
import { useAppStyle } from '../appStyle'
import { NoteLine } from '../components/GameNote'
import { PLATFORM_NAMES } from '../theme'
import { puxar, type Arte } from './arte'
import { useHora } from './luz'
import { Rio } from './Rio'

/** Abrir um jogo: o rio enche a janela e o urso puxa o peixe enquanto a loja não responde. */
export function UrsoStage({ arte, activity, title }: { arte: Arte; activity: ActivityView; title: string }): JSX.Element {
  const luz = riverLight(optsOf(useAppStyle())[2], useHora())
  useEffect(puxar, [])
  const cover = activity.steamAppId !== null ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${activity.steamAppId}/library_600x900.jpg` : activity.coverUrl
  return (
    <>
      <Rio arte={arte} luz={luz} />
      <div className="ur-caixa ur-abre">
        {cover && <img src={cover} alt="" onError={(e) => { e.currentTarget.hidden = true }} />}
        <div>
          <p role="status">{title} · {PLATFORM_NAMES[activity.platform]}</p>
          <h2>{activity.gameName}</h2>
          <NoteLine gameId={activity.gameId} size={17} lines={3} />
          <div className="ur-enche" aria-hidden="true"><i /></div>
          <p className="ur-sub">Esc para voltar ao Ourox. O jogo continua a abrir.</p>
        </div>
      </div>
    </>
  )
}
