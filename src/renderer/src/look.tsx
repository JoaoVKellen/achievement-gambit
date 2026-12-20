import type { CSSProperties } from 'react'
import { DARK_TAGS, EMBLEMS, TAGS } from '../../shared/profileLook'

const icons = import.meta.glob('./assets/perfil/icones/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const tags = import.meta.glob('./assets/perfil/etiquetas/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export const emblemSrc = (key: string): string | undefined => icons[`./assets/perfil/icones/${key}.webp`]
export const tagSrc = (key: string): string | undefined => tags[`./assets/perfil/etiquetas/${key}.webp`]
export const emblemName = (key: string): string => EMBLEMS.find((e) => e.key === key)?.name ?? key
export const tagName = (key: string): string => TAGS.find((e) => e.key === key)?.name ?? key

/** Etiqueta em cápsula de vidro com o nome escrito pela app (as imagens não têm texto). */
export function Tag({ k, width = 140, style }: { k: string; width?: number; style?: CSSProperties }): JSX.Element {
  const dark = DARK_TAGS.has(k)
  const h = Math.round(width * 0.43)
  return (
    <span className="ag-pop" style={{ position: 'relative', display: 'inline-block', width, height: h, flexShrink: 0, ...style }}>
      <img src={tagSrc(k)} alt="" style={{ width: '100%', height: '100%', display: 'block' }} />
      <span style={{
        position: 'absolute', left: '31%', right: '8%', top: 0, bottom: 0, display: 'flex', alignItems: 'center',
        fontSize: Math.round(width * 0.11), fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden',
        color: dark ? '#FFFFFF' : '#241A00', textShadow: dark ? '0 1px 3px rgba(0,0,0,0.6)' : '0 1px 1px rgba(255,255,255,0.5)'
      }}>{tagName(k)}</span>
    </span>
  )
}

/** Foto da Steam (ou inicial) com o emblema escolhido no canto. */
export function Avatar({ url, name, emblem, size }: { url: string | null; name: string; emblem: string | null; size: number }): JSX.Element {
  const badge = Math.round(size * 0.42)
  return (
    <span style={{ position: 'relative', width: size, height: size, flexShrink: 0, display: 'inline-block' }}>
      {url ? (
        <img src={url} alt="" width={size} height={size} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block', border: '2px solid rgba(255,255,255,0.7)', boxSizing: 'border-box' }} />
      ) : (
        <span aria-hidden="true" style={{ width: size, height: size, borderRadius: '50%', background: '#3B4A5E', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: Math.round(size * 0.4), border: '2px solid rgba(255,255,255,0.7)', boxSizing: 'border-box' }}>
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      {emblem && emblemSrc(emblem) && (
        <img src={emblemSrc(emblem)} alt={`Emblema: ${emblemName(emblem)}`} style={{ position: 'absolute', right: -Math.round(badge / 5), bottom: -Math.round(badge / 5), width: badge, height: badge, borderRadius: Math.round(badge * 0.27), boxShadow: '0 6px 14px rgba(0,0,0,0.35)' }} />
      )}
    </span>
  )
}
