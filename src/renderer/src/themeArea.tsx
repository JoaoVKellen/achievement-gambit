import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { AmbientPalette, Appearance } from '../../shared/api'
import { activePalette, activeSkin, applyThemeCode, isWallpaper, litAppearance, optsOf, riverLight, styleOf, type AppStyle, type SkinKey } from '../../shared/appStyle'
import { DEFAULT_DARK_TONE, DEFAULT_LIGHT_TONE } from '../../shared/tones'
import { AmbientArtContext, ProfileSceneContext, type ProfileScene } from './ambient'
import { AppStyleContext, SkinContext, rootStyle } from './appStyle'
import { AmbientLayer } from './components/AmbientLayer'
import { Backdrop } from './components/Backdrop'
import { Wallpaper, useWallpaper } from './components/Wallpaper'
import { api } from './data'
import { useWallInfo } from './photo'
import { useArte } from './urso/arte'
import { useHora } from './urso/luz'
import { Rio } from './urso/Rio'
import { borderVars } from './skins'
import { DEFAULT_APPEARANCE, ThemeContext, makeTheme, withAccent, type Theme } from './theme'

/** #RRGGBB → rgba com transparência, para o véu sobre a arte do jogo */
const veil = (hex: string, a: number): string => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

export interface Look {
  appearance: Appearance
  style: AppStyle
  skin: SkinKey | null
  theme: Theme
  /** arte por trás; null = nenhuma */
  art: string | null
  blur: number
  /** o perfil aberto tem um fundo escolhido: o fundo HD da app não se desenha */
  own: boolean
  /** o jogo em destaque, mesmo com Cores: Da app */
  game: string | null
  /** os ecrãs dizem qual é a arte do jogo em destaque */
  setArt: (url: string | null) => void
}

/** a meio caminho entre duas cores #RRGGBB */
const nearer = (a: string, b: string): string => {
  const n = (c: string): number[] | null => /^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null
  const x = n(a), y = n(b)
  return x && y ? '#' + x.map((v, i) => Math.round((v + y[i] * 1.6) / 2.6).toString(16).padStart(2, '0')).join('') : a
}

/** Uma aparência já resolvida: tema, cores do jogo e o que o perfil aberto muda (scene). */
export function useLook(chosen: Appearance, scene: ProfileScene | null): Look {
  // no tema do urso, claro ou escuro é a luz do rio que manda
  const hour = useHora(styleOf(chosen).palette === 'urso')
  const appearance = useMemo(() => litAppearance(chosen, hour), [chosen, hour])
  const [art, setArt] = useState<string | null>(null)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const style = styleOf(appearance)
  const wall = useWallpaper(style.backdrop)
  const fromWall = appearance.colors === 'fundo' && wall !== null
  const wallInfo = useWallInfo(fromWall ? wall : null)
  const ambientOn = appearance.colors === 'jogo' || (appearance.colors === 'fundo' && !fromWall)
  useEffect(() => {
    if (!ambientOn) return
    if (!art) { setPalette(null); return }
    let live = true
    // fica com o acento anterior até chegar o novo, para não piscar
    void api().getArtPalette(art).then((p) => { if (live) setPalette(p) }).catch(() => undefined)
    return () => { live = false }
  }, [art, ambientOn])
  const plain = makeTheme(appearance, fromWall ? wallInfo?.palette : ambientOn ? palette : null)
  // por cima de uma fotografia, o texto secundário fica mais perto do principal
  const own = scene?.own === true
  const base = wall && !own ? { ...plain, sub: nearer(plain.sub, plain.text) } : plain
  return {
    appearance, style, skin: activeSkin(appearance),
    theme: scene?.accent ? withAccent(base, scene.accent) : base,
    art: scene && scene.art !== undefined ? scene.art : ambientOn ? art : null,
    blur: scene?.blur ?? 64, game: art, own, setArt
  }
}

/** Atributos e variáveis de uma raiz (.ag-root): é por eles que o CSS dos temas se guia. */
export function rootProps({ appearance: a, style: s, skin, theme, own }: Look, screen: string, label: string): { className: string; style: CSSProperties } & Record<`data-${string}`, string | undefined> {
  const [o1, o2, o3] = optsOf(s)
  return {
    className: 'ag-root', 'data-theme': theme.dark ? 'dark' : 'light', 'data-look': a.look, 'data-layout': a.layout, 'data-palette': s.palette,
    'data-font': s.font, 'data-menu': s.menu, 'data-skin': skin ?? undefined, 'data-screen': screen, 'data-wall': !own && (isWallpaper(s.backdrop) || s.backdrop === 'foto') ? '' : undefined, 'data-border': s.border, 'data-o1': o1, 'data-o2': o2, 'data-o3': o3,
    style: {
      ...rootStyle(s), ...borderVars(s.border), ...({ '--ag-edge': theme.edge, '--ag-bg': theme.bg, '--ag-side': theme.side, '--ag-text': theme.text, '--ag-sub': theme.sub, '--ag-surface': theme.surface, '--ag-field': theme.fill,
        '--ag-acc': theme.accentText, '--ag-btn': theme.accentBtn, '--ag-on': theme.onAccent, '--ag-bright': theme.accentBright, '--ag-duo': theme.duo, '--ag-screen': JSON.stringify(label) } as CSSProperties),
      position: 'relative', isolation: 'isolate', background: theme.wall, color: theme.text
    }
  }
}

/** quanto a arte do jogo se vê por trás (opção "Cor do jogo" do tema Ourox) */
const TINT: Record<string, { dark: number; light: number; top: number; foot: number }> = {
  suave: { dark: 0.5, light: 0.3, top: 0.5, foot: 0.84 }, media: { dark: 0.8, light: 0.5, top: 0.34, foot: 0.7 }, forte: { dark: 1, light: 0.75, top: 0.14, foot: 0.42 }
}

/** com um tom escolhido o véu dele é mais forte, senão a cor do jogo tapava-o; com o de origem fica como sempre */
const TONE_PULL = 0.6
const ownTone = (a: Appearance): boolean => activePalette(a) === null && (a.mode === 'claro' ? a.lightTone !== DEFAULT_LIGHT_TONE : a.darkTone !== DEFAULT_DARK_TONE)

/** A arte do jogo desfocada, com um véu do tom escolhido por cima, e o fundo vivo. */
export function LookLayers({ look, screen = 'home' }: { look: Look; screen?: string }): JSX.Element | null {
  const { theme, art, blur, style, skin } = look
  const river = style.backdrop === 'urso'
  const arte = useArte(river)
  const hour = useHora(river)
  const wall = useWallpaper(style.backdrop)
  if (river) return arte ? <Rio arte={arte} luz={riverLight(skin === 'urso' ? optsOf(style)[2] : 'pc', hour)} longe={screen !== 'home'} /> : null
  if (wall && !look.own) return <Wallpaper url={wall} dim={style.dim} soft={style.soft} />
  // no tema Ourox escolhe-se quanto a cor do jogo enche a janela
  const tint = TINT[style.palette === 'sempre' ? optsOf(style)[2] : 'media'] ?? TINT.media
  const cover = (alpha: number): number => (ownTone(look.appearance) ? alpha + (1 - alpha) * TONE_PULL : alpha)
  return (
    <>
      {art && (
        <>
          <AmbientLayer art={art} blur={blur} opacity={theme.dark ? tint.dark : tint.light} />
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none', background: `linear-gradient(180deg, ${veil(theme.bg, cover(tint.top))} 0%, ${veil(theme.bg, cover(tint.foot))} 100%)` }} />
        </>
      )}
      {/* com o tema em pausa no modo claro, o cenário escuro dele ficava por trás de letras escuras */}
      {!(skin === null && !theme.dark && (style.backdrop === 'cena' || style.backdrop === 'prisma')) && <Backdrop kind={style.backdrop} skin={skin} opts={optsOf(style)} art={look.game} />}
    </>
  )
}

/** Os contextos que um tema dá aos ecrãs. */
export function LookProvider({ look, setScene, children }: { look: Look; setScene: (s: ProfileScene | null) => void; children: ReactNode }): JSX.Element {
  return (
    <ThemeContext.Provider value={look.theme}>
      <AppStyleContext.Provider value={look.style}>
        <SkinContext.Provider value={look.skin}>
          <AmbientArtContext.Provider value={look.setArt}>
            <ProfileSceneContext.Provider value={setScene}>{children}</ProfileSceneContext.Provider>
          </AmbientArtContext.Provider>
        </SkinContext.Provider>
      </AppStyleContext.Provider>
    </ThemeContext.Provider>
  )
}

/**
 * O perfil de um amigo com o tema desse amigo; o menu e o resto da janela ficam com o de quem vê.
 * Sem código (amigo com uma versão anterior) usa o aspeto de origem, nunca o de quem vê.
 */
export function FriendLook({ code, label, children }: { code: string | null | undefined; label: string; children: ReactNode }): JSX.Element {
  const appearance = useMemo(() => (code ? applyThemeCode(DEFAULT_APPEARANCE, code) : null) ?? DEFAULT_APPEARANCE, [code])
  const [scene, setScene] = useState<ProfileScene | null>(null)
  const look = useLook(appearance, scene)
  const root = rootProps(look, 'friends', label)
  return (
    <LookProvider look={look} setScene={setScene}>
      <div
        {...root} data-testid="friend-look"
        // overflow clip e não hidden: o fundo é sticky e tem de seguir o deslizar da janela
        style={{ fontSizeAdjust: 'none', ...root.style, flex: '1 1 0', minWidth: 0, minHeight: '100%', boxSizing: 'border-box', display: 'flex', alignItems: 'flex-start', overflow: 'clip', colorScheme: look.theme.dark ? 'dark' : 'light' }}
      >
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none' }}>
          {/* aqui não há fitas do menu por cima do livro do Grimório */}
          <div style={{ position: 'sticky', top: 0, height: 'min(100%, 100vh)', overflow: 'hidden', isolation: 'isolate', ...({ '--ag-livro': '14px' } as CSSProperties) }}><LookLayers look={look} /></div>
        </div>
        {children}
      </div>
    </LookProvider>
  )
}
