// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { GameDetailsView } from '../../src/shared/api'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { RichText } from '../../src/renderer/src/richText'
import { Game } from '../../src/renderer/src/screens/Game'
import { installFakeApi } from './fakeApi'

const details: GameDetailsView = {
  appId: 570, name: 'Dark Souls', shortDescription: 'Prepara-te para morrer.',
  aboutHtml: '<h2>Sobre</h2><p>Um jogo <strong>difícil</strong>.</p><img src="https://shared.akamai.steamstatic.com/x.gif">',
  developers: ['FromSoftware'], publishers: ['Bandai Namco'], releaseDate: '24 mar, 2016', comingSoon: false, genres: ['Ação', 'RPG'],
  metacritic: { score: 89, url: null },
  screenshots: [
    { thumb: 'https://shared.akamai.steamstatic.com/s1t.jpg', full: 'https://shared.akamai.steamstatic.com/s1.jpg' },
    { thumb: 'https://shared.akamai.steamstatic.com/s2t.jpg', full: 'https://shared.akamai.steamstatic.com/s2.jpg' }
  ],
  movies: [{ id: 7, name: 'Trailer de lançamento', thumb: 'https://shared.akamai.steamstatic.com/m.jpg', file: 'https://video.akamai.steamstatic.com/m.mp4', hls: null }],
  requirements: {
    minimum: [{ label: 'SO', value: 'Windows 10' }, { label: 'Memória', value: '8 GB de RAM' }],
    recommended: [{ label: 'SO', value: 'Windows 11' }]
  },
  storeUrl: 'https://store.steampowered.com/app/570/', fetchedAt: 1
}

describe('RichText', () => {
  it('mantém só etiquetas seguras e imagens da Steam; nunca scripts, eventos ou iframes', () => {
    const { container } = render(
      <RichText html={'<p onclick="x()">Olá <b>forte</b><script>alert(1)</script></p><iframe src="https://evil"></iframe><img src="https://evil.example/x.png" onerror="x()"><img src="https://cdn.akamai.steamstatic.com/a.png"><a href="https://evil">ligação</a>'} />
    )
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.querySelector('a')).toBeNull()
    expect(container.querySelector('[onclick]')).toBeNull()
    const imgs = Array.from(container.querySelectorAll('img')).map((i) => i.getAttribute('src'))
    expect(imgs).toEqual(['https://cdn.akamai.steamstatic.com/a.png'])
    expect(container.querySelector('strong')?.textContent).toBe('forte')
    expect(container.textContent).toContain('ligação')
  })
})

describe('Página do jogo: Acerca de, Galeria, Requisitos', () => {
  const open = async (over = {}): Promise<void> => {
    installFakeApi({ getGameDetails: vi.fn(async () => ({ ...details, ...over })) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByText('Prepara-te para morrer.')
  }

  it('Acerca de mostra a descrição e os factos', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Acerca de' }))
    expect(screen.getByRole('heading', { name: 'Sobre' })).toBeTruthy()
    expect(screen.getByText('FromSoftware')).toBeTruthy()
    expect(screen.getByText('89')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver na loja da Steam' }).getAttribute('href')).toBe('https://store.steampowered.com/app/570/')
  })

  it('Galeria: vídeos primeiro, abre em grande e navega com as setas', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Galeria (3)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ver vídeo: Trailer de lançamento' }))
    const box = screen.getByRole('dialog', { name: 'Galeria' })
    expect(box.querySelector('video')).toBeTruthy()
    expect(within(box).getByText('1 / 3 · Trailer de lançamento')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(box.querySelector('img')?.getAttribute('src')).toBe('https://shared.akamai.steamstatic.com/s1.jpg')
    fireEvent.click(within(box).getByRole('button', { name: 'Anterior' }))
    fireEvent.click(within(box).getByRole('button', { name: 'Anterior' }))
    expect(within(box).getByText('3 / 3')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Requisitos: mínimos e recomendados', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Requisitos' }))
    expect(screen.getByRole('heading', { name: 'Mínimos' })).toBeTruthy()
    expect(screen.getByText('8 GB de RAM')).toBeTruthy()
    expect(screen.getByText('Windows 11')).toBeTruthy()
  })

  it('sem página na Steam: avisa em cada separador', async () => {
    installFakeApi({ getGameDetails: vi.fn(async () => null) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(await screen.findByRole('button', { name: 'Requisitos' }))
    await waitFor(() => expect(screen.getByText(/A Steam não tem página para este jogo/)).toBeTruthy())
  })
})
