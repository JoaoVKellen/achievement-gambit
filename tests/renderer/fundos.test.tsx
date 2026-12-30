// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { OuroxApi, Appearance } from '../../src/shared/api'
import { DEFAULT_APPEARANCE } from '../../src/renderer/src/theme'
import { applyTheme, styleOf } from '../../src/shared/appStyle'
import { installFakeApi, settings } from './fakeApi'

const PHOTO = 'data:image/jpeg;base64,QUJD'
let App: typeof import('../../src/renderer/src/App').App
// a fotografia fica em memória no módulo: cada teste começa com um novo
beforeEach(async () => {
  vi.resetModules()
  vi.doMock('../../src/renderer/src/photo', async (real) => ({ ...(await real<object>()), readPhoto: vi.fn(async (f: File) => { if (f.name.endsWith('.txt')) throw new Error(); return { url: PHOTO } }) }))
  ;({ App } = await import('../../src/renderer/src/App'))
})
const saved = (api: OuroxApi): Appearance => vi.mocked(api.setAppearance).mock.lastCall![0]
const open = async (a: Appearance, over: Partial<OuroxApi> = {}): Promise<OuroxApi> => {
  const api = installFakeApi({ getSettings: async () => ({ ...settings, appearance: a }), ...over })
  render(<App />)
  await waitFor(() => expect(screen.getByTestId('app-root').getAttribute('data-palette')).toBe(styleOf(a).palette))
  fireEvent.click((await screen.findAllByRole('button', { name: 'Definições' }))[0])
  fireEvent.click(await screen.findByRole('tab', { name: 'Aparência' }))
  fireEvent.click(await screen.findByRole('button', { name: 'À tua medida' }))
  return api
}
const upload = (name: string): void => { fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['x'], name)] } }) }

describe('opções do tema', () => {
  it('cada tema mostra as suas, muda logo a janela e "Repor" volta às de origem', async () => {
    const api = await open(applyTheme(DEFAULT_APPEARANCE, 'neon'))
    fireEvent.click(within(await screen.findByRole('group', { name: 'Cenário' })).getByRole('button', { name: 'Chuva' }))
    expect(styleOf(saved(api)).opts).toEqual(['noite', 'chuva', 'normal'])
    expect(screen.getByTestId('app-root').getAttribute('data-o2')).toBe('chuva')
    fireEvent.click(screen.getByRole('button', { name: 'Repor o tema Néon' }))
    expect(styleOf(saved(api)).opts).toEqual(['noite', 'sol', 'normal'])
    expect(screen.queryByRole('button', { name: 'Repor o tema Néon' })).toBeNull()
  })
  it('um tema sem opções não mostra o grupo', async () => {
    await open(applyTheme(DEFAULT_APPEARANCE, 'cartucho'))
    expect(await screen.findByText('Bordas')).toBeTruthy()
    expect(screen.queryByText('Opções do tema')).toBeNull()
  })
})

describe('fundos', () => {
  it('um fundo HD serve em qualquer tema e pode dar a cor à app; ao tirá-lo, a cor volta à do tema', async () => {
    const api = await open(applyTheme(DEFAULT_APPEARANCE, 'terminal'))
    fireEvent.click(await screen.findByRole('radio', { name: /Aurora/ }))
    expect(styleOf(saved(api))).toMatchObject({ palette: 'terminal', backdrop: 'aurora' })
    expect(screen.getAllByTestId('wallpaper').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Usar as cores do fundo na app' }))
    expect(saved(api).colors).toBe('fundo')
    fireEvent.click(screen.getByRole('radio', { name: /Dunas/ }))
    expect(saved(api)).toMatchObject({ colors: 'app', custom: { backdrop: 'dunas' } })
  })
  it('a fotografia guarda-se no PC e fica no fundo; tirar apaga-a e volta o fundo do tema', async () => {
    const api = await open(applyTheme(DEFAULT_APPEARANCE, 'torres'))
    await screen.findByText('A tua fotografia')
    upload('praia.jpg')
    await waitFor(() => expect(styleOf(saved(api)).backdrop).toBe('foto'))
    expect(api.setOwnPhoto).toHaveBeenCalledWith({ base64: 'QUJD' })
    expect(screen.getAllByTestId('wallpaper')[0].querySelector('img')!.src).toBe(PHOTO)
    fireEvent.click(screen.getByRole('button', { name: 'Tirar' }))
    expect(styleOf(saved(api)).backdrop).toBe('torres')
    await waitFor(() => expect(api.setOwnPhoto).toHaveBeenLastCalledWith(null))
    expect(await screen.findByRole('button', { name: 'Escolher fotografia' })).toBeTruthy()
  })
  it('um ficheiro que não é imagem, ou que não dá para guardar, avisa e não muda nada', async () => {
    const api = await open(DEFAULT_APPEARANCE, { setOwnPhoto: vi.fn(async () => { throw new Error('Ficheiro maior do que 8 MB') }) })
    await screen.findByText('A tua fotografia')
    upload('notas.txt')
    expect(await screen.findByText(/Não deu para/)).toBeTruthy()
    upload('praia.jpg')
    await waitFor(() => expect(api.setOwnPhoto).toHaveBeenCalled())
    expect(api.setAppearance).not.toHaveBeenCalled()
  })
  it('ao abrir a app com a fotografia escolhida, vai buscá-la uma vez; sem ela escolhida, não', async () => {
    const getOwnPhoto = vi.fn(async () => PHOTO)
    installFakeApi({ getOwnPhoto, getSettings: async () => ({ ...settings, appearance: { ...DEFAULT_APPEARANCE, custom: { ...styleOf(DEFAULT_APPEARANCE), backdrop: 'foto' } } }) })
    const { unmount } = render(<App />)
    await waitFor(() => expect(screen.getByTestId('wallpaper').querySelector('img')!.src).toBe(PHOTO))
    expect(getOwnPhoto).toHaveBeenCalledTimes(1)
    unmount()
    const api = installFakeApi()
    render(<App />)
    await screen.findAllByRole('button', { name: 'Biblioteca' })
    expect(api.getOwnPhoto).not.toHaveBeenCalled()
  })
})
