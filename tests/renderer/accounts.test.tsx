// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { accountStatusText } from '../../src/renderer/src/screens/Accounts'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { Achievements } from '../../src/renderer/src/screens/Achievements'
import { ach, installFakeApi, settings } from './fakeApi'

describe('Definições › Contas', () => {
  it('ligar a GOG mostra primeiro o aviso e depois o nome da conta', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="lojas" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ligar conta' }))
    expect(api.connectAccount).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog').textContent).toContain('nunca vê a tua palavra-passe')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText('Ligado como joao_gog')).toBeTruthy()
    expect(api.connectAccount).toHaveBeenCalledWith('gog')
  })

  it('o guia explica os passos e como retirar o acesso', async () => {
    installFakeApi()
    render(<Settings initialTab="lojas" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Guia' }))
    expect(screen.getByText(/auth\.gog\.com/)).toBeTruthy()
    expect(screen.getByText('Retirar o acesso:')).toBeTruthy()
  })

  it('ligação expirada pede para ligar outra vez e janela fechada não guarda nada', async () => {
    installFakeApi({
      getSettings: async () => ({ ...settings, accounts: [{ id: 'gog', status: 'expirada', userName: 'joao', gameCount: 3 }] }),
      connectAccount: async () => ({ ok: false, error: 'cancelado' })
    })
    render(<Settings initialTab="lojas" />)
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

  it('os troféus da PlayStation têm filtro e linha no progresso por loja; lojas sem conquistas não aparecem', async () => {
    installFakeApi({
      getAllAchievements: async () => [
        ach({ id: 1, name: 'Fim da saga', unlockedAt: 1_766_000_000 }),
        ach({ id: 2, name: 'Platina', platform: 'psn', unlockedAt: 1_766_000_000 })
      ]
    })
    render(<Achievements />)
    expect(await screen.findByText('2 de 2')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Ubisoft' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'PlayStation' }))
    expect(screen.queryAllByText('Fim da saga').length).toBeLessThan(2)
    expect(screen.getAllByText('Platina').length).toBeGreaterThan(0)
  })
})

describe('estado de uma conta', () => {
  it('um só jogo diz-se no singular', () => {
    const a = { id: 'ea' as const, status: 'ligado' as const, userName: 'João' }
    expect(accountStatusText({ ...a, gameCount: 1 })).toBe('Ligado como João · 1 jogo')
    expect(accountStatusText({ ...a, gameCount: 2 })).toBe('Ligado como João · 2 jogos')
  })
})

describe('Contas: Epic e Xbox', () => {
  it('cada loja tem a sua linha e o seu guia', async () => {
    installFakeApi({
      getSettings: async () => ({
        ...settings,
        accounts: [
          { id: 'gog', status: 'desligado', userName: null, gameCount: null },
          { id: 'epic', status: 'ligado', userName: 'JoaoEpic', gameCount: 42 },
          { id: 'xbox', status: 'desligado', userName: null, gameCount: null }
        ]
      })
    })
    render(<Settings initialTab="lojas" />)
    expect(await screen.findByText('Ligado como JoaoEpic · 42 jogos')).toBeTruthy()
    const guides = screen.getAllByRole('button', { name: 'Guia' })
    expect(guides).toHaveLength(3)
    fireEvent.click(guides[2])
    expect(screen.getByText(/login\.live\.com/)).toBeTruthy()
    expect(screen.getByText(/gamertag/)).toBeTruthy()
  })
})

describe('Aviso de atualização', () => {
  it('aparece quando há versão pronta e reinicia a pedido', async () => {
    const { UpdateBanner } = await import('../../src/renderer/src/components/UpdateBanner')
    const api = installFakeApi({ getUpdateState: async () => ({ version: '0.3.0', percent: 100, ready: true }) })
    render(<UpdateBanner />)
    expect(await screen.findByText('Versão 0.3.0 pronta')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Instalar agora' }))
    expect(api.installUpdate).toHaveBeenCalled()
  })
  it('ao encontrar uma versão mostra logo o aviso com o download', async () => {
    const { UpdateBanner } = await import('../../src/renderer/src/components/UpdateBanner')
    installFakeApi({ getUpdateState: async () => ({ version: '0.4.0', percent: 40, ready: false }) })
    render(<UpdateBanner />)
    expect(await screen.findByText('Há uma versão nova: 0.4.0')).toBeTruthy()
    expect(screen.getByText('A descarregar… 40%')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Instalar agora' })).toBeNull()
  })
  it('novidades aparecem uma vez e fecham', async () => {
    const { WhatsNew } = await import('../../src/renderer/src/components/UpdateBanner')
    const api = installFakeApi({ getWhatsNew: async () => ({ version: '0.4.0', items: ['Ubisoft e EA'] }) })
    render(<WhatsNew />)
    expect(await screen.findByRole('dialog', { name: 'Novidades da versão 0.4.0' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fixe' }))
    expect(api.dismissWhatsNew).toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
  it('sem versão pronta não mostra nada', async () => {
    const { UpdateBanner } = await import('../../src/renderer/src/components/UpdateBanner')
    installFakeApi()
    const { container } = render(<UpdateBanner />)
    await new Promise((r) => setTimeout(r, 10))
    expect(container.textContent).toBe('')
  })
})
