// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { completedLayout } from '../../src/renderer/src/components/ProfileSections'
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

describe('Profile v6', () => {
  it('mostra números, destaque, mais rara, vitrine, lojas, atividade e jogos a 100%', async () => {
    installFakeApi()
    render(<Profile />)
    const numbers = await screen.findByRole('region', { name: 'Números' })
    expect(numbers.textContent).toContain('120')
    expect(numbers.textContent).toContain('41%')
    expect(numbers.textContent).toContain('1 jogo a 100%')
    expect(screen.getByRole('region', { name: 'Jogo favorito' }).textContent).toContain('Dark Souls')
    expect(screen.getByRole('region', { name: 'CONQUISTA MAIS RARA' }).textContent).toContain('Sem um arranhão')
    expect(screen.getByRole('region', { name: 'Vitrine' }).textContent).toContain('Fim da saga')
    expect(screen.getByRole('region', { name: 'Horas por loja' }).textContent).toContain('Epic Games')
    const recent = screen.getByRole('region', { name: 'Atividade recente' })
    expect(recent.textContent).toContain('Desbloqueaste «Sem um arranhão» em')
    expect(recent.textContent).toContain('Sessão de 2h 14m em')
    const cem = screen.getByRole('region', { name: 'Jogos a 100%' })
    expect(cem.textContent).toContain('Hades')
    // a seguir aos 100%, os mais perto, com a percentagem e o que falta
    expect(within(cem).getByRole('group', { name: 'Celeste, 93% feito' }).textContent).toContain('Faltam 2 conquistas')
    expect(cem.textContent).toContain('a seguir, os mais perto')
    // a vitrine estica as peças para ocupar a linha toda
    expect(screen.getByTestId('vitrine').style.gridTemplateColumns).toContain('auto-fit')
    expect(screen.getByText('Disponível')).toBeTruthy()
    expect(screen.getByText('Caçador de platinas.')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'PlayStation, por ligar' })).toBeTruthy()
    expect(screen.queryByText(/Discord/)).toBeNull()
  })

  it('a jogar agora: o cartão mostra o jogo aberto e o estado diz o que estás a jogar', async () => {
    const { profilePage, card } = await import('./fakeApi')
    installFakeApi({ getProfilePage: async () => ({ ...profilePage, playing: { game: card({ id: 7, name: 'Elden Ring' }), startedAt: Math.floor(Date.now() / 1000) - 4320 } }) })
    render(<Profile />)
    const feat = await screen.findByRole('region', { name: 'A jogar agora' })
    expect(feat.textContent).toContain('Elden Ring')
    expect(feat.textContent).toContain('1h 12m')
    expect(screen.getByRole('status').textContent).toContain('A jogar Elden Ring')
  })

  it('mapa de atividade: células com nível e dica, e a vista Tabela', async () => {
    installFakeApi()
    render(<Profile />)
    await screen.findByRole('region', { name: 'Mapa de atividade' })
    const cells = screen.getAllByTestId('hm-cell')
    const busy = cells.find((c) => c.getAttribute('data-tip')?.startsWith('18 dez 2026'))
    expect(busy?.getAttribute('data-tip')).toBe('18 dez 2026: 2 h · 2 conquistas')
    expect(busy?.getAttribute('data-level')).toBe('3')
    expect(cells[cells.length - 1].getAttribute('data-tip')).toBe('20 dez 2026: 30 min')
    fireEvent.click(screen.getByRole('button', { name: 'Tabela' }))
    const table = screen.getByRole('table')
    expect(table.textContent).toContain('Dias com jogo')
    expect(table.textContent).toContain('2,5')
  })

  it('editar: bio, estado e jogo favorito são guardados', async () => {
    const { card } = await import('./fakeApi')
    const api = installFakeApi({ getLibrary: async () => [card({ id: 1, name: 'Dark Souls', hoursPlayed: 46 }), card({ id: 2, name: 'Hades', hoursPlayed: 80 })] })
    render(<Profile />)
    await openEditor()
    const bio = await screen.findByLabelText(/Bio/)
    fireEvent.change(bio, { target: { value: 'Só platinas.' } })
    fireEvent.blur(bio)
    expect(api.setProfileBio).toHaveBeenCalledWith('Só platinas.')
    fireEvent.click(screen.getByRole('button', { name: 'Ocupado' }))
    expect(api.setProfileStatus).toHaveBeenCalledWith('ocupado')
    const select = await screen.findByRole('combobox', { name: 'Jogo favorito' })
    await screen.findByRole('option', { name: 'Hades' })
    fireEvent.change(select, { target: { value: '2' } })
    expect(api.setFavoriteGame).toHaveBeenCalledWith(2)
    fireEvent.change(select, { target: { value: '' } })
    expect(api.setFavoriteGame).toHaveBeenCalledWith(null)
  })

  it('editar: trocar, tirar e acrescentar peças da vitrine', async () => {
    const { ach, card } = await import('./fakeApi')
    const api = installFakeApi({
      getLibrary: async () => [card({ id: 2, name: 'Hades', hoursPlayed: 80 })],
      getAllAchievements: async () => [ach({ id: 5, name: 'Rei da pista', gameName: 'Forza', rarityPct: 1.9, unlockedAt: 1_765_000_000 })]
    })
    render(<Profile />)
    await openEditor()
    fireEvent.click(await screen.findByRole('button', { name: 'Tirar Fim da saga da vitrine' }))
    expect(api.setShowcase).toHaveBeenLastCalledWith([{ kind: 'game', id: 1 }])
    fireEvent.click(screen.getByRole('button', { name: 'Trocar Dark Souls' }))
    fireEvent.click(await screen.findByRole('button', { name: /Hades/ }))
    expect(api.setShowcase).toHaveBeenLastCalledWith([{ kind: 'game', id: 2 }, { kind: 'achievement', id: 1 }])
    fireEvent.click(screen.getByRole('button', { name: '+ Acrescentar' }))
    const dialog = await screen.findByRole('dialog', { name: 'Escolher para a vitrine' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Conquistas' }))
    fireEvent.click(await within(dialog).findByRole('button', { name: /Rei da pista/ }))
    expect(api.setShowcase).toHaveBeenLastCalledWith([{ kind: 'game', id: 1 }, { kind: 'achievement', id: 1 }, { kind: 'achievement', id: 5 }])
  })
})

describe('jogos a 100% e os mais perto', () => {
  it('até duas linhas de 100%; os mais perto acabam a última linha ou fazem uma inteira', () => {
    // 21 jogos a 100% em 10 colunas: mostra 20 (2 linhas) e uma linha dos mais perto
    expect(completedLayout(10, 21, 30)).toEqual({ completed: 20, near: 10 })
    // 12 em 10 colunas: a segunda linha fica com 2 e os mais perto enchem as outras 8
    expect(completedLayout(10, 12, 30)).toEqual({ completed: 12, near: 8 })
    // poucos jogos quase lá: mostra os que há
    expect(completedLayout(6, 3, 1)).toEqual({ completed: 3, near: 1 })
    // nenhum a 100%: uma linha dos mais perto
    expect(completedLayout(6, 0, 9)).toEqual({ completed: 0, near: 6 })
  })
})
