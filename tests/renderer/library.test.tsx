// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Library } from '../../src/renderer/src/screens/Library'
import { LaunchProvider } from '../../src/renderer/src/launch'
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

