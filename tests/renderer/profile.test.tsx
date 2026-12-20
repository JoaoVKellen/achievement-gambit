// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { installFakeApi, profile } from './fakeApi'

/** A personalização só aparece depois de carregar em "Editar perfil". */
async function openEditor(): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
}

describe('Profile', () => {
  it('a personalização fica escondida até carregar em Editar perfil', async () => {
    installFakeApi()
    render(<Profile />)
    await screen.findByRole('button', { name: 'Editar perfil' })
    expect(screen.queryByRole('heading', { name: 'Personalizar perfil' })).toBeNull()
    await openEditor()
    expect(screen.getByRole('heading', { name: 'Personalizar perfil' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }))
    expect(screen.queryByRole('heading', { name: 'Personalizar perfil' })).toBeNull()
  })
  it('já não há distintivos no perfil', async () => {
    installFakeApi()
    render(<Profile />)
    await openEditor()
    expect(screen.queryByText('Distintivos em destaque')).toBeNull()
    expect(screen.queryByText('Distintivo')).toBeNull()
  })
})

describe('Profile com refresco', () => {
  it('depois de escolher o título, o cabeçalho e a barra lateral mostram-no', async () => {
    const { App } = await import('../../src/renderer/src/App')
    const { mockSystemDark } = await import('./fakeApi')
    mockSystemDark(false)
    let title: string | null = 'Novato'
    let emit: () => void = () => undefined
    installFakeApi({
      getProfile: async () => ({ ...profile, title, availableTitles: ['Novato', 'Aprendiz'] }),
      setTitle: async (t) => { title = t; emit() },
      onDataChanged: (cb) => { const prev = emit; emit = () => { prev(); cb() }; return () => undefined }
    })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Abrir perfil' }))
    await openEditor()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar o título Aprendiz' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir perfil' }).textContent).toContain('Nível 12 · Aprendiz'))
    expect(screen.getByRole('region', { name: 'Cabeçalho do perfil' }).textContent).toContain('Aprendiz')
  })

  it('se guardar falhar, mostra mensagem', async () => {
    installFakeApi({
      getProfile: async () => ({ ...profile, availableTitles: ['Novato', 'Aprendiz'] }),
      setTitle: async () => { throw new Error('x') }
    })
    render(<Profile />)
    await openEditor()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar o título Aprendiz' }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Não foi possível guardar o título.'))
  })
})

describe('Profile v2', () => {
  it('títulos de nível: abertos até ao nível atual, bloqueados acima', async () => {
    const api = installFakeApi()
    render(<Profile />)
    await openEditor()
    const aprendiz = await screen.findByRole('button', { name: 'Usar o título Aprendiz' })
    expect((screen.getByRole('button', { name: 'Aventureiro: abre no nível 20' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(aprendiz)
    expect(api.setTitle).toHaveBeenCalledWith('Aprendiz')
  })
  it('título escrito pelo jogador vai com custom = true', async () => {
    const api = installFakeApi()
    render(<Profile />)
    await openEditor()
    fireEvent.change(await screen.findByLabelText('O meu título'), { target: { value: '  Rei dos Souls ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Usar este' }))
    expect(api.setTitle).toHaveBeenCalledWith('Rei dos Souls', true)
  })
  it('efeitos abrem com o nível', async () => {
    const api = installFakeApi()
    render(<Profile />)
    await openEditor()
    fireEvent.click(await screen.findByRole('button', { name: 'Usar o efeito Metálico' }))
    expect(api.setTitleEffect).toHaveBeenCalledWith('metal')
    expect((screen.getByRole('button', { name: 'Efeito Halo: abre no nível 20' }) as HTMLButtonElement).disabled).toBe(true)
  })
  it('mostra a medalha do nível 10 e as plataformas ligadas', async () => {
    installFakeApi()
    render(<Profile />)
    expect(await screen.findByRole('img', { name: 'Medalha de nível 10, Bronze' })).toBeTruthy()
    expect(await screen.findByRole('img', { name: 'Steam, ligada' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'GOG, por ligar' })).toBeTruthy()
  })
  it('banner: escolher um pré-definido e mostrar o ficheiro do jogador', async () => {
    const api = installFakeApi({ getProfile: async () => ({ ...profile, banner: { kind: 'file', url: 'data:image/gif;base64,R0lGODlh' } }) })
    render(<Profile />)
    await openEditor()
    fireEvent.click(await screen.findByRole('button', { name: 'Ardósia' }))
    expect(api.setBannerPreset).toHaveBeenCalledWith('ardosia')
    expect(screen.getByTestId('profile-banner').querySelector('img')?.getAttribute('src')).toBe('data:image/gif;base64,R0lGODlh')
    fireEvent.click(screen.getByRole('button', { name: 'Remover o meu banner' }))
    expect(api.setProfileMedia).toHaveBeenCalledWith('banner', null)
  })
  it('etiquetas pequenas com o nome escrito', async () => {
    installFakeApi()
    render(<Profile />)
    const header = await screen.findByRole('region', { name: 'Cabeçalho do perfil' })
    expect(header.textContent).toContain('Perfeccionista')
  })
})
