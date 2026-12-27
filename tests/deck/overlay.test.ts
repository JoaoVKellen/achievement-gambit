import { describe, expect, it, vi } from 'vitest'
import { isGameMode, overlayEnv, systemEnv } from '../../src/main/deck/env'
import { createLinuxOpener } from '../../src/main/deck/opener'
import { createDeckOverlay, type OverlayChild } from '../../src/main/deck/overlayHost'
import type { FromOverlay, ToOverlay } from '../../src/main/deck/overlayMessages'

function fakeChild(): OverlayChild & { sent: ToOverlay[]; say(m: FromOverlay): void; die(): void } {
  const cbs: Record<string, (...a: never[]) => void> = {}
  const sent: ToOverlay[] = []
  return {
    sent, send: (m) => sent.push(m), kill: vi.fn(),
    on: (ev: string, cb: (...a: never[]) => void) => { cbs[ev] = cb },
    say: (m) => (cbs['message'] as unknown as (m: FromOverlay) => void)(m),
    die: () => (cbs['exit'] as unknown as (c: number) => void)(1)
  } as ReturnType<typeof fakeChild>
}

describe('Modo de Jogo', () => {
  it('reconhece a sessão do gamescope e deixa o Windows e o ambiente de trabalho como estão', () => {
    expect(isGameMode({ GAMESCOPE_WAYLAND_DISPLAY: 'gamescope-0' }, 'linux')).toBe(true)
    expect(isGameMode({ XDG_CURRENT_DESKTOP: 'gamescope' }, 'linux')).toBe(true)
    expect(isGameMode({ XDG_CURRENT_DESKTOP: 'KDE' }, 'linux')).toBe(false)
    expect(isGameMode({ GAMESCOPE_WAYLAND_DISPLAY: 'gamescope-0' }, 'win32')).toBe(false)
  })
  it('o overlay vai para o ecrã principal sem a biblioteca da Steam', () => {
    expect(overlayEnv({ DISPLAY: ':1', LD_PRELOAD: 'x', LD_LIBRARY_PATH: 'y' }, ':0')).toEqual({ DISPLAY: ':0', LD_LIBRARY_PATH: 'y' })
    expect(systemEnv({ HOME: 'h', LD_PRELOAD: 'x', LD_LIBRARY_PATH: 'y', APPDIR: 'z' })).toEqual({ HOME: 'h' })
  })
  it('steam:// vai para o programa da Steam; sem ele, e o resto, pelo caminho normal', async () => {
    const base = { openExternal: vi.fn(async () => undefined), spawnDetached: vi.fn() }
    let flatpak = true
    const exec = vi.fn(async () => undefined)
    const o = createLinuxOpener(base, async () => flatpak, exec)
    await o.openExternal('steam://rungameid/620')
    expect(exec).toHaveBeenCalledWith('steam', ['steam://rungameid/620'])
    await o.openExternal('https://exemplo.pt')
    expect(base.openExternal).toHaveBeenCalledTimes(1)
    exec.mockRejectedValueOnce(new Error('ENOENT') as never)
    await o.openExternal('steam://rungameid/7')
    expect(base.openExternal).toHaveBeenLastCalledWith('steam://rungameid/7')
    await o.openExternal('heroic://launch?appName=a')
    expect(exec).toHaveBeenLastCalledWith('flatpak', ['run', 'com.heroicgameslauncher.hgl', 'heroic://launch?appName=a'])
    flatpak = false
    await o.openExternal('heroic://launch?appName=b')
    expect(exec).toHaveBeenLastCalledWith('heroic', ['heroic://launch?appName=b'])
  })
  it('abre, espera pela janela, responde aos pedidos e recupera se ela morrer', async () => {
    const kids = [fakeChild(), fakeChild()]
    let n = 0
    const onHide = vi.fn()
    const o = createDeckOverlay({ start: () => kids[n++], call: async (m) => { if (m === 'mau') throw new Error('não'); return m }, onHide, log: () => undefined })
    o.toggle()
    expect(o.isOpen()).toBe(true)
    expect(kids[0].sent).toEqual([])
    kids[0].say({ t: 'ready' })
    expect(kids[0].sent).toEqual([{ t: 'show' }])
    kids[0].say({ t: 'call', id: 1, method: 'getOverlay', args: [] })
    kids[0].say({ t: 'call', id: 2, method: 'mau', args: [] })
    await new Promise((r) => setTimeout(r, 0))
    expect(kids[0].sent.slice(1)).toEqual([{ t: 'reply', id: 1, ok: true, value: 'getOverlay' }, { t: 'reply', id: 2, ok: false, error: 'não' }])
    kids[0].die()
    expect(o.isOpen()).toBe(false)
    expect(onHide).toHaveBeenCalledTimes(1)
    o.toggle()
    kids[1].say({ t: 'ready' })
    o.toggle()
    expect(kids[1].sent).toEqual([{ t: 'show' }, { t: 'hide' }])
  })
})
