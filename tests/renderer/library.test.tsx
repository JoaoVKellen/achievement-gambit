// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Library } from '../../src/renderer/src/screens/Library'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { installFakeApi } from './fakeApi'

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
})
