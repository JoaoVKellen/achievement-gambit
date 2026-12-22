// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { installFakeApi } from './fakeApi'
import { ToastView, readToast, readToastStyling } from '../../src/renderer/src/Toast'
import type { ToastPayload } from '../../src/shared/api'

const unlock: ToastPayload = {
  kind: 'unlock', gameName: 'Hades', name: 'Fuga do Tártaro', description: 'Foge pela primeira vez.', iconUrl: null,
  xp: 150, rarityTier: 'epica', rarityPct: 3.2, dark: true
}

describe('readToast', () => {
  it('lê o pop-up do endereço e ignora lixo', () => {
    expect(readToast(`?toast=${encodeURIComponent(JSON.stringify(unlock))}`)).toEqual(unlock)
    expect(readToast('?toast=%7Bx')).toBeNull()
    expect(readToast('?toast=' + encodeURIComponent('{"kind":"outro"}'))).toBeNull()
    expect(readToast('')).toBeNull()
  })
})

describe('ToastView', () => {
  it('conquista: jogo, nome, XP e raridade', () => {
    render(<ToastView toast={unlock} />)
    const s = screen.getByRole('status').textContent ?? ''
    expect(s).toContain('Conquista desbloqueada · Hades')
    expect(s).toContain('Fuga do Tártaro')
    expect(s).toContain('+150 XP')
    expect(s).toContain('Épica · 3,2%')
  })
  it('teste e resumo', () => {
    const { rerender } = render(<ToastView toast={{ ...unlock, test: true }} />)
    expect(screen.getByRole('status').textContent).toContain('Notificação de teste')
    rerender(<ToastView toast={{ kind: 'summary', count: 4, xp: 320, dark: false }} />)
    expect(screen.getByRole('status').textContent).toContain('E mais 4 conquistas')
    expect(screen.getByRole('status').textContent).toContain('+320 XP')
  })
})

describe('pop-ups da Descobrir e dos desafios', () => {
  it('lê e mostra o alerta de preço e o desafio cumprido', () => {
    const price: ToastPayload = { kind: 'price', title: 'Chrono Reach', price: 19.4, currency: 'EUR', shop: 'Kinguin', target: 20, imageUrl: null, dark: true }
    const challenge: ToastPayload = { kind: 'challenge', title: 'Mestre do Ourox', xp: 1000, rewardTitle: 'Grão-Mestre', dark: true }
    expect(readToast(`?toast=${encodeURIComponent(JSON.stringify(price))}`)).toEqual(price)
    expect(readToast(`?toast=${encodeURIComponent(JSON.stringify(challenge))}`)).toEqual(challenge)
    const { rerender } = render(<ToastView toast={price} />)
    let s = screen.getByRole('status').textContent ?? ''
    expect(s).toContain('Chegou ao teu preço alvo')
    expect(s).toContain('Chrono Reach')
    expect(s).toContain('19,40 €')
    expect(s).toContain('Kinguin · alvo 20,00 €')
    rerender(<ToastView toast={challenge} />)
    s = screen.getByRole('status').textContent ?? ''
    expect(s).toContain('Desafio cumprido')
    expect(s).toContain('Mestre do Ourox')
    expect(s).toContain('«Grão-Mestre»')
    expect(s).toContain('+1.000 XP')
  })
})

describe('som do pop-up', () => {
  it('toca o som escolhido uma vez, com o volume das definições', async () => {
    const played: { src: string; volume: number }[] = []
    vi.stubGlobal('Audio', class {
      volume = 1
      constructor(public src: string) {}
      play(): Promise<void> {
        played.push({ src: this.src, volume: this.volume })
        return Promise.resolve()
      }
    })
    const api = installFakeApi({ getNotificationSound: vi.fn(async () => ({ url: 'data:audio/mpeg;base64,SUQz', volume: 0.35 })) })
    render(<ToastView toast={unlock} />)
    await waitFor(() => expect(played).toEqual([{ src: 'data:audio/mpeg;base64,SUQz', volume: 0.35 }]))
    expect(api.getNotificationSound).toHaveBeenCalledTimes(1)
    vi.unstubAllGlobals()
  })
  it('sem som escolhido fica em silêncio', async () => {
    const play = vi.fn()
    vi.stubGlobal('Audio', class { play = play })
    const api = installFakeApi({ getNotificationSound: vi.fn(async () => null) })
    render(<ToastView toast={unlock} />)
    await waitFor(() => expect(api.getNotificationSound).toHaveBeenCalled())
    expect(play).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('pop-up das etiquetas', () => {
  it('uma mostra o nome; várias juntam-se num só aviso', () => {
    const { rerender } = render(<ToastView toast={{ kind: 'tag', names: ['Coruja'], dark: true }} />)
    expect(screen.getByRole('status').textContent).toContain('Etiqueta novaCoruja')
    rerender(<ToastView toast={{ kind: 'tag', names: ['Coruja', 'Coroado'], dark: true }} />)
    expect(screen.getByRole('status').textContent).toContain('Ganhaste 2 etiquetas')
    expect(readToast(`?toast=${encodeURIComponent('{"kind":"tag","names":["Coruja"],"dark":true}')}`)).toMatchObject({ kind: 'tag' })
  })
})

describe('avisos com estilo próprio', () => {
  const toast = { kind: 'unlock' as const, gameName: 'Hades', name: 'Sem um arranhão', description: null, iconUrl: null, xp: 120, rarityTier: 'rara' as const, rarityPct: 4.2, dark: true }
  it('lê o estilo do endereço; o que for estranho fica no de sempre', () => {
    expect(readToastStyling('?estilo=epico&cor=FF7BD0&lado=esquerdo')).toEqual({ style: 'epico', color: '#FF7BD0', side: 'esquerdo' })
    expect(readToastStyling('?estilo=xx&cor=url(x)')).toEqual({ style: 'ilha', color: '#F4C452', side: 'direito' })
  })
  it('cada estilo mostra o nome da conquista; o alerta de preço fica no cartão', () => {
    for (const style of ['epico', 'cartucho', 'minimo'] as const) {
      const { container, unmount } = render(<ToastView toast={toast} look={{ style, color: '#F4C452', side: 'direito' }} />)
      expect(container.querySelector(`[data-style="${style}"]`)?.textContent).toContain('Sem um arranhão')
      unmount()
    }
    const { container } = render(<ToastView toast={{ kind: 'price', title: 'Hades', price: 9, currency: 'EUR', shop: 'Steam', target: 10, imageUrl: null, dark: true }} look={{ style: 'epico', color: '#F4C452', side: 'direito' }} />)
    expect(container.querySelector('[data-style]')).toBeNull()
  })
})
