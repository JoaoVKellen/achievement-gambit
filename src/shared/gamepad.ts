/**
 * Comandos de jogo no modo Big Picture (0.12.0): que comando é (pelo nome e pelo fabricante que
 * o Chromium dá em Gamepad.id), que botões estão carregados e quando repetir uma direção mantida.
 * Tudo puro, para os testes; quem lê o navigator.getGamepads() é o renderer (gamepad.tsx).
 *
 * Mapa "standard" do Chromium: 0 baixo, 1 direita, 2 esquerda, 3 cima, 4 LB, 5 RB, 6 LT, 7 RT,
 * 8 View/Share/−, 9 Menu/Options/+, 10 L3, 11 R3, 12–15 cruz (cima, baixo, esquerda, direita), 16 Home.
 * Os botões contam pela posição, não pela letra: na Switch o A está à direita (botão 1).
 */

export type PadKind = 'xbox' | 'playstation' | 'switch' | 'generic'

export type PadAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back' | 'menu' | 'view' | 'option' | 'search' | 'prevTab' | 'nextTab' | 'pageUp' | 'pageDown'

/** Botão de confirmar na Switch: à direita (A, como a Nintendo faz) ou em baixo (como no Xbox). */
export type SwitchConfirm = 'direita' | 'baixo'

const VENDORS: Record<string, PadKind> = { '045e': 'xbox', '054c': 'playstation', '057e': 'switch' }

/** Identifica o comando pelo texto de Gamepad.id ("DualSense … Vendor: 054c Product: 0ce6"). */
export function detectPadKind(id: string): PadKind {
  const s = id.toLowerCase()
  const vendor = /vendor:\s*([0-9a-f]{4})/.exec(s)?.[1] ?? /^([0-9a-f]{4})-[0-9a-f]{4}-/.exec(s)?.[1]
  if (vendor && VENDORS[vendor]) return VENDORS[vendor]
  if (/xinput|xbox/.test(s)) return 'xbox'
  if (/dualsense|dualshock|wireless controller|playstation|ps[345]\b/.test(s)) return 'playstation'
  if (/pro controller|joy-?con|nintendo|switch/.test(s)) return 'switch'
  return 'generic'
}

export interface PadGlyphs {
  /** nome para o aviso "… ligado" */
  name: string
  /** texto do botão de confirmar e de voltar ("A", "B"); na PlayStation são símbolos (shape) */
  confirm: string
  back: string
  /** forma desenhada em vez da letra (PlayStation: cruz e círculo) */
  confirmShape: 'cross' | null
  backShape: 'circle' | null
  option: string
  /** o outro botão de cima ou do lado: procurar */
  search: string
  menu: string
  view: string
  lb: string
  rb: string
}

export const PAD_GLYPHS: Record<PadKind, PadGlyphs> = {
  xbox: { name: 'Comando Xbox', confirm: 'A', back: 'B', confirmShape: null, backShape: null, option: 'Y', search: 'X', menu: 'Menu', view: 'View', lb: 'LB', rb: 'RB' },
  playstation: { name: 'Comando PlayStation', confirm: '✕', back: '○', confirmShape: 'cross', backShape: 'circle', option: '△', search: '□', menu: 'Options', view: 'Share', lb: 'L1', rb: 'R1' },
  // o botão de opções é o 2 (o Y da Switch, à esquerda); com o confirmar em baixo passa ao 3 (o X, em cima)
  switch: { name: 'Comando da Switch', confirm: 'A', back: 'B', confirmShape: null, backShape: null, option: 'Y', search: 'X', menu: '+', view: '−', lb: 'L', rb: 'R' },
  generic: { name: 'Comando', confirm: 'A', back: 'B', confirmShape: null, backShape: null, option: 'Y', search: 'X', menu: 'Menu', view: 'View', lb: 'LB', rb: 'RB' }
}

/** Glifos da Switch com o confirmar em baixo: as letras trocam (o de baixo é o B). */
export function glyphsFor(kind: PadKind, switchConfirm: SwitchConfirm = 'direita', deck = false): PadGlyphs {
  const g = PAD_GLYPHS[kind]
  if (kind === 'switch' && switchConfirm === 'baixo') return { ...g, confirm: 'B', back: 'A', option: 'X', search: 'Y' }
  // a Steam mostra os botões da Deck como um comando Xbox, mas neles está escrito L1 e R1
  if (deck && kind !== 'switch' && kind !== 'playstation') return { ...g, name: 'Steam Deck', lb: 'L1', rb: 'R1' }
  return g
}

const DEAD_ZONE = 0.5

/** Ações carregadas neste momento (analógico esquerdo conta como a cruz). */
export function heldActions(buttons: readonly boolean[], axes: readonly number[], kind: PadKind, switchConfirm: SwitchConfirm = 'direita'): Set<PadAction> {
  const b = (i: number): boolean => buttons[i] === true
  const out = new Set<PadAction>()
  const x = axes[0] ?? 0
  const y = axes[1] ?? 0
  if (b(12) || y < -DEAD_ZONE) out.add('up')
  if (b(13) || y > DEAD_ZONE) out.add('down')
  if (b(14) || x < -DEAD_ZONE) out.add('left')
  if (b(15) || x > DEAD_ZONE) out.add('right')
  const nintendo = kind === 'switch' && switchConfirm === 'direita'
  if (b(nintendo ? 1 : 0)) out.add('confirm')
  if (b(nintendo ? 0 : 1)) out.add('back')
  if (b(nintendo ? 2 : 3)) out.add('option')
  if (b(nintendo ? 3 : 2)) out.add('search')
  if (b(9)) out.add('menu')
  if (b(8)) out.add('view')
  if (b(4)) out.add('prevTab')
  if (b(5)) out.add('nextTab')
  if (b(6)) out.add('pageUp')
  if (b(7)) out.add('pageDown')
  return out
}

/** as que repetem enquanto se mantém o botão */
const DIRECTIONS: PadAction[] = ['up', 'down', 'left', 'right', 'pageUp', 'pageDown']

/**
 * Transforma o que está carregado em ações: os botões disparam uma vez por toque; as direções
 * disparam ao carregar e, mantidas, repetem (primeiro ao fim de 380 ms, depois de 110 em 110 ms).
 * View + Menu juntos dão 'view+menu' (abre o Big Picture) e não disparam o Menu sozinho.
 */
export class PadRepeater {
  private prev = new Set<PadAction>()
  private next = new Map<PadAction, number>()
  constructor(private readonly delay = 380, private readonly rate = 110) {}

  step(held: Set<PadAction>, now: number): (PadAction | 'view+menu')[] {
    const out: (PadAction | 'view+menu')[] = []
    const combo = held.has('view') && held.has('menu')
    if (combo && !(this.prev.has('view') && this.prev.has('menu'))) out.push('view+menu')
    for (const a of held) {
      if (DIRECTIONS.includes(a)) {
        if (!this.prev.has(a)) {
          out.push(a)
          this.next.set(a, now + this.delay)
        } else if (now >= (this.next.get(a) ?? Infinity)) {
          out.push(a)
          this.next.set(a, now + this.rate)
        }
      } else if (!this.prev.has(a) && !(combo && (a === 'view' || a === 'menu'))) {
        out.push(a)
      }
    }
    for (const a of this.prev) if (!held.has(a)) this.next.delete(a)
    this.prev = new Set(held)
    return out
  }
}

/** Movimento numa grelha de `count` itens com `cols` colunas; null quando sai pelo lado (cima vai para os separadores). */
export function moveInGrid(index: number, count: number, cols: number, dir: 'up' | 'down' | 'left' | 'right'): number | null {
  if (count <= 0) return null
  const i = Math.min(Math.max(index, 0), count - 1)
  switch (dir) {
    case 'left': return i % cols === 0 ? i : i - 1
    case 'right': return i % cols === cols - 1 || i === count - 1 ? i : i + 1
    case 'up': return i - cols >= 0 ? i - cols : null
    case 'down': {
      if (i + cols < count) return i + cols
      // última linha incompleta: desce para o último item, se houver linha por baixo
      return Math.floor(i / cols) < Math.floor((count - 1) / cols) ? count - 1 : i
    }
  }
}
