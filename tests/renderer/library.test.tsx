// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { Library } from '../../src/renderer/src/screens/Library'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { readLibraryView, saveLibraryView } from '../../src/renderer/src/libraryViewPref'
import { game, installFakeApi } from './fakeApi'

describe('Library', () => {
  it('Atualizar chama refresh e fica desativado com texto de espera enquanto corre', async () => {
    let done!: () => void
    const refresh = vi.fn(() => new Promise<void>((r) => (done = r)))
    installFakeApi({ refresh })
    render(<Library onOpenGame={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    const busy = (await screen.findByRole('button', { name: 'A atualizar…' })) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    done()
    await waitFor(() => expect((screen.getByRole('button', { name: 'Atualizar' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('um refresh que falha também volta a ativar o botão', async () => {
    installFakeApi({ refresh: vi.fn(async () => { throw new Error('x') }) })
    render(<Library onOpenGame={() => undefined} />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'Atualizar' }))
    await waitFor(() => expect((screen.getByRole('button', { name: 'Atualizar' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('Adicionar jogo abre o jogo juntado, ou explica porque não deu', async () => {
    const opened: number[] = []
    const addNativeGame = vi.fn()
      .mockResolvedValueOnce({ ok: true as const, gameId: 7 })
      .mockResolvedValueOnce({ ok: false as const, error: 'proibido' as const })
      .mockResolvedValueOnce({ ok: false as const, error: 'cancelado' as const })
    installFakeApi({ addNativeGame })
    render(<Library onOpenGame={(id) => void opened.push(id)} />, { wrapper: LaunchProvider })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar jogo' }))
    await waitFor(() => expect(opened).toEqual([7]))
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar jogo' }))
    expect((await screen.findByRole('status')).textContent).toContain('cracks')
    fireEvent.click(await screen.findByRole('button', { name: 'Adicionar jogo' }))
    await waitFor(() => expect(addNativeGame).toHaveBeenCalledTimes(3))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
  })

  it('os filtros de loja só mostram as plataformas com jogos na biblioteca', async () => {
    const card = (id: number, platforms: string[]) => ({ ...game, id, platforms }) as never
    installFakeApi({ getLibrary: vi.fn(async () => [card(1, ['steam']), card(2, ['epic', 'steam'])]) })
    render(<Library onOpenGame={() => undefined} />, { wrapper: LaunchProvider })
    const group = await screen.findByRole('group', { name: 'Filtrar por loja' })
    await waitFor(() => expect(group.querySelectorAll('button')).toHaveLength(3))
    expect(group.textContent + [...group.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? '').join(',')).toMatch(/Steam/)
  })
})


describe('Vistas da Biblioteca', () => {
  it('o seletor está em Definições › Aparência, não na Biblioteca, e a escolha aplica-se e fica guardada', async () => {
    localStorage.clear()
    installFakeApi({ getLibrary: vi.fn(async () => [{ ...game, id: 1 }] as never) })
    const lib = render(<LaunchProvider><Library onOpenGame={() => undefined} /></LaunchProvider>)
    await screen.findByRole('group', { name: 'Filtrar por loja' })
    expect(screen.queryByRole('button', { name: 'Caixa 3D' })).toBeNull()
    lib.unmount()

    const settings = render(<Settings initialTab="aparencia" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Início e Biblioteca' }))
    const list = screen.getByRole('combobox', { name: 'Jogos na Biblioteca' })
    expect(list.textContent).toBe('Banner')
    fireEvent.click(list)
    fireEvent.click(screen.getByRole('option', { name: 'Caixa 3D' }))
    expect(list.textContent).toBe('Caixa 3D')
    settings.unmount()

    render(<LaunchProvider><Library onOpenGame={() => undefined} /></LaunchProvider>)
    expect(await screen.findAllByTestId('view-caixa')).toHaveLength(1)
  })

  it('a vista guardada com o nome antigo da app continua a valer', () => {
    localStorage.clear()
    localStorage.setItem('gambit-biblioteca-vista', 'disco')
    expect(readLibraryView()).toBe('disco')
    saveLibraryView('caixa')
    expect(readLibraryView()).toBe('caixa')
  })

  it('desenha capa, caixa, disco/cartucho e logótipo com a vista já guardada', async () => {
    const snes = { ...game, id: 2, name: 'Mario', platforms: ['emulacao'], steamAppId: null, coverUrl: null, emulation: { system: 'snes', systemShort: 'SNES', emulator: null, path: 'x' }, art: { tall: 'https://cdn2.steamgriddb.com/grid/a.png' } }
    const semArte = { ...game, id: 3, name: 'Sem Arte', platforms: ['native'], steamAppId: null, coverUrl: null }
    installFakeApi({ getLibrary: vi.fn(async () => [{ ...game, id: 1 }, snes, semArte] as never) })
    const show = (v: string): (() => void) => {
      localStorage.setItem('ourox-biblioteca-vista', v)
      return render(<LaunchProvider><Library onOpenGame={() => undefined} /></LaunchProvider>).unmount
    }
    let close = show('capa')
    await waitFor(() => expect(screen.getAllByTestId('card-art').some((i) => (i as HTMLImageElement).src.endsWith('/570/library_600x900.jpg'))).toBe(true))
    expect(screen.getByTestId('card-art-name').textContent).toBe('Sem Arte')
    close()
    close = show('caixa')
    expect(await screen.findAllByTestId('view-caixa')).toHaveLength(3)
    close()
    close = show('disco')
    expect(await screen.findAllByTestId('view-disco')).toHaveLength(2)
    expect(screen.getAllByTestId('view-cartucho')).toHaveLength(1)
    close()
    show('logo')
    expect((await screen.findByTestId('card-logo') as HTMLImageElement).src).toContain('/570/logo.png')
    expect(screen.getAllByTestId('card-logo-name').map((e) => e.textContent)).toEqual(['Mario', 'Sem Arte'])
  })
})
