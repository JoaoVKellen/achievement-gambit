// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { OwnerPanel as Panel, Reaction } from '../../src/shared/api'
import { OwnerPanel } from '../../src/renderer/src/components/OwnerPanel'
import { REACTION_MS, ReactionBurst } from '../../src/renderer/src/components/ReactionBurst'
import { act } from 'react'
import { installFakeApi } from './fakeApi'

describe('painel dos códigos', () => {
  it('não aparece a quem não é o dono', async () => {
    const api = installFakeApi({})
    const { container } = render(<OwnerPanel connected />)
    await waitFor(() => expect(api.getOwnerPanel).toHaveBeenCalled())
    expect(container.textContent).toBe('')
  })

  it('cria um código, mostra-o uma vez e cancela-o depois de confirmar', async () => {
    const panel: Panel = { sets: [{ key: 'veu', name: 'O véu', max: 1, people: 1 }, { key: 'b', name: 'Outro', max: null, people: 0 }], codes: [{ id: 'c1', set: 'veu', max: 1, used: 1, cancelled: false, createdAt: 0 }] }
    const api = installFakeApi({ getOwnerPanel: vi.fn(async () => panel), createCode: vi.fn(async () => 'ABCD-EFGH-2345'), cancelCode: vi.fn(async () => undefined) })
    render(<OwnerPanel connected />)
    fireEvent.click(await screen.findByRole('button', { name: 'Criar' }))
    expect((await screen.findByTestId('codigo-novo')).textContent).toBe('ABCD-EFGH-2345')
    expect(api.createCode).toHaveBeenCalledWith('veu', 1)
    expect(screen.getByText(/O véu só aceita 1 pessoa ao todo/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByText(/deixa de o ter/)).toBeTruthy()
    expect(api.cancelCode).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar o código' }))
    await waitFor(() => expect(api.cancelCode).toHaveBeenCalledWith('c1'))
  })

  it('carrega o ficheiro de um conjunto e diz porque não serviu', async () => {
    const api = installFakeApi({ getOwnerPanel: vi.fn(async () => ({ sets: [], codes: [] })), uploadSecretSet: vi.fn(async () => { throw new Error("Error invoking remote method 'x': Error: O ficheiro não é um conjunto do Ourox") }) })
    render(<OwnerPanel connected />)
    fireEvent.change(await screen.findByLabelText('Ficheiro do conjunto'), { target: { files: [{ text: async () => '{}' }] } })
    expect((await screen.findByRole('alert')).textContent).toBe('O ficheiro não é um conjunto do Ourox')
    expect(api.uploadSecretSet).toHaveBeenCalledWith('{}')
  })
})

describe('reações no ecrã', () => {
  const r = (name: string, kind: Reaction['kind']): Reaction => ({ from: '1', name, kind, at: 0 })
  it('aparecem uma a uma, com o nome', async () => {
    vi.useFakeTimers()
    try {
      const list = [r('Rita', 'coracao'), r('Diogo', 'fantasma')]
      installFakeApi({ getPulse: vi.fn(async () => ({ gameOpen: false, reactions: list.splice(0) })) })
      render(<ReactionBurst />)
      await act(async () => { await vi.advanceTimersByTimeAsync(0) })
      expect(screen.getByRole('status').textContent).toBe('Rita mandou-te um coração')
      await act(async () => { await vi.advanceTimersByTimeAsync(REACTION_MS) })
      expect(screen.getByRole('status').textContent).toBe('Diogo pregou-te um susto')
      await act(async () => { await vi.advanceTimersByTimeAsync(REACTION_MS) })
      expect(screen.queryByRole('status')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('com um jogo aberto, esperam', async () => {
    const api = installFakeApi({ getPulse: vi.fn(async () => ({ gameOpen: true, reactions: [r('Rita', 'raio')] })) })
    render(<ReactionBurst />)
    await waitFor(() => expect(api.getPulse).toHaveBeenCalled())
    await act(async () => undefined)
    expect(screen.queryByRole('status')).toBeNull()
  })
})
