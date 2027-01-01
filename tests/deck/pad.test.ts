import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BTN_MENU, BTN_VIEW, ComboTracker, HOLD_MS, gamepadEvents, watchPadCombo } from '../../src/main/deck/pad'
import type { PadCombo } from '../../src/shared/padCombo'

const DEVICES = `I: Bus=0003 Vendor=28de Product=11ff Version=0001
N: Name="Microsoft X-Box 360 pad 0"
H: Handlers=event9 js0
B: EV=20000b
B: KEY=7cdb000000000000 0 0 0 0

I: Bus=0011 Vendor=0001 Product=0001 Version=ab83
N: Name="AT Translated Set 2 keyboard"
H: Handlers=sysrq kbd event2 leds
B: KEY=402000000 3803078f800d001 feffffdfffefffff fffffffffffffffe
`
const key = (code: number, value: number): Buffer => {
  const b = Buffer.alloc(24)
  b.writeUInt16LE(1, 16); b.writeUInt16LE(code, 18); b.writeInt32LE(value, 20)
  return b
}

describe('View + Menu na Steam Deck', () => {
  it('só os comandos de jogo contam', () => expect(gamepadEvents(DEVICES)).toEqual(['/dev/input/event9']))
  it('dispara uma vez por combinação', () => {
    const c = new ComboTracker()
    const push = (...b: Buffer[]): boolean => { const all = Buffer.concat(b); return c.push(all, all.length) }
    expect(push(key(BTN_VIEW, 1))).toBe(false)
    expect(push(key(0x130, 1))).toBe(false)
    expect(push(key(BTN_MENU, 1))).toBe(true)
    expect(push(key(BTN_MENU, 1))).toBe(false)
    expect(push(key(BTN_MENU, 0), key(BTN_MENU, 1))).toBe(true)
  })

  it('se o Linux perder o largar de um botão, ele não fica preso', () => {
    const c = new ComboTracker()
    const dropped = Buffer.alloc(24)
    dropped.writeUInt16LE(3, 18)
    const push = (...b: Buffer[]): boolean => { const all = Buffer.concat(b); return c.push(all, all.length) }
    push(key(BTN_VIEW, 1))
    push(dropped)
    expect(push(key(BTN_MENU, 1))).toBe(false)
    expect(push(key(BTN_VIEW, 1))).toBe(true)
  })

  it('com outros botões escolhidos, só esses disparam, mesmo mudados com a app aberta', () => {
    let combo: PadCombo = ['l3', 'r3']
    const c = new ComboTracker(() => combo)
    const press = (a: number, b: number): boolean => { const all = Buffer.concat([key(a, 1), key(b, 1), key(a, 0), key(b, 0)]); return c.push(all, all.length) }
    expect(press(BTN_VIEW, BTN_MENU)).toBe(false)
    expect(press(0x13d, 0x13e)).toBe(true)
    combo = ['view', 'r1']
    expect(press(0x13d, 0x13e)).toBe(false)
    expect(press(BTN_VIEW, 0x137)).toBe(true)
  })

  describe('a vigiar', () => {
    beforeEach(() => { vi.useFakeTimers() })
    afterEach(() => { vi.useRealTimers() })
    it('o mesmo toque visto em dois comandos conta uma vez, e um comando desligado fecha-se', () => {
      const two = DEVICES + '\n' + DEVICES.split('\n\n')[0].replace('event9', 'event10')
      let queue: Record<number, Buffer[]> = {}
      let broken = false
      const closed: number[] = []
      const fired = vi.fn()
      const stop = watchPadCombo(fired, {
        now: () => Date.now(),
        io: {
          devices: () => two,
          open: (p) => Number(/\d+$/.exec(p)![0]),
          read: (fd, buf) => { if (broken && fd === 10) throw new Error('ENODEV'); const b = queue[fd]?.shift(); if (!b) return 0; b.copy(buf); return b.length },
          close: (fd) => { closed.push(fd) }
        }
      })
      vi.advanceTimersByTime(50)
      const combo = (): Buffer[] => [Buffer.concat([key(BTN_VIEW, 1), key(BTN_MENU, 1), key(BTN_VIEW, 0), key(BTN_MENU, 0)])]
      queue = { 9: combo() }
      vi.advanceTimersByTime(80)
      queue = { 10: combo() }
      vi.advanceTimersByTime(80)
      expect(fired).toHaveBeenCalledTimes(1)
      vi.advanceTimersByTime(600)
      queue = { 9: combo() }
      vi.advanceTimersByTime(80)
      expect(fired).toHaveBeenCalledTimes(2)
      broken = true
      vi.advanceTimersByTime(50)
      expect(closed).toContain(10)
      stop()
      expect(closed).toContain(9)
    })
    it('manter a combinação é outro pedido, feito uma vez; um toque curto não o faz', () => {
      const queue: Buffer[] = []
      const fired = vi.fn()
      const held = vi.fn()
      const stop = watchPadCombo(fired, {
        onHold: held,
        now: () => Date.now(),
        io: { devices: () => DEVICES, open: () => 9, read: (_fd, buf) => { const b = queue.shift(); if (!b) return 0; b.copy(buf); return b.length }, close: () => undefined }
      })
      vi.advanceTimersByTime(50)
      queue.push(key(BTN_VIEW, 1), key(BTN_MENU, 1))
      vi.advanceTimersByTime(200)
      queue.push(key(BTN_VIEW, 0), key(BTN_MENU, 0))
      vi.advanceTimersByTime(HOLD_MS * 2)
      expect(fired).toHaveBeenCalledTimes(1)
      expect(held).not.toHaveBeenCalled()
      queue.push(key(BTN_VIEW, 1), key(BTN_MENU, 1))
      vi.advanceTimersByTime(HOLD_MS * 3)
      expect(fired).toHaveBeenCalledTimes(2)
      expect(held).toHaveBeenCalledTimes(1)
      stop()
    })
  })
})
