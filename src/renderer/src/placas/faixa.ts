import { useEffect, useRef } from 'react'
import type { ProfileView } from '../../../shared/api'
import { NO_SCENE } from '../../../shared/cosmetics'
import type { ProfileCustom } from '../../../shared/profileCustom'
import { api } from '../data'
import { base64Of, blobOf, cutImage, fitCrop, sizeOf } from './corta'

const WAIT_MS = 900

/** um GIF demora a cortar: se entretanto se pediu outro corte, o antigo já não se guarda */
let cuts = 0

async function cutStrip(url: string, y: number): Promise<void> {
  const mine = ++cuts
  const crop = fitCrop(await sizeOf(url), 1, { x: 0.5, y: y / 100 })
  const base64 = await base64Of(await cutImage(blobOf(url), crop))
  if (mine === cuts) await api().setProfileMedia('faixa', { base64 })
}

/**
 * "O teu banner" na lista de amigos com um ficheiro no banner: os amigos recebem só a faixa que se vê,
 * cortada aqui. Volta a cortar-se quando o banner ou o enquadramento mudam; abrir o perfil não corta nada.
 */
export function useBannerStrip(data: Pick<ProfileView, 'banner' | 'hasStrip'> | null, custom: Pick<ProfileCustom, 'plate' | 'scene' | 'bannerY'> | null): void {
  const url = data?.banner.kind === 'file' && custom?.plate === 'cena' && custom.scene === NO_SCENE ? data.banner.url : null
  const y = custom?.bannerY ?? 50
  const known = useRef(false)
  /** a faixa que está guardada corresponde a este banner */
  const done = useRef<{ url: string; y: number } | null>(null)
  /** quem sai do perfil antes de passar a espera fica na mesma com a faixa certa */
  const leaving = useRef<(() => void) | null>(null)
  const ready = data !== null && custom !== null
  const has = data?.hasStrip ?? false
  useEffect(() => {
    leaving.current = null
    if (!ready) return
    if (!known.current) {
      known.current = true
      if (url && has) done.current = { url, y }
    }
    if (!url) { done.current = null; return }
    if (done.current?.url === url && done.current.y === y) return
    let waiting = true
    const cut = (): void => {
      waiting = false
      done.current = { url, y }
      cutStrip(url, y).catch((e: unknown) => { done.current = null; console.warn('Faixa do banner por cortar', e) })
    }
    const timer = window.setTimeout(cut, WAIT_MS)
    return () => {
      window.clearTimeout(timer)
      leaving.current = waiting ? cut : null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, url, y])
  useEffect(() => () => leaving.current?.(), [])
}
