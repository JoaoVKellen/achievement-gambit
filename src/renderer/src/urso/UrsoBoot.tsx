import { useEffect } from 'react'
import { riverLight } from '../../../shared/appStyle'
import { puxar, useArte } from './arte'
import { useHora } from './luz'
import { Rio } from './Rio'

/** O que se vê por trás do arranque: o rio do Início, com o urso já a puxar o peixe, que continua quando a app aparece. */
export function UrsoBoot({ opts }: { opts: string[] }): JSX.Element | null {
  const arte = useArte()
  const luz = riverLight(opts[2], useHora())
  useEffect(() => { if (arte) puxar() }, [arte])
  return arte ? <div className="bt-cena" style={{ isolation: 'isolate' }}><Rio arte={arte} luz={luz} /></div> : null
}
