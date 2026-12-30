// @vitest-environment jsdom
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Sharper, sharperUrls } from '../../src/renderer/src/components/Sharper'

const URL_OF = (id: number, f: string): string => `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/${f}`
const boxOf = (w: number, h: number): void => { vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: w, height: h } as DOMRect) }
const big = (c: HTMLElement): HTMLImageElement | null => c.querySelector('img[data-sharper]')
afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('versão grande das imagens da Steam', () => {
  it('só se pede quando a normal ficaria esticada', () => {
    expect(sharperUrls(570, 'tall', 300, 450, 1)).toEqual([])
    expect(sharperUrls(570, 'tall', 400, 400, 1)).toEqual([URL_OF(570, 'library_600x900_2x.jpg')])
    // um ecrã com o Windows a 150% precisa de mais píxeis para o mesmo tamanho
    expect(sharperUrls(570, 'tall', 300, 450, 1.5)).toEqual([URL_OF(570, 'library_600x900_2x.jpg')])
    // o fundo do Big Picture a 1080p é mais alto do que o banner normal
    expect(sharperUrls(570, 'hero', 1920, 1080, 1)).toEqual([URL_OF(570, 'library_hero_2x.jpg')])
    expect(sharperUrls(570, 'hero', 1700, 340, 1)).toEqual([])
    expect(sharperUrls(null, 'hero', 4000, 2000, 1)).toEqual([])
  })

  it('aparece por cima da normal só depois de carregar', async () => {
    boxOf(620, 290)
    const { container } = render(<div><Sharper appId={101} kind="wide" /></div>)
    await waitFor(() => expect(big(container)?.getAttribute('src')).toBe(URL_OF(101, 'header_2x.jpg')))
    expect(big(container)?.style.opacity).toBe('0')
    fireEvent.load(big(container)!)
    expect(big(container)?.style.opacity).toBe('1')
  })

  it('sem a maior tenta a seguinte, sem nenhuma fica a normal, e não volta a pedir o que falta', async () => {
    boxOf(620, 290)
    const { container, unmount } = render(<div><Sharper appId={102} kind="wide" /></div>)
    await waitFor(() => expect(big(container)?.getAttribute('src')).toBe(URL_OF(102, 'header_2x.jpg')))
    fireEvent.error(big(container)!)
    expect(big(container)?.getAttribute('src')).toBe(URL_OF(102, 'capsule_616x353.jpg'))
    fireEvent.error(big(container)!)
    expect(big(container)?.getAttribute('src')).toBeNull()
    expect(big(container)?.style.opacity).toBe('0')
    unmount()
    const again = render(<div><Sharper appId={102} kind="wide" /></div>)
    expect(big(again.container)?.getAttribute('src')).toBeNull()
  })

  it('numa caixa pequena, ou num jogo sem Steam, não pede nada', () => {
    boxOf(160, 160)
    const small = render(<div><Sharper appId={103} kind="tall" /></div>)
    expect(big(small.container)?.getAttribute('src')).toBeNull()
    const none = render(<div><Sharper appId={null} kind="tall" /></div>)
    expect(big(none.container)).toBeNull()
  })
})
