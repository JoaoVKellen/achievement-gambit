// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { fmtBytes } from '../../src/renderer/src/format'
import { Game } from '../../src/renderer/src/screens/Game'
import { SaveCopiesSection } from '../../src/renderer/src/screens/SaveCopySettings'
import { installFakeApi, savesView } from './fakeApi'

const openTab = async (): Promise<void> => {
  render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
  fireEvent.click(await screen.findByRole('button', { name: 'Saves' }).catch(() => screen.findByRole('radio', { name: 'Saves' })).catch(() => screen.findByText('Saves')))
}

describe('separador Saves', () => {
  it('repor pede confirmação, avisa da cloud da loja e deixa anular', async () => {
    const api = installFakeApi()
    await openTab()
    fireEvent.click(await screen.findByRole('button', { name: /^Repor / }))
    expect(api.restoreSave).not.toHaveBeenCalled()
    expect(screen.getByRole('group', { name: 'Confirmar reposição' }).textContent).toContain('escolhe o deste computador')
    fireEvent.click(screen.getByRole('button', { name: 'Repor este save' }))
    expect(await screen.findByText('Save reposto.')).toBeTruthy()
    expect(api.restoreSave).toHaveBeenCalledWith(1, 'c2')
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }))
    expect(await screen.findByText('Voltou o save que estava.')).toBeTruthy()
    expect(api.restoreSave).toHaveBeenLastCalledWith(1, 'antes-1')
  })

  it('diz porque não repôs', async () => {
    installFakeApi({ restoreSave: vi.fn(async () => ({ ok: false as const, error: 'aberto' as const })) })
    await openTab()
    fireEvent.click(await screen.findByRole('button', { name: /^Repor / }))
    fireEvent.click(screen.getByRole('button', { name: 'Repor este save' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Fecha o jogo')
  })

  it('desligado nas Definições, o separador não aparece', async () => {
    installFakeApi({ getSaves: vi.fn(async () => ({ ...savesView, on: false, status: 'sem-suporte' as const })) })
    render(<Game id={1} onBack={() => undefined} />, { wrapper: LaunchProvider })
    await screen.findByText('Comprar')
    await waitFor(() => expect(screen.queryByText('Saves')).toBeNull())
  })
})

describe('Definições › Saves', () => {
  it('desliga tudo com um interruptor', async () => {
    const api = installFakeApi()
    render(<SaveCopiesSection />)
    expect(await screen.findByText('Pasta das cópias')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Guardar cópias dos saves' }))
    await waitFor(() => expect(api.setSaveSettings).toHaveBeenCalledWith({ on: false }))
  })
  it('tamanhos', () => expect([812_000, 2_400_000, 1_500_000_000].map(fmtBytes)).toEqual(['812 KB', '2,4 MB', '1,5 GB']))
})
