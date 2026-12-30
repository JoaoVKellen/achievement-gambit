import type { AppStyle, BackdropKey, DimKey, SoftKey, WallpaperKey } from '../../../shared/appStyle'
import { isWallpaper } from '../../../shared/appStyle'
import { usePhoto, useWallInfo } from '../photo'
import { useTheme } from '../theme'

const FULL = import.meta.glob<string>('../assets/fundos/*.webp', { eager: true, import: 'default' })
const MINI = import.meta.glob<string>('../assets/fundos/mini/*.webp', { eager: true, import: 'default' })
export const wallpaperUrl = (k: WallpaperKey): string => FULL[`../assets/fundos/${k}.webp`]
export const wallpaperMini = (k: WallpaperKey): string => MINI[`../assets/fundos/mini/${k}.webp`]

/** O véu tem a cor do tema: escurece nos escuros e clareia nos claros, para o texto se ler sempre. */
const VEIL: Record<'dark' | 'light', Record<DimKey, number>> = { dark: { pouco: 6, medio: 26, muito: 54 }, light: { pouco: 28, medio: 48, muito: 76 } }
const BLUR: Record<SoftKey, number> = { nitido: 0, leve: 8, forte: 28 }

/** O endereço da imagem de um fundo HD ou da fotografia; null nos fundos desenhados. */
export function useWallpaper(kind: BackdropKey): string | null {
  const photo = usePhoto(kind === 'foto')
  return isWallpaper(kind) ? wallpaperUrl(kind) : kind === 'foto' ? photo?.url ?? null : null
}

/** Fundo HD ou fotografia, por trás de toda a janela. */
export function Wallpaper({ url, dim, soft }: { url: string } & Pick<AppStyle, 'dim' | 'soft'>): JSX.Element {
  const t = useTheme()
  const light = useWallInfo(url)?.light ?? 0.3, blur = BLUR[soft]
  // uma imagem clara num tema escuro (ou ao contrário) leva mais véu
  const v = VEIL[t.dark ? 'dark' : 'light'][dim] + (t.dark ? Math.max(0, light - 0.2) * 92 : Math.max(0, 0.7 - light) * 28)
  const veil = (p: number): string => `color-mix(in srgb,${t.bg} ${Math.min(96, p)}%,transparent)`
  return (
    <div aria-hidden="true" data-testid="wallpaper" style={{ position: 'absolute', inset: 0, zIndex: -1, overflow: 'hidden', pointerEvents: 'none' }}>
      <img src={url} alt="" decoding="async" style={{ position: 'absolute', inset: -blur * 2, width: `calc(100% + ${blur * 4}px)`, height: `calc(100% + ${blur * 4}px)`, objectFit: 'cover', filter: blur ? `blur(${blur}px)` : undefined }} />
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(90deg,${veil(v + 14)},${veil(v)} 42%,${veil(v - 6)}),linear-gradient(transparent 40%,${veil(v * 0.7)})` }} />
    </div>
  )
}
