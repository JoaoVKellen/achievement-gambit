// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { Achievements } from '../../src/renderer/src/screens/Achievements'
import { ach, installFakeApi, settings } from './fakeApi'

describe('Definições › Contas', () => {
  it('ligar a GOG mostra primeiro o aviso e depois o nome da conta', async () => {
    const api = installFakeApi()
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar conta' }))
    expect(api.connectAccount).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog').textContent).toContain('nunca vê a tua palavra-passe')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('Ligado como joao_gog')).toBeTruthy()
    expect(api.connectAccount).toHaveBeenCalledWith('gog')
  })

  it('o guia explica os passos e como retirar o acesso', async () => {
    installFakeApi()
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Guia' }))
    expect(screen.getByText(/auth\.gog\.com/)).toBeTruthy()
    expect(screen.getByText('Retirar o acesso:')).toBeTruthy()
  })

  it('ligação expirada pede para ligar outra vez e janela fechada não guarda nada', async () => {
    installFakeApi({
      getSettings: async () => ({ ...settings, accounts: [{ id: 'gog', status: 'expirada', userName: 'joao', gameCount: 3 }] }),
      connectAccount: async () => ({ ok: false, error: 'cancelado' })
    })
    render(<Settings />)
    expect(await screen.findByText('Ligação expirada')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ligar outra vez' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText(/Nada foi guardado/)).toBeTruthy()
  })
})

describe('Conquistas', () => {
  it('mostra o resumo, as recentes e filtra por estado e loja', async () => {
    installFakeApi({
      getAllAchievements: async () => [
        ach({ id: 1, name: 'Fim da saga', unlockedAt: 1_766_000_000 }),
        ach({ id: 2, name: 'Lenda nórdica', platform: 'gog', rarityPct: 0.8, rarityTier: 'lendaria', xp: 200 }),
        ach({ id: 3, name: 'Primeira sessão', origin: 'app', platform: null, unlockedAt: 1_766_000_000 })
      ]
    })
    render(<Achievements />)
    expect(await screen.findByText('1 de 2')).toBeTruthy()
    expect(screen.getByText('Desbloqueadas recentemente')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Por fazer' }))
    expect(screen.queryByText('Primeira sessão')).toBeNull()
    expect(screen.getByText('Lenda nórdica')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Todas', pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: 'Steam' }))
    expect(screen.queryByText('Lenda nórdica')).toBeNull()
  })
})
