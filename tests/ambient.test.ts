import { describe, expect, it } from 'vitest'
import { ambientFromPixels, contrast, isArtUrl } from '../src/shared/ambient'

const img = (pixels: [number, number, number][], order: 'rgba' | 'bgra' = 'rgba'): Uint8Array =>
  Uint8Array.from(pixels.flatMap(([r, g, b]) => order === 'rgba' ? [r, g, b, 255] : [b, g, r, 255]))

const hueOf = (h: string): number => {
  const n = parseInt(h.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b)
  const x = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return (x * 60 + 360) % 360
}

describe('cores do jogo', () => {
  it('tira o âmbar das tochas de uma cena de pedra cinzenta', () => {
    const stone = Array.from({ length: 90 }, (): [number, number, number] => [60, 62, 61])
    const torch = Array.from({ length: 10 }, (): [number, number, number] => [235, 150, 60])
    const p = ambientFromPixels(img([...stone, ...torch]))!
    expect(p).not.toBeNull()
    expect(hueOf(p.accentDark)).toBeGreaterThan(20)
    expect(hueOf(p.accentDark)).toBeLessThan(45)
  })

  it('lê píxeis BGRA como os do nativeImage', () => {
    const blue = Array.from({ length: 50 }, (): [number, number, number] => [40, 90, 230])
    const a = ambientFromPixels(img(blue, 'bgra'), 'bgra')!
    expect(Math.abs(a.hue - ambientFromPixels(img(blue))!.hue)).toBeLessThan(2)
    expect(a.hue).toBeGreaterThan(200)
    expect(a.hue).toBeLessThan(240)
  })

  it('devolve null numa imagem cinzenta ou vazia (a app fica com as suas cores)', () => {
    expect(ambientFromPixels(img(Array.from({ length: 40 }, (): [number, number, number] => [90, 90, 92])))).toBeNull()
    expect(ambientFromPixels(new Uint8Array(0))).toBeNull()
  })

  it('os botões aguentam texto branco e o acento claro aguenta o fundo claro', () => {
    for (const c of [[250, 240, 80], [80, 240, 120], [120, 200, 255], [255, 80, 200]] as [number, number, number][]) {
      const p = ambientFromPixels(img(Array.from({ length: 20 }, () => c)))!
      expect(contrast(p.button, '#FFFFFF')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.accentLight, '#E4E7ED')).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.accentDark, '#1A1C22')).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('só aceita endereços https', () => {
    expect(isArtUrl('https://cdn.cloudflare.steamstatic.com/steam/apps/1/header.jpg')).toBe(true)
    expect(isArtUrl('http://x/y.jpg')).toBe(false)
    expect(isArtUrl('file:///C:/x.jpg')).toBe(false)
    expect(isArtUrl(42)).toBe(false)
  })
})
