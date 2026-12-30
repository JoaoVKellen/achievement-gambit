// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/renderer/src/App'
import { Settings } from '../../src/renderer/src/screens/Settings'
import { installFakeApi, settings } from './fakeApi'

describe('Settings', () => {
  it('perfil privado mostra o passo para tornar os detalhes de jogo públicos', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, steamStatus: 'perfil-privado' }) })
    render(<Settings initialTab="lojas" />)
    expect(
      await screen.findByText(/Perfil Steam › Editar perfil › Privacidade › Detalhes de jogo: Público/)
    ).toBeTruthy()
  })

  it('com a Steam ligada noutro aparelho não avisa: diz de onde vêm os dados', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, steamStatus: 'sem-conta', steamFrom: 'R-Deck', hasKey: false }) })
    render(<Settings initialTab="lojas" />)
    expect((await screen.findByText(/^Ligada em R-Deck\./)).getAttribute('role')).toBeNull()
    expect(screen.queryByText(/sessão iniciada neste PC/)).toBeNull()
    expect(screen.getByText('Não é precisa aqui')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Lojas e contas' })).toBeTruthy()
  })

  it('Atualizar chama refresh, fica desativado com texto de espera e volta ao fim', async () => {
    let done!: () => void
    const refresh = vi.fn(() => new Promise<void>((r) => (done = r)))
    installFakeApi({ refresh })
    render(<Settings initialTab="lojas" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Atualizar' }))
    expect(refresh).toHaveBeenCalledTimes(1)
    const busy = (await screen.findByRole('button', { name: 'A atualizar…' })) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    fireEvent.click(busy)
    expect(refresh).toHaveBeenCalledTimes(1)
    done()
    await waitFor(() => expect((screen.getByRole('button', { name: 'Atualizar' }) as HTMLButtonElement).disabled).toBe(false))
  })

  it('Procurar atualizações: diz quando já está na versão mais recente', async () => {
    const checkForUpdates = vi.fn(async () => ({ status: 'latest' as const }))
    installFakeApi({ checkForUpdates })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    expect(await screen.findByText('Já tens a versão mais recente.')).toBeTruthy()
    expect(checkForUpdates).toHaveBeenCalledTimes(1)
  })

  it('Procurar atualizações: com versão nova avisa que descarrega e instala sozinha', async () => {
    let done!: (v: { status: 'downloading'; version: string }) => void
    const checkForUpdates = vi.fn(() => new Promise<{ status: 'downloading'; version: string }>((r) => (done = r)))
    installFakeApi({ checkForUpdates })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    const busy = (await screen.findByRole('button', { name: 'A procurar…' })) as HTMLButtonElement
    expect(busy.disabled).toBe(true)
    done({ status: 'downloading', version: '0.6.0' })
    expect(await screen.findByText(/Encontrei a versão 0\.6\.0\. Está a descarregar/)).toBeTruthy()
  })

  it('Procurar atualizações na versão Portátil aponta para a página de transferências', async () => {
    installFakeApi({ checkForUpdates: async () => ({ status: 'unavailable' as const, reason: 'portable' as const }) })
    render(<Settings />)
    fireEvent.click(await screen.findByRole('button', { name: 'Procurar atualizações' }))
    const link = (await screen.findByRole('link', { name: 'github.com › Releases' })) as HTMLAnchorElement
    expect(link.href).toBe('https://github.com/JoaoVKellen/ourox/releases/latest')
  })

  it('Battle.net mostra a deteção automática e "Procurar agora" pede uma recolha', async () => {
    const refresh = vi.fn(async () => undefined)
    installFakeApi({
      refresh,
      getSettings: async () => ({ ...settings, autoDetected: [{ platform: 'battlenet', installed: 2 }] })
    })
    render(<Settings initialTab="lojas" />)
    expect(await screen.findByText('Deteção automática: 2 jogos instalados')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Procurar agora' }))
    expect(refresh).toHaveBeenCalledTimes(1)
  })
  it('Pastas de jogos: mostra as encontradas sozinhas, junta e tira pastas', async () => {
    const addGameFolder = vi.fn(async () => 'E:\\Jogos antigos')
    const removeGameFolder = vi.fn(async () => undefined)
    installFakeApi({
      addGameFolder,
      removeGameFolder,
      getSettings: async () => ({ ...settings, gameFolders: { auto: ['D:\\Games'], custom: ['E:\\Jogos antigos'] } })
    })
    render(<Settings initialTab="lojas" />)
    const list = await screen.findByRole('list', { name: 'Pastas de jogos' })
    expect(list.textContent).toContain('D:\\Games')
    expect(list.textContent).toContain('Encontrada sozinha')
    expect(screen.queryByRole('button', { name: 'Tirar D:\\Games' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Tirar E:\\Jogos antigos' }))
    expect(removeGameFolder).toHaveBeenCalledWith('E:\\Jogos antigos')
    fireEvent.click(screen.getByRole('button', { name: 'Juntar pasta' }))
    await waitFor(() => expect(addGameFolder).toHaveBeenCalledTimes(1))
  })
})

describe('Notificações', () => {
  it('liga/desliga, escolhe a posição e envia a notificação de teste', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="avisos" />)
    const box = await screen.findByRole('checkbox', { name: /pop-up quando desbloqueio/ })
    expect((box as HTMLInputElement).checked).toBe(true)
    expect(screen.getByRole('radio', { name: 'Em baixo, à direita' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Em cima, ao centro' }))
    await waitFor(() => expect(api.setNotifications).toHaveBeenCalledWith({ enabled: true, position: 'superior-centro', sound: 'bolha', volume: 70 }))
    expect(screen.getByText('Em cima, ao centro', { selector: 'strong' })).toBeTruthy()
    fireEvent.click(box)
    await waitFor(() => expect(api.setNotifications).toHaveBeenLastCalledWith({ enabled: false, position: 'superior-centro', sound: 'bolha', volume: 70 }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar notificação de teste' }))
    expect(api.testNotification).toHaveBeenCalled()
    expect(screen.getByText('Enviada. Olha para o canto escolhido.')).toBeTruthy()
  })

  it('som: escolher, ouvir com o volume do controlo e usar um ficheiro meu', async () => {
    const played: { src: string; volume: number }[] = []
    class FakeAudio {
      volume = 1
      constructor(public src: string) {}
      play(): Promise<void> {
        played.push({ src: this.src, volume: this.volume })
        return Promise.resolve()
      }
    }
    vi.stubGlobal('Audio', FakeAudio)
    const api = installFakeApi()
    render(<Settings initialTab="avisos" />)
    const sound = await screen.findByRole('combobox', { name: 'Som do pop-up' })
    expect(sound.textContent).toBe('Bolha')
    fireEvent.click(sound)
    fireEvent.click(screen.getByRole('option', { name: 'Arcada' }))
    await waitFor(() => expect(api.setNotifications).toHaveBeenLastCalledWith({ enabled: true, position: 'inferior-direito', sound: 'arcada', volume: 70 }))
    fireEvent.change(screen.getByRole('slider', { name: 'Volume do som' }), { target: { value: '40' } })
    expect(screen.getByText('40%')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ouvir' }))
    await waitFor(() => expect(played).toEqual([{ src: 'data:audio/wav;base64,UklGRg==', volume: 0.4 }]))
    expect(api.getNotificationSound).toHaveBeenCalledWith('arcada')
    await waitFor(() => expect(api.setNotifications).toHaveBeenLastCalledWith({ enabled: true, position: 'inferior-direito', sound: 'arcada', volume: 40 }))

    // "Ficheiro meu" sem ficheiro abre a escolha; um ficheiro válido é enviado com o nome
    const input = screen.getByLabelText('Ficheiro de som') as HTMLInputElement
    const click = vi.spyOn(input, 'click')
    fireEvent.click(sound)
    fireEvent.click(screen.getByRole('option', { name: 'Ficheiro meu' }))
    expect(click).toHaveBeenCalled()
    const file = new File([new Uint8Array([0x49, 0x44, 0x33, 4, 0, 0])], 'aviso.mp3', { type: 'audio/mpeg' })
    fireEvent.change(input, { target: { files: [file] } })
    await waitFor(() => expect(api.setNotificationSoundFile).toHaveBeenCalledWith({ name: 'aviso.mp3', base64: 'SUQzBAAA' }))
    vi.unstubAllGlobals()
  })

  it('som: ficheiro recusado mostra o motivo; com ficheiro escolhido aparece o nome e Remover', async () => {
    const api = installFakeApi({
      getSettings: async () => ({ ...settings, notifications: { ...settings.notifications, sound: 'proprio', customSound: 'aviso.mp3' } }),
      setNotificationSoundFile: vi.fn(async () => ({ ok: false as const, error: 'formato' as const }))
    })
    render(<Settings initialTab="avisos" />)
    expect((await screen.findByTestId('custom-sound')).textContent).toBe('aviso.mp3')
    fireEvent.change(screen.getByLabelText('Ficheiro de som'), { target: { files: [new File(['MZ'], 'virus.exe')] } })
    expect((await screen.findByRole('alert')).textContent).toBe('Esse ficheiro não é MP3, WAV nem OGG.')
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }))
    await waitFor(() => expect(api.setNotificationSoundFile).toHaveBeenLastCalledWith(null))
  })

  // fica no fim: mudar de separador fica lembrado para as aberturas seguintes
  it('separadores: Geral por defeito, setas mudam, aviso em Lojas e contas quando a Steam tem problema, e lembra o último', async () => {
    installFakeApi({ getSettings: async () => ({ ...settings, steamStatus: 'chave' }) })
    const { unmount } = render(<Settings />)
    const list = await screen.findByRole('tablist', { name: 'Partes das definições' })
    const tabs = within(list).getAllByRole('tab')
    expect(tabs.map((x) => x.textContent)).toEqual(['Geral', 'Aparência', 'Lojas e contas', 'Emulação', 'No jogo', 'Notificações', 'Música e Discord', 'Aparelhos'])
    expect(screen.getByRole('tab', { name: 'Geral' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('heading', { name: 'Arranque e segundo plano' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Aparência' })).toBeNull()
    expect(screen.getByTestId('settings-tab-warn-lojas')).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Lojas e contas' }).getAttribute('aria-description')).toBe('Precisa de atenção')
    fireEvent.keyDown(list, { key: 'ArrowRight' })
    expect(screen.getByRole('tab', { name: 'Aparência' }).getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Aparência' }))
    expect(screen.getByRole('group', { name: 'Partes da Aparência' })).toBeTruthy()
    fireEvent.keyDown(list, { key: 'End' })
    expect(screen.getByRole('tab', { name: 'Aparelhos' }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getByRole('tab', { name: 'Lojas e contas' }))
    expect(screen.getByRole('heading', { name: 'Contas das lojas' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Chave da Steam' })).toBeTruthy()
    unmount()
    render(<Settings />)
    expect((await screen.findByRole('tab', { name: 'Lojas e contas' })).getAttribute('aria-selected')).toBe('true')
  })

  it('Geral: iniciar com o Windows', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="geral" />)
    const box = (await screen.findByRole('checkbox', { name: 'Iniciar o Ourox com o Windows' })) as HTMLInputElement
    expect(box.checked).toBe(false)
    fireEvent.click(box)
    await waitFor(() => expect(api.setOpenAtLogin).toHaveBeenCalledWith(true))
  })

  it('Geral: fechar a janela deixa o Ourox em segundo plano', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="geral" />)
    const box = (await screen.findByRole('checkbox', { name: 'Fechar a janela deixa o Ourox em segundo plano' })) as HTMLInputElement
    expect(box.checked).toBe(true)
    fireEvent.click(box)
    await waitFor(() => expect(api.setCloseToTray).toHaveBeenCalledWith(false))
  })

  it('Geral: mostra o registo da app para o mandar', async () => {
    const api = installFakeApi()
    render(<Settings initialTab="geral" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Mostrar o registo da app' }))
    await waitFor(() => expect(api.showLogFile).toHaveBeenCalled())
  })
})


describe('Aparência: personalização', () => {
  it('aplica um tema, liga uma peça do Início e tranca os ícones por nível', async () => {
    const api = installFakeApi()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Temas' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Tema Cartucho' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith(expect.objectContaining({ colors: 'app', custom: expect.objectContaining({ palette: 'cartucho', menu: 'baixo', font: 'pixel' }) }))
    expect(screen.getByTestId('app-root').getAttribute('data-palette')).toBe('cartucho')
    expect(screen.getByTestId('dock')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Início e Biblioteca' }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Neste dia' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith(expect.objectContaining({ custom: expect.objectContaining({ home: ['desafios', 'continuar', 'novidades', 'recentes', 'dia'] }) }))
    fireEvent.click(screen.getByRole('button', { name: 'À tua medida' }))
    // o perfil de exemplo está no nível 12
    expect((screen.getByRole('radio', { name: /Bronze/ }) as HTMLButtonElement).disabled).toBe(false)
    expect((screen.getByRole('radio', { name: /Safira/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('cola o código de um amigo e recusa um estragado', async () => {
    const api = installFakeApi()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Temas' }))
    const input = screen.getByLabelText('Código de um amigo')
    fireEvent.change(input, { target: { value: 'OUROX-NADA' } })
    fireEvent.click(screen.getByRole('button', { name: 'Usar código' }))
    expect(screen.getByText(/não é de um tema do Ourox/)).toBeTruthy()
    expect(api.setAppearance).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: 'OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA' } })
    fireEvent.click(screen.getByRole('button', { name: 'Usar código' }))
    expect(screen.getByTestId('app-root').getAttribute('data-palette')).toBe('neon')
  })

  it('cada peça escolhe-se pela imagem, e a mistura guarda-se com um nome', async () => {
    const api = installFakeApi({ getMyThemes: vi.fn(async () => [{ name: 'Antigo', code: 'OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA' }]) })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'À tua medida' }))
    fireEvent.click(await screen.findByRole('radio', { name: 'Bordas: Correntes e morcegos' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Menu: Lápides' }))
    expect(api.setAppearance).toHaveBeenLastCalledWith(expect.objectContaining({ custom: expect.objectContaining({ palette: 'sempre', border: 'morcegos', menu: 'lapides' }) }))
    expect(within(screen.getByTestId('mini-app')).getByTestId('skin-menu').getAttribute('data-kind')).toBe('lapides')
    fireEvent.change(screen.getByLabelText('Nome do tema'), { target: { value: '  Noite   minha ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como tema meu' }))
    await screen.findByText(/Noite minha guardado/)
    expect(api.setMyThemes).toHaveBeenCalledWith([{ name: 'Noite minha', code: 'OUROX-SEM-SEM-NEN-ATU-SUA-LAP-VID-JOG-BLO-GRA-MOR' }, expect.objectContaining({ name: 'Antigo' })])
  })

  it('um tema guardado usa-se, apaga-se e o apagar tem volta', async () => {
    const mine = [{ name: 'Antigo', code: 'OUROX-NEO-ROS-GRE-TEC-RET-ICO-SOL-APP-BLO-GRA' }]
    const api = installFakeApi({ getMyThemes: vi.fn(async () => mine) })
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Temas' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Usar o tema Antigo' }))
    expect(screen.getByTestId('app-root').getAttribute('data-palette')).toBe('neon')
    fireEvent.click(screen.getByRole('button', { name: 'Apagar o tema Antigo' }))
    expect(api.setMyThemes).toHaveBeenLastCalledWith([])
    fireEvent.click(await screen.findByRole('button', { name: 'Anular' }))
    expect(api.setMyThemes).toHaveBeenLastCalledWith(mine)
  })

  it('os filtros mostram só os temas desse tipo', async () => {
    installFakeApi()
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: 'Definições' }))
    fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Temas' }))
    const all = within(await screen.findByRole('radiogroup', { name: 'Tema completo' }))
    expect(all.getAllByRole('radio')).toHaveLength(21)
    fireEvent.click(within(screen.getByRole('group', { name: 'Tipo de tema' })).getByRole('button', { name: 'Sombrios' }))
    expect(all.getAllByRole('radio').map((x) => x.getAttribute('aria-label'))).toEqual(['Eclipse', 'Cripta', 'Vitral', 'Horizonte', 'Espectro', 'Tarot'].map((n) => `Tema ${n}`))
  })
})
