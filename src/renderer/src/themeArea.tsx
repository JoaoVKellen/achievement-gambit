import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { AmbientPalette, Appearance } from '../../shared/api'
import { activeSkin, applyThemeCode, styleOf, type AppStyle, type SkinKey } from '../../shared/appStyle'
import { AmbientArtContext, ProfileSceneContext, type ProfileScene } from './ambient'
import { AppStyleContext, SkinContext, rootStyle } from './appStyle'
import { AmbientLayer } from './components/AmbientLayer'
import { Backdrop } from './components/Backdrop'
import { api } from './data'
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
  /** os ecrãs dizem qual é a arte do jogo em destaque */
  setArt: (url: string | null) => void
}

/** Uma aparência já resolvida: tema, cores do jogo e o que o perfil aberto muda (scene). */
export function useLook(appearance: Appearance, scene: ProfileScene | null): Look {
  const [art, setArt] = useState<string | null>(null)
  const [palette, setPalette] = useState<AmbientPalette | null>(null)
  const ambientOn = appearance.colors !== 'app'
  useEffect(() => {
    if (!ambientOn || !art) return
    let live = true
    // fica com o acento anterior até chegar o novo, para não piscar
    void api().getArtPalette(art).then((p) => { if (live) setPalette(p) }).catch(() => undefined)
    return () => { live = false }
  }, [art, ambientOn])
  const base = makeTheme(appearance, ambientOn ? palette : null)
  return {
    appearance, style: styleOf(appearance), skin: activeSkin(appearance),
    theme: scene?.accent ? withAccent(base, scene.accent) : base,
    art: scene && scene.art !== undefined ? scene.art : ambientOn ? art : null,
    blur: scene?.blur ?? 64, setArt
  }
}

/** Atributos e variáveis de uma raiz (.ag-root): é por eles que o CSS dos temas se guia. */
export function rootProps({ appearance: a, style: s, skin, theme }: Look, screen: string, label: string): { className: string; style: CSSProperties } & Record<`data-${string}`, string | undefined> {
  return {
    className: 'ag-root', 'data-theme': theme.dark ? 'dark' : 'light', 'data-look': a.look, 'data-layout': a.layout, 'data-palette': s.palette,
    'data-font': s.font, 'data-menu': s.menu, 'data-skin': skin ?? undefined, 'data-screen': screen, 'data-border': s.border,
    style: {
      ...rootStyle(s), ...borderVars(s.border), ...({ '--ag-edge': theme.edge, '--ag-bg': theme.bg, '--ag-text': theme.text, '--ag-sub': theme.sub, '--ag-surface': theme.surface, '--ag-field': theme.fill,
        '--ag-acc': theme.accentText, '--ag-btn': theme.accentBtn, '--ag-on': theme.onAccent, '--ag-bright': theme.accentBright, '--ag-screen': JSON.stringify(label) } as CSSProperties),
      position: 'relative', isolation: 'isolate', background: theme.wall, color: theme.text
    }
  }
}

/** A arte do jogo desfocada, com um véu do tom escolhido por cima, e o fundo vivo. */
export function LookLayers({ look }: { look: Look }): JSX.Element {
  const { theme, art, blur, style, skin } = look
  return (
    <>
      {art && (
        <>
          <AmbientLayer art={art} blur={blur} opacity={theme.dark ? 0.8 : 0.5} />
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: -1, pointerEvents: 'none', background: `linear-gradient(180deg, ${veil(theme.bg, 0.34)} 0%, ${veil(theme.bg, 0.7)} 100%)` }} />
        </>
      )}
      <Backdrop kind={style.backdrop} skin={skin} />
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
