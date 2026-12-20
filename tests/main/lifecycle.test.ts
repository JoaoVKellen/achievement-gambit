import { describe, it, expect, vi } from 'vitest'
import { createCoalescingRunner, needsWindow, shouldQuitOnAllClosed } from '../../src/main/lifecycle'

describe('shouldQuitOnAllClosed', () => {
  it('sai quando o vigia está parado', () => {
    expect(shouldQuitOnAllClosed({ watcherActive: false })).toBe(true)
  })
  it('fica vivo enquanto um jogo é vigiado', () => {
    expect(shouldQuitOnAllClosed({ watcherActive: true })).toBe(false)
  })
  it('fica vivo enquanto há recolhas ao fechar a decorrer', () => {
    expect(shouldQuitOnAllClosed({ watcherActive: false, pendingCloseSyncs: 1 })).toBe(false)
    expect(shouldQuitOnAllClosed({ watcherActive: false, pendingCloseSyncs: 0 })).toBe(true)
  })
})

describe('needsWindow', () => {
  it('precisa de janela quando não existe ou foi destruída', () => {
    expect(needsWindow(null)).toBe(true)
    expect(needsWindow({ isDestroyed: () => true })).toBe(true)
    expect(needsWindow({ isDestroyed: () => false })).toBe(false)
  })
})

describe('createCoalescingRunner', () => {
  function deferred(): { promise: Promise<void>; resolve: () => void } {
    let resolve!: () => void
    const promise = new Promise<void>((r) => (resolve = r))
    return { promise, resolve }
  }

  it('N pedidos durante um ciclo dão exatamente um ciclo seguinte; todos esperam pela mesma promessa', async () => {
    const gates: ReturnType<typeof deferred>[] = []
    const fn = vi.fn(() => {
      const d = deferred()
      gates.push(d)
      return d.promise
    })
    const runner = createCoalescingRunner(fn)
    const first = runner.run()
    expect(runner.isRunning()).toBe(true)
    const a = runner.run()
    const b = runner.run()
    const c = runner.run()
    expect(b).toBe(a)
    expect(c).toBe(a)
    expect(fn).toHaveBeenCalledTimes(1)
    gates[0].resolve()
    await first
    await Promise.resolve()
    await Promise.resolve()
    expect(fn).toHaveBeenCalledTimes(2)
    gates[1].resolve()
    await a
    await Promise.resolve()
    expect(fn).toHaveBeenCalledTimes(2)
    expect(runner.isRunning()).toBe(false)
  })

  it('um erro não bloqueia o seguinte e é entregue ao onError', async () => {
    const onError = vi.fn()
    let n = 0
    const runner = createCoalescingRunner(async () => {
      if (n++ === 0) throw new Error('boom')
    }, onError)
    await runner.run()
    expect(onError).toHaveBeenCalledTimes(1)
    await runner.run()
    expect(n).toBe(2)
  })
})
