import { rad } from './glass'
import { useState, type CSSProperties } from 'react'
import { EMBLEMS, TAGS, TAG_COLORS } from '../../shared/profileLook'
import { earnedTag, type TagFxKey } from '../../shared/profileTags'
import { SHAPE_CLIP, type ShapeKey } from '../../shared/cosmetics'
import type { BannerView } from '../../shared/api'
import { useTheme } from './theme'

const icons = import.meta.glob('./assets/perfil/icones/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const medals = import.meta.glob('./assets/perfil/medalhas/*.webp', { eager: true, import: 'default' }) as Record<string, string>
const banners = import.meta.glob('./assets/perfil/banners/*.webp', { eager: true, import: 'default' }) as Record<string, string>

export const emblemSrc = (key: string): string | undefined => icons[`./assets/perfil/icones/${key}.webp`]
export const medalSrc = (key: string): string | undefined => medals[`./assets/perfil/medalhas/${key}.webp`]
export const bannerSrc = (key: string): string | undefined => banners[`./assets/perfil/banners/${key}.webp`]
/** Imagem do banner (ficheiro do jogador ou o pré-definido com imagem), ou null nos gradientes. */
export const bannerImage = (banner: BannerView): string | null => (banner.kind === 'file' ? banner.url : bannerSrc(banner.key) ?? null)
export const emblemName = (key: string): string => EMBLEMS.find((e) => e.key === key)?.name ?? key
export const tagName = (key: string): string => TAGS.find((e) => e.key === key)?.name ?? earnedTag(key)?.name ?? key

/**
 * Etiqueta pequena: cápsula de 24 px com contorno colorido e fundo transparente, ou com um efeito (glass.ts, .ag-tag[data-e]).
 * As mais difíceis têm um brilho a passar enquanto não se escolhe outro (still: parada).
 */
export function Tag({ k, fx = 'liso', still = false }: { k: string; fx?: TagFxKey; still?: boolean }): JSX.Element {
  const t = useTheme()
  const c = TAG_COLORS[k] ?? '#A3A8B5'
  // no tema claro o texto escurece para manter o contraste
  const fg = t.dark ? c : `color-mix(in srgb, ${c} 34%, #1E2128)`
  const base: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 6, height: 24, padding: '0 10px', borderRadius: rad(999), boxSizing: 'border-box', fontSize: 12, fontWeight: 600, letterSpacing: '0.01em', whiteSpace: 'nowrap' }
  if (fx !== 'liso') return <span data-tag={k} data-e={fx} className="ag-tag" style={{ ...base, ['--c' as string]: c }}>{tagName(k)}</span>
  return (
    <span data-tag={k} className={!still && earnedTag(k)?.hard ? 'ag-tag-hard' : undefined} style={{ ...base, border: `1px solid color-mix(in srgb, ${c} 50%, transparent)`, background: `color-mix(in srgb, ${c} 11%, transparent)`, color: fg }}>
      <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: c }} />
      {tagName(k)}
    </span>
  )
}

/** Título do perfil com o efeito escolhido (as animações param com "reduzir movimento"). */
export function TitleText({ text, effect, size = 17, align = 'flex-start' }: { text: string; effect: string; size?: number; align?: CSSProperties['alignSelf'] }): JSX.Element {
  // num cartão claro (tema claro, Papel, Mármore) as cores do efeito escurecem
  return <span className={`ag-fx ag-fx-${effect}`} data-tone={useTheme().dark ? 'escuro' : 'claro'} style={{ fontSize: size, fontWeight: 700, letterSpacing: '0.01em', alignSelf: align }}>{text}</span>
}

/** Foto da Steam (ou inicial) com o emblema escolhido no canto. */
export function Avatar({ url, name, emblem, size, shape = 'circulo' }: { url: string | null; name: string; emblem: string | null; size: number; shape?: ShapeKey }): JSX.Element {
  const clip = SHAPE_CLIP[shape]
  // recortada, a borda ficava cortada aos bocados: sai
  const edge: CSSProperties = clip ? { clipPath: clip } : { borderRadius: '50%', border: '2px solid rgba(255,255,255,0.7)' }
  // os emblemas não têm fundo: precisam de ser maiores do que os quadrados que havia
  const badge = Math.round(size * 0.5)
  // imagem que não carrega (sem internet, link antigo): mostra a inicial em vez do ícone partido
  const [broken, setBroken] = useState<string | null>(null)
  return (
    <span style={{ position: 'relative', width: size, height: size, flexShrink: 0, display: 'inline-block' }}>
      {url && broken !== url ? (
        <img src={url} alt="" width={size} height={size} onError={() => setBroken(url)} style={{ width: size, height: size, objectFit: 'cover', display: 'block', boxSizing: 'border-box', ...edge }} />
      ) : (
        <span aria-hidden="true" style={{ width: size, height: size, background: '#3B4A5E', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, fontSize: Math.round(size * 0.4), boxSizing: 'border-box', ...edge }}>
          {(name.trim().charAt(0) || '?').toUpperCase()}
        </span>
      )}
      {emblem && emblemSrc(emblem) && (
        <img src={emblemSrc(emblem)} alt={`Emblema: ${emblemName(emblem)}`} style={{ position: 'absolute', zIndex: 2, right: -Math.round(badge / 4), bottom: -Math.round(badge / 4), width: badge, height: badge, objectFit: 'contain', filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.6)) drop-shadow(0 0 1px rgba(0,0,0,0.9))' }} />
      )}
    </span>
  )
}
