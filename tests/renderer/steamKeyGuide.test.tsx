// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { SteamKeyGuide } from '../../src/renderer/src/screens/SteamKeyGuide'
import { installFakeApi } from './fakeApi'

const KEY = 'A'.repeat(32)

async function submit(key = KEY): Promise<void> {
  fireEvent.change(screen.getByLabelText('Chave da Steam'), { target: { value: key } })
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
}

describe('SteamKeyGuide', () => {
  it('mostra os cinco passos do guia e a ligação para a chave', () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(screen.getByText(/Domain Name/)).toBeTruthy()
    const link = screen.getByRole('link', { name: /steamcommunity\.com\/dev\/apikey/ })
    expect(link.getAttribute('href')).toBe('https://steamcommunity.com/dev/apikey')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noreferrer')
  })

  it('chave válida chama setSteamKey e mostra "Ligado como <nome>"', async () => {
    const setSteamKey = vi.fn(async () => ({ ok: true, name: 'joao' }))
    installFakeApi({ setSteamKey })
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await submit()
    expect(await screen.findByText('Ligado como joao')).toBeTruthy()
    expect(setSteamKey).toHaveBeenCalledWith(KEY)
  })

  it('erro chave mostra "A Steam recusou esta chave"', async () => {
    installFakeApi({ setSteamKey: async () => ({ ok: false, error: 'chave' }) })
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await submit()
    expect(await screen.findByText(/A Steam recusou esta chave/)).toBeTruthy()
  })

  it('erro formato mostra a mensagem de 32 caracteres', async () => {
    installFakeApi({ setSteamKey: async () => ({ ok: false, error: 'formato' }) })
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await submit('abc')
    expect(await screen.findByText('A chave tem de ter 32 caracteres (letras e números).')).toBeTruthy()
  })

  it('perfil privado mostra o passo da privacidade', async () => {
    installFakeApi({ setSteamKey: async () => ({ ok: false, error: 'perfil-privado' }) })
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await submit()
    expect((await screen.findByRole('status')).textContent).toMatch(/Privacidade › Detalhes de jogo: Público/)
  })

  it('limpa o campo e nunca repete a chave nas mensagens', async () => {
    installFakeApi({ setSteamKey: async () => ({ ok: false, error: 'erro' }) })
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await submit()
    await screen.findByText('Algo correu mal. Tenta outra vez.')
    expect((screen.getByLabelText('Chave da Steam') as HTMLInputElement).value).toBe('')
    expect(document.body.textContent).not.toContain(KEY)
  })

  it('o campo é de palavra-passe e o botão Mostrar revela-o', () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    const input = screen.getByLabelText('Chave da Steam') as HTMLInputElement
    expect(input.type).toBe('password')
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar' }))
    expect(input.type).toBe('text')
    expect(screen.getByRole('button', { name: 'Esconder' })).toBeTruthy()
  })

  it('ligado mostra o nome e "Trocar chave", que abre o campo', () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={true} steamName="joao" />)
    expect(screen.getByText('Ligado como joao')).toBeTruthy()
    expect(screen.queryByLabelText('Chave da Steam')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Trocar chave' }))
    expect(screen.getByLabelText('Chave da Steam')).toBeTruthy()
  })

  it('chave guardada mas sem nome de conta mostra "Chave guardada"', () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={true} steamName={null} />)
    expect(screen.getByText('Chave guardada')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Trocar chave' })).toBeTruthy()
  })

  it('sem chave não mostra o indicador', () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    expect(screen.queryByText('Chave guardada')).toBeNull()
  })

  it('desativa Guardar com o campo vazio', async () => {
    installFakeApi()
    render(<SteamKeyGuide hasKey={false} steamName={null} />)
    await waitFor(() => expect((screen.getByRole('button', { name: 'Guardar' }) as HTMLButtonElement).disabled).toBe(true))
  })
})
