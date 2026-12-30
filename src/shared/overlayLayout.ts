import { normalizeHotkey } from './hotkey'

/**
 * Overlay à medida (proposta v13): cada widget pode aparecer no quick overlay, ficar fixo por cima do
 * jogo, ou as duas coisas. A posição é a mesma nos dois sítios, em percentagem do ecrã (canto de cima
 * à esquerda), para servir em qualquer resolução.
 */
export const OVERLAY_WIDGETS = ['hora', 'musica', 'sessao', 'conquista', 'chat', 'amigos'] as const
export type OverlayWidgetId = (typeof OVERLAY_WIDGETS)[number]

export interface OverlayWidgetConfig {
  /** aparece no quick overlay */
  overlay: boolean
  /** fica fixo por cima do jogo, sem apanhar os cliques */
  pinned: boolean
  /** % da largura do ecrã */
  x: number
  /** % da altura do ecrã */
  y: number
}

export interface OverlayLayout {
  widgets: Record<OverlayWidgetId, OverlayWidgetConfig>
  /** opacidade dos widgets fixos, de 30 a 100 */
  opacity: number
  /** os fixos só aparecem quando há novidades (mensagem nova, música nova) */
  onlyNews: boolean
  /** mensagens novas do Discord aparecem por cima do jogo durante 6 s */
  chatToasts: boolean
  /** atalho para escrever no chat sem abrir o overlay, no formato do Electron */
  chatHotkey: string
  /** os fixos ficam encolhidos e abrem ao passar o rato (proposta v15) */
  collapse: boolean
  /** fixos minimizados para uma lingueta na borda do ecrã; voltam ao abrir o overlay */
  minimized: OverlayWidgetId[]
  /** as conquistas fixas ficam em linhas com o progresso; desligado, encolhem como os outros */
  trackerLines: boolean
  /** o vidro segue a luz do jogo (lê o ecrã em miniatura); desligado, usa só as cores da capa */
  followLight: boolean
  /** a ilha fica no jogo: pílula com a nota em repouso, conquistas e mensagens quando chegam */
  island: boolean
}

export const DEFAULT_CHAT_HOTKEY = 'CommandOrControl+Shift+Enter'
export const OVERLAY_LAYOUT_KEY = 'overlay_layout'
export const MIN_OPACITY = 30
/** quanto tempo uma novidade fica à vista por cima do jogo */
export const NEWS_MS = 6000

export const WIDGET_LABELS: Record<OverlayWidgetId, string> = {
  hora: 'Hora',
  musica: 'Música',
  sessao: 'Esta sessão',
  conquista: 'Conquistas',
  chat: 'Chat do Discord',
  amigos: 'Amigos online'
}

/** tamanho de cada widget no overlay, em px (os fixos são mais pequenos) */
export const WIDGET_SIZE: Record<OverlayWidgetId, { w: number; h: number }> = {
  hora: { w: 340, h: 118 },
  musica: { w: 300, h: 44 },
  sessao: { w: 300, h: 150 },
  conquista: { w: 380, h: 430 },
  chat: { w: 340, h: 330 },
  amigos: { w: 250, h: 190 }
}

const DEFAULT_WIDGETS: Record<OverlayWidgetId, OverlayWidgetConfig> = {
  hora: { overlay: true, pinned: false, x: 3, y: 5 },
  musica: { overlay: true, pinned: true, x: 37.5, y: 4.5 },
  sessao: { overlay: true, pinned: false, x: 3, y: 70 },
  conquista: { overlay: true, pinned: false, x: 30, y: 70 },
  chat: { overlay: true, pinned: true, x: 70, y: 43 },
  amigos: { overlay: false, pinned: false, x: 76, y: 12 }
}

export function defaultOverlayLayout(): OverlayLayout {
  const widgets = Object.fromEntries(OVERLAY_WIDGETS.map((id) => [id, { ...DEFAULT_WIDGETS[id] }])) as OverlayLayout['widgets']
  return { widgets, opacity: 70, onlyNews: false, chatToasts: true, chatHotkey: DEFAULT_CHAT_HOTKEY, collapse: true, minimized: [], trackerLines: true, followLight: true, island: true }
}

/** quanto demoram os widgets a voltar para a ilha, antes de a janela se esconder */
export const OVERLAY_LEAVE_MS = 320

/** só as posições de origem (o botão "Repor posições") */
export function defaultPosition(id: OverlayWidgetId): { x: number; y: number } {
  return { x: DEFAULT_WIDGETS[id].x, y: DEFAULT_WIDGETS[id].y }
}

/** % arredondada a meio ponto e dentro do ecrã */
export function clampPct(v: unknown, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback
  return Math.round(Math.min(98, Math.max(0, n)) * 2) / 2
}

/** Aceita o que vier (guardado ou da interface) e devolve sempre uma disposição válida. */
export function sanitizeOverlayLayout(raw: unknown, base: OverlayLayout = defaultOverlayLayout()): OverlayLayout {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof OverlayLayout, unknown>>
  const rw = (r.widgets && typeof r.widgets === 'object' ? r.widgets : {}) as Record<string, unknown>
  const widgets = Object.fromEntries(OVERLAY_WIDGETS.map((id) => {
    const b = base.widgets[id]
    const w = (rw[id] && typeof rw[id] === 'object' ? rw[id] : {}) as Partial<Record<keyof OverlayWidgetConfig, unknown>>
    return [id, {
      overlay: typeof w.overlay === 'boolean' ? w.overlay : b.overlay,
      pinned: typeof w.pinned === 'boolean' ? w.pinned : b.pinned,
      x: clampPct(w.x, b.x),
      y: clampPct(w.y, b.y)
    }]
  })) as OverlayLayout['widgets']
  const op = typeof r.opacity === 'number' && Number.isFinite(r.opacity) ? Math.round(r.opacity) : base.opacity
  return {
    widgets,
    opacity: Math.min(100, Math.max(MIN_OPACITY, op)),
    onlyNews: typeof r.onlyNews === 'boolean' ? r.onlyNews : base.onlyNews,
    chatToasts: typeof r.chatToasts === 'boolean' ? r.chatToasts : base.chatToasts,
    chatHotkey: normalizeHotkey(r.chatHotkey) ?? base.chatHotkey,
    collapse: typeof r.collapse === 'boolean' ? r.collapse : base.collapse,
    minimized: Array.isArray(r.minimized)
      ? [...new Set(r.minimized.filter((id): id is OverlayWidgetId => OVERLAY_WIDGETS.includes(id as OverlayWidgetId)))]
      : base.minimized,
    trackerLines: typeof r.trackerLines === 'boolean' ? r.trackerLines : base.trackerLines,
    followLight: typeof r.followLight === 'boolean' ? r.followLight : base.followLight,
    island: typeof r.island === 'boolean' ? r.island : base.island
  }
}

/** algum widget fica fixo por cima do jogo */
export const anyPinned = (l: OverlayLayout): boolean => OVERLAY_WIDGETS.some((id) => l.widgets[id].pinned)

/** a janela dos fixos faz falta: há widgets fixos, a ilha, ou as mensagens novas aparecem por cima do jogo */
export const pinnedWanted = (l: OverlayLayout): boolean => anyPinned(l) || l.chatToasts || l.island
