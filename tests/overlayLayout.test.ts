import { describe, it, expect } from 'vitest'
import { hotkeyFromEvent, normalizeHotkey } from '../src/shared/hotkey'
import { OVERLAY_WIDGETS, anyPinned, clampPct, defaultOverlayLayout, pinnedWanted, sanitizeOverlayLayout } from '../src/shared/overlayLayout'
import { pinnedShouldShow } from '../src/main/overlay/pinned'

describe('overlay à medida: disposição', () => {
  it('de origem: música e chat fixos no jogo, amigos fora do overlay, Ctrl+Shift+Enter para o chat', () => {
    const l = defaultOverlayLayout()
    expect(OVERLAY_WIDGETS.filter((id) => l.widgets[id].pinned)).toEqual(['musica', 'chat'])
    expect(OVERLAY_WIDGETS.filter((id) => !l.widgets[id].overlay)).toEqual(['amigos'])
    expect(l).toMatchObject({ opacity: 70, onlyNews: false, chatToasts: true, chatHotkey: 'CommandOrControl+Shift+Enter' })
    // cópias independentes
    l.widgets.hora.x = 50
    expect(defaultOverlayLayout().widgets.hora.x).toBe(3)
  })

  it('aceita o guardado e corrige o estranho', () => {
    const l = sanitizeOverlayLayout({
      widgets: { hora: { overlay: false, pinned: true, x: 12.26, y: -4 }, chat: { x: 'muito', y: 400 }, intruso: { overlay: true } },
      opacity: 5, onlyNews: 'sim', chatToasts: false, chatHotkey: 'G'
    })
    expect(l.widgets.hora).toEqual({ overlay: false, pinned: true, x: 12.5, y: 0 })
    expect(l.widgets.chat).toEqual({ overlay: true, pinned: true, x: 70, y: 98 })
    expect(Object.keys(l.widgets)).toEqual([...OVERLAY_WIDGETS])
    expect(l.opacity).toBe(30)
    expect(l.onlyNews).toBe(false)
    expect(l.chatToasts).toBe(false)
    expect(l.chatHotkey).toBe('CommandOrControl+Shift+Enter')
    expect(sanitizeOverlayLayout(null)).toEqual(defaultOverlayLayout())
    expect(sanitizeOverlayLayout({ opacity: 250 }).opacity).toBe(100)
  })

  it('encolher os fixos vem ligado e os minimizados só guardam widgets conhecidos, sem repetidos', () => {
    const d = defaultOverlayLayout()
    expect(d.collapse).toBe(true)
    expect(d.minimized).toEqual([])
    const l = sanitizeOverlayLayout({ collapse: false, minimized: ['chat', 'chat', 'intruso', 3, 'musica'] })
    expect(l.collapse).toBe(false)
    expect(l.minimized).toEqual(['chat', 'musica'])
    expect(sanitizeOverlayLayout({ collapse: 'não', minimized: 'chat' })).toMatchObject({ collapse: true, minimized: [] })
  })

  it('arredonda a meio ponto e não deixa sair do ecrã', () => {
    expect(clampPct(33.3, 0)).toBe(33.5)
    expect(clampPct(-1, 0)).toBe(0)
    expect(clampPct(120, 0)).toBe(98)
    expect(clampPct(NaN, 7)).toBe(7)
  })

  it('a janela dos fixos só faz falta com fixos, com a ilha ou com as mensagens por cima do jogo', () => {
    const l = defaultOverlayLayout()
    expect(anyPinned(l)).toBe(true)
    for (const id of OVERLAY_WIDGETS) l.widgets[id].pinned = false
    expect(anyPinned(l)).toBe(false)
    expect(pinnedWanted(l)).toBe(true)
    expect(pinnedWanted({ ...l, chatToasts: false })).toBe(true)
    expect(pinnedWanted({ ...l, chatToasts: false, island: false })).toBe(false)
  })

  it('o atalho do chat pode usar Enter', () => {
    expect(normalizeHotkey('Ctrl+Shift+Enter')).toBe('CommandOrControl+Shift+Enter')
    expect(hotkeyFromEvent({ key: 'Enter', code: 'Enter', ctrlKey: true, altKey: false, shiftKey: true })).toBe('CommandOrControl+Shift+Enter')
    expect(normalizeHotkey('Enter')).toBeNull()
  })
})

describe('widgets fixos: quando aparecem', () => {
  it('com um jogo aberto e fixos escolhidos; nunca com o overlay aberto; a escrever, sempre', () => {
    expect(pinnedShouldShow({ game: true, wanted: true, overlayOpen: false, front: true }, false)).toBe(true)
    expect(pinnedShouldShow({ game: false, wanted: true, overlayOpen: false, front: true }, false)).toBe(false)
    expect(pinnedShouldShow({ game: true, wanted: false, overlayOpen: false, front: true }, false)).toBe(false)
    expect(pinnedShouldShow({ game: true, wanted: true, overlayOpen: true, front: true }, false)).toBe(false)
    expect(pinnedShouldShow({ game: false, wanted: false, overlayOpen: false, front: true }, true)).toBe(true)
    expect(pinnedShouldShow({ game: true, wanted: true, overlayOpen: true, front: true }, true)).toBe(false)
    expect(pinnedShouldShow({ game: true, wanted: true, overlayOpen: false, front: false }, false)).toBe(false)
  })
})
