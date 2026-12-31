import { describe, it, expect } from 'vitest'
import { hotkeyFromEvent, hotkeyLabel, normalizeHotkey } from '../src/shared/hotkey'

const ev = (code: string, m: { ctrl?: boolean; alt?: boolean; shift?: boolean } = {}) => ({ key: '', code, ctrlKey: !!m.ctrl, altKey: !!m.alt, shiftKey: !!m.shift })

describe('atalho do quick overlay', () => {
  it('converte teclas carregadas em atalhos do Electron', () => {
    expect(hotkeyFromEvent(ev('KeyG', { ctrl: true, shift: true }))).toBe('CommandOrControl+Shift+G')
    expect(hotkeyFromEvent(ev('Digit1', { alt: true }))).toBe('Alt+1')
    expect(hotkeyFromEvent(ev('F10'))).toBe('F10')
    expect(hotkeyFromEvent(ev('ArrowUp', { ctrl: true }))).toBe('CommandOrControl+Up')
    expect(hotkeyFromEvent(ev('Numpad5', { ctrl: true, alt: true }))).toBe('CommandOrControl+Alt+num5')
  })
  it('recusa teclas sozinhas, só Shift com letra e só modificadores', () => {
    expect(hotkeyFromEvent(ev('KeyG'))).toBeNull()
    expect(hotkeyFromEvent(ev('KeyG', { shift: true }))).toBeNull()
    expect(hotkeyFromEvent(ev('ControlLeft', { ctrl: true }))).toBeNull()
    expect(hotkeyFromEvent(ev('Escape', { ctrl: true }))).toBeNull()
  })
  it('valida o que chega pela ipc', () => {
    expect(normalizeHotkey('Shift+Ctrl+G')).toBe('CommandOrControl+Shift+G')
    expect(normalizeHotkey('CommandOrControl+Shift+G')).toBe('CommandOrControl+Shift+G')
    expect(normalizeHotkey('Super+G')).toBeNull()
    expect(normalizeHotkey('Ctrl+Ctrl+G')).toBeNull()
    expect(normalizeHotkey('Ctrl+Shift+;rm')).toBeNull()
    expect(normalizeHotkey(42)).toBeNull()
  })
  it('mostra o atalho de forma legível', () => {
    expect(hotkeyLabel('CommandOrControl+Shift+G')).toBe('Ctrl+Shift+G')
    expect(hotkeyLabel('Alt+num5')).toBe('Alt+Num 5')
    expect(hotkeyLabel('CommandOrControl+Shift+Space')).toBe('Ctrl+Shift+Espaço')
  })
})
