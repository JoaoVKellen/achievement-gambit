// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SteamFamilySection, familyStatusText } from '../../src/renderer/src/screens/SteamFamily'
import { GameCard } from '../../src/renderer/src/components/GameCard'
import { isAllowedExternal } from '../../src/main/externalLinks'
import { card, installFakeApi } from './fakeApi'

describe('Steam Family', () => {
  it('ligar mostra primeiro o aviso e só depois abre a página da Steam', async () => {
    const api = installFakeApi()
    render(<SteamFamilySection f={{ status: 'desligado', name: null, gameCount: null, members: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }))
    expect(api.connectSteamFamily).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog').textContent).toContain('nunca vê a tua palavra-passe')
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText(/etiqueta Família/)).toBeTruthy()
    expect(api.connectSteamFamily).toHaveBeenCalledTimes(1)
  })

  it('entrou, mas a conta não está numa família: não diz que os jogos vão aparecer', async () => {
    installFakeApi({ connectSteamFamily: async () => ({ ok: true, status: 'sem-familia' }) })
    render(<SteamFamilySection f={{ status: 'desligado', name: null, gameCount: null, members: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect((await screen.findByRole('alert')).textContent).toContain('não está em nenhuma família')
  })

  it('janela fechada: diz que nada foi guardado', async () => {
    installFakeApi({ connectSteamFamily: async () => ({ ok: false, error: 'cancelado' }) })
    render(<SteamFamilySection f={{ status: 'expirada', name: null, gameCount: null, members: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ligar outra vez' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(await screen.findByText(/Nada foi guardado/)).toBeTruthy()
  })

  it('estado: nome da família e quantos jogos partilha', () => {
    expect(familyStatusText({ status: 'ligado', name: 'Casa', gameCount: 12, members: 3 })).toBe('Família "Casa" · 12 jogos partilhados')
    expect(familyStatusText({ status: 'ligado', name: null, gameCount: 1, members: 2 })).toBe('Ligada · 1 jogo partilhado')
    expect(familyStatusText({ status: 'sem-familia', name: null, gameCount: 0, members: null })).toContain('nenhuma família')
  })

  it('o guia diz o que fazer, por ordem, com a ligação para a Steam', () => {
    installFakeApi()
    render(<SteamFamilySection f={{ status: 'desligado', name: null, gameCount: null, members: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Guia da Steam Family' }))
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      '1. Na Steam: ter uma família', '2. Aqui: ligar a tua conta', '3. Ver os jogos', 'Se correr mal'
    ])
    const href = screen.getByRole('link', { name: 'gestão da família na Steam' }).getAttribute('href') ?? ''
    expect(isAllowedExternal(href)).toBe(true)
    expect(screen.getByText(/Espera que a janela feche sozinha/)).toBeTruthy()
  })

  it('com a conta já ligada, o guia não manda ligar de novo', () => {
    installFakeApi()
    render(<SteamFamilySection f={{ status: 'sem-familia', name: null, gameCount: 0, members: null }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Guia da Steam Family' }))
    expect(screen.getByText(/a tua conta está ligada/)).toBeTruthy()
    expect(screen.queryByText(/Espera que a janela feche/)).toBeNull()
  })

  it('o cartão de um jogo da família tem a etiqueta Família', () => {
    installFakeApi()
    render(<GameCard game={card({ id: 9, name: 'Portal 2', family: true, installed: false })} onOpen={() => undefined} />)
    expect(screen.getByText('Família')).toBeTruthy()
  })
})
