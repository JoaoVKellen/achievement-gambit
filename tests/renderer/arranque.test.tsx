// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { OPTIONS, PALETTE_NAMES, applyTheme, bootLook, bootQuery, readBoot, styleOf, type BootLook, type PaletteKey } from '../../src/shared/appStyle'
import { App } from '../../src/renderer/src/App'
import { BOOT_MS, Boot, bootPad } from '../../src/renderer/src/arranque/Boot'
import { BOOTS, bootCtx } from '../../src/renderer/src/arranque/temas'
import { sceneClock } from '../../src/renderer/src/cenas/LiveCanvas'
import type { Appearance } from '../../src/shared/api'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { installFakeApi, settings } from './fakeApi'

const THEMES = PALETTE_NAMES.map((p) => p.key)
const themed = (k: PaletteKey): Appearance => applyTheme(DEFAULT_APPEARANCE, k)
const lookOf = (k: PaletteKey): BootLook => bootLook(themed(k))
/** um contexto de desenho que aceita tudo: serve para correr as cenas, não para as ver */
const paper = (): CanvasRenderingContext2D => {
  const g = { addColorStop: () => undefined }
  return new Proxy({}, { get: (_, key) => (/^create.*Gradient$/.test(String(key)) ? () => g : () => undefined), set: () => true }) as CanvasRenderingContext2D
}

describe('Arranque: o que a janela recebe no endereço', () => {
  it.each(THEMES)('%s: o tema, a cor, as opções e o modo chegam iguais', (k) => {
    const a = themed(k), own: Appearance = { ...a, custom: { ...styleOf(a), accent: 'violeta', opts: (OPTIONS[k] ?? []).map((o) => o.options.at(-1)!.key) } }
    for (const x of [a, own]) {
      const l = readBoot(`?deck=1&${bootQuery(x)}`)
      expect(l).toEqual(bootLook(x))
      expect(l?.palette).toBe(k)
    }
  })
  it('desligado não vai nada', () => {
    const a = themed('onda')
    expect(bootQuery({ ...a, custom: { ...styleOf(a), boot: false } })).toBeNull()
    expect(readBoot('')).toBeNull()
    expect(readBoot('?deck=1')).toBeNull()
  })
  it('um endereço estranho nunca passa texto para a página', () => {
    expect(readBoot('?arranque=url(x)')).toBeNull()
    expect(readBoot('?arranque=toString')).toBeNull()
    expect(readBoot('?arranque=torres&cor=url(x)&op=javascript&modo=x')).toEqual({ ...lookOf('torres'), mode: 'escuro' })
  })
})

describe('Arranque: cada tema tem o seu', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { cleanup(); vi.useRealTimers() })

  it.each(THEMES)('%s: mostra o logótipo do Ourox, em direto e sem imagens paradas, e sai sozinho em 3 segundos', (k) => {
    const done = vi.fn()
    render(<Boot look={lookOf(k)} name="Jogador" onDone={done} />)
    const boot = screen.getByTestId('arranque')
    expect(boot.dataset.kind).toBe(k)
    expect(screen.getAllByRole('img', { name: 'Ourox' })).toHaveLength(1)
    expect(boot.querySelector('canvas')).toBeTruthy()
    expect(boot.querySelector('img')).toBeNull()
    expect(boot.innerHTML).not.toMatch(/\.(webp|png|jpe?g|gif)/)
    const ms = BOOTS[k].ms ?? BOOT_MS
    expect(ms).toBeLessThanOrEqual(BOOT_MS)
    act(() => { vi.advanceTimersByTime(ms - 1) })
    expect(done).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(1) })
    expect(done).toHaveBeenCalledTimes(1)
  })

  it.each(THEMES)('%s: a cena desenha-se do princípio ao fim com todas as opções', (k) => {
    const groups = OPTIONS[k] ?? []
    const looks = [lookOf(k), ...groups.flatMap((g, i) => g.options.map((o) => ({ ...lookOf(k), opts: groups.map((x, q) => (q === i ? o.key : x.options[0].key)) }))), { ...lookOf(k), mode: 'claro' as const, accent: 'verde' as const }]
    for (const l of looks) {
      const draw = BOOTS[k].scene?.(bootCtx(l)), c = paper()
      for (const t of [0, 0.4, 0.6, 1, 1.6, 2.4, 3]) draw?.(c, 320, 200, t)
    }
    sceneClock.current = 6
  })

  it.each(['neon', 'terminal', 'bd', 'fanzine', 'grimorio', 'aero', 'torres', 'onda'] as const)('%s: acaba à velocidade do fundo da app, que continua do mesmo segundo', (k) => {
    const c = paper(), draw = BOOTS[k].scene!(bootCtx(lookOf(k)))
    const at = (t: number): number => { draw(c, 320, 200, t); return sceneClock.current }
    const seconds = [0, 0.5, 1, 1.5, 2, 2.5, 3].map(at)
    expect(seconds).toEqual([...seconds].sort((a, b) => a - b))
    expect(seconds[0]).toBe(6)
    // no fim, um segundo da cena é quase um segundo a sério
    expect((at(3) - at(2.65)) / 0.35).toBeLessThan(1.8)
    expect(sceneClock.current).toBe(at(2.65))
    sceneClock.current = 6
  })

  it('uma tecla, um clique ou um botão do comando saltam-no, uma só vez e sem chegar à app', () => {
    const below = vi.fn()
    window.addEventListener('keydown', below)
    for (const skip of [() => fireEvent.keyDown(document.body, { key: 'Enter' }), () => fireEvent.pointerDown(document.body), () => act(() => bootPad.current?.())]) {
      const done = vi.fn()
      render(<Boot look={lookOf('torres')} name={null} onDone={done} />)
      skip(); skip()
      act(() => { vi.advanceTimersByTime(400) })
      expect(done).toHaveBeenCalledTimes(1)
      cleanup()
    }
    expect(below).not.toHaveBeenCalled()
    expect(bootPad.current).toBeNull()
    window.removeEventListener('keydown', below)
  })

  it('o nome e a app que chegam a meio não o recomeçam', () => {
    const { rerender } = render(<Boot look={lookOf('tarot')} name={null} onDone={() => undefined} />)
    const canvas = screen.getByTestId('arranque').querySelector('canvas'), done = vi.fn()
    act(() => { vi.advanceTimersByTime(2000) })
    rerender(<Boot look={lookOf('tarot')} name="Jogador" onDone={done} />)
    expect(screen.getByTestId('arranque').querySelector('canvas')).toBe(canvas)
    act(() => { vi.advanceTimersByTime(BOOT_MS - 2000) })
    expect(done).toHaveBeenCalledTimes(1)
  })
})

describe('Arranque na app', () => {
  afterEach(() => { cleanup(); window.history.replaceState(null, '', '/') })
  const open = async (k: PaletteKey): Promise<ReturnType<typeof installFakeApi>> => {
    const api = installFakeApi({ getSettings: async () => ({ ...settings, appearance: themed(k) }) })
    render(<App />)
    if (k !== 'sempre') await screen.findByTestId('skin-menu')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Definições' }))[0])
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Início e Biblioteca' }))
    return api
  }

  it('a janela só o mostra quando o endereço o pede, e o fundo só se desenha quando ele começa a sair', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, appearance: themed('encaixe') }) })
    const first = render(<App />)
    await screen.findByTestId('backdrop')
    expect(screen.queryByTestId('arranque')).toBeNull()
    first.unmount()
    window.history.replaceState(null, '', `/?${bootQuery(themed('encaixe'))}`)
    render(<App />)
    expect(screen.getByTestId('arranque').dataset.kind).toBe('encaixe')
    await screen.findByTestId('skin-menu')
    expect(screen.queryByTestId('backdrop')).toBeNull()
    fireEvent.pointerDown(document.body)
    expect(screen.getByTestId('backdrop')).toBeTruthy()
    expect(screen.getByTestId('arranque')).toBeTruthy()
    await waitFor(() => expect(screen.queryByTestId('arranque')).toBeNull())
  })

  it.each(['sempre', 'onda', 'tarot'] as const)('%s: nas Definições vê-se e desliga-se', async (k) => {
    const api = await open(k)
    fireEvent.click(await screen.findByRole('button', { name: 'Ver' }))
    expect(screen.getByTestId('arranque').dataset.kind).toBe(k)
    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(screen.queryByTestId('arranque')).toBeNull())
    fireEvent.click(screen.getByRole('checkbox', { name: 'Arranque do tema' }))
    await waitFor(() => expect(vi.mocked(api.setAppearance).mock.lastCall?.[0].custom?.boot).toBe(false))
  })
})
