// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { GROUPS, MENUS } from '../../src/renderer/src/components/editor/menus'
import { stageZoom } from '../../src/renderer/src/components/editor/Stage'
import { Profile } from '../../src/renderer/src/screens/Profile'
import type { ProfileView } from '../../src/shared/api'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { editorPanel, openGroup, openMenu } from './editor'
import { panelHeight } from '../../src/renderer/src/components/editor/EditorPanel'
import { installFakeApi, profile } from './fakeApi'

const groups = (): string[] => [...editorPanel().querySelectorAll<HTMLElement>('[data-group]')].map((x) => x.dataset.group as string)
const opened = (): string[] => within(editorPanel()).queryAllByRole('button', { expanded: true }).map((x) => x.getAttribute('aria-label') as string)
const back = (): void => { fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Voltar a todos os menus' })) }
/** cada toque a sério é uma volta do programa */
const tick = (): Promise<void> => act(async () => { await Promise.resolve() })

function show(custom: Partial<ProfileCustom> = {}, more: Partial<ProfileView> = {}): { saved: () => ProfileCustom; api: ReturnType<typeof installFakeApi> } {
  const save = vi.fn(async (_: ProfileCustom) => undefined)
  const api = installFakeApi({ getProfile: async () => ({ ...profile, ...more, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom } }), setProfileCustom: save })
  render(<Profile />)
  return { api, saved: () => save.mock.calls.at(-1)?.[0] as ProfileCustom }
}

describe('menus do editor do perfil', () => {
  it('abre na lista, com o que está escolhido em cada menu', async () => {
    show({ frame: 'metal' })
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const panel = within(editorPanel())
    expect(panel.getByRole('heading', { name: 'Editar perfil' })).toBeTruthy()
    for (const m of MENUS) expect(panel.getByRole('button', { name: m.name }), m.name).toBeTruthy()
    expect(panel.getByRole('button', { name: 'Foto' }).textContent).toContain('Círculo, Metal do nível')
    expect(panel.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Tu', 'A tua página', 'O que os amigos veem'])
  })
  it('cada menu mostra os grupos dele, por ordem, e mais nenhum', async () => {
    show()
    for (const m of MENUS) {
      await openMenu(m.name)
      expect(within(editorPanel()).getByRole('heading', { level: 2 }).textContent).toBe(m.name)
      expect(groups(), m.name).toEqual(m.groups)
      await tick()
    }
  })
  it('um grupo aberto de cada vez; fechado diz o que está escolhido', async () => {
    show()
    await openMenu('Foto')
    expect(opened()).toEqual(['Imagem'])
    openGroup('Forma da foto')
    expect(opened()).toEqual(['Forma da foto'])
    expect(screen.queryByRole('radio', { name: 'Hexágono' })).toBeTruthy()
    fireEvent.click(screen.getByRole('radio', { name: 'Hexágono' }))
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Forma da foto' }))
    expect(opened()).toEqual([])
    expect(within(editorPanel()).getByRole('button', { name: 'Forma da foto' }).textContent).toContain('Hexágono')
    expect(screen.queryByRole('radio', { name: 'Hexágono' })).toBeNull()
  })
  it('com o teclado, o foco vai e volta com o menu, e o Esc volta à lista', async () => {
    show()
    await openMenu('Foto')
    const go = within(editorPanel()).getByRole('button', { name: 'Voltar a todos os menus' })
    expect(document.activeElement).toBe(go)
    // false: alguém tratou a tecla, e a app já não volta ao ecrã anterior
    expect(fireEvent.keyDown(go, { key: 'Escape' })).toBe(false)
    expect(document.activeElement).toBe(within(editorPanel()).getByRole('button', { name: 'Foto' }))
    expect(fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' })).toBe(true)
  })
  it('a pesquisa leva ao grupo', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const search = within(editorPanel()).getByRole('searchbox', { name: 'Procurar no editor' })
    fireEvent.change(search, { target: { value: 'moldura do cart' } })
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Moldura do cartão' }))
    expect(within(editorPanel()).getByRole('heading', { level: 2 }).textContent).toBe('Cartão')
    expect(opened()).toEqual(['Moldura'])
    back()
    fireEvent.change(within(editorPanel()).getByRole('searchbox', { name: 'Procurar no editor' }), { target: { value: 'zzzz' } })
    expect(within(editorPanel()).getByText('Nada com “zzzz”.')).toBeTruthy()
  })
})

describe('repor e anular', () => {
  it('Repor limpa só o menu onde se está', async () => {
    const { saved } = show({ shape: 'hexagono', frame: 'metal', material: 'vidro' })
    await openMenu('Foto')
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Repor' }))
    await waitFor(() => expect(saved()).toMatchObject({ shape: 'circulo', frame: DEFAULT_PROFILE_CUSTOM.frame, material: 'vidro' }))
  })
  it('sem nada para repor, o botão não está', async () => {
    show()
    await openMenu('Foto')
    expect(within(editorPanel()).queryByRole('button', { name: 'Repor' })).toBeNull()
  })
  it('Repor tudo, no fim da lista, também se anula', async () => {
    const { saved } = show({ shape: 'hexagono', material: 'vidro', shelf: [7] })
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const undo = within(editorPanel()).getByRole('button', { name: 'Anular' }) as HTMLButtonElement
    expect(undo.disabled).toBe(true)
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Repor tudo' }))
    await waitFor(() => expect(saved()).toMatchObject({ ...DEFAULT_PROFILE_CUSTOM, shelf: [7] }))
    fireEvent.click(undo)
    await waitFor(() => expect(saved()).toMatchObject({ shape: 'hexagono', material: 'vidro' }))
    expect(undo.disabled).toBe(true)
  })
  it('anula também o título, o emblema e uma secção escondida', async () => {
    const { api, saved } = show({}, { title: 'Novato', availableTitles: ['Novato', 'Aprendiz'] })
    const title = vi.spyOn(api, 'setTitle')
    const look = vi.spyOn(api, 'setProfileLook')
    await openMenu('Nome e título', 'Título')
    fireEvent.click(screen.getByRole('button', { name: 'Sem título' }))
    await tick()
    await openMenu('Disposição')
    const first = screen.getAllByRole('button', { name: /^Mostrar / })[0]
    fireEvent.click(first)
    await waitFor(() => expect(saved().hidden.length).toBe(DEFAULT_PROFILE_CUSTOM.hidden.length + 1))
    const undo = within(editorPanel()).getByRole('button', { name: 'Anular' })
    fireEvent.click(undo)
    await waitFor(() => expect(saved().hidden).toEqual(DEFAULT_PROFILE_CUSTOM.hidden))
    expect(title).toHaveBeenCalledTimes(1)
    expect(look).not.toHaveBeenCalled()
  })
  it('fechar o editor esquece o que se podia anular', async () => {
    show()
    await openMenu('Foto', 'Forma da foto')
    fireEvent.click(screen.getByRole('radio', { name: 'Hexágono' }))
    await tick()
    const undo = (): HTMLButtonElement => within(editorPanel()).getByRole('button', { name: 'Anular' }) as HTMLButtonElement
    expect(undo().disabled).toBe(false)
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Concluir' }))
    fireEvent.click(screen.getByRole('button', { name: 'Editar perfil' }))
    expect(undo().disabled).toBe(true)
  })
})

describe('carregar numa parte do perfil', () => {
  const box = (el: Element, left: number, top: number, width: number, height: number): void => {
    el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => null })
  }
  const head = (): HTMLElement => screen.getByRole('region', { name: 'Cabeçalho do perfil' })
  const at = (x: number, y: number, to = x): void => {
    const el = head().querySelector('.pf-ban') as Element
    fireEvent.pointerDown(el, { clientX: x, clientY: y })
    fireEvent.click(el, { clientX: to, clientY: y })
  }
  const place = (): void => {
    box(head().querySelector('.pf-ban') as Element, 0, 0, 1000, 300)
    box(screen.getByTestId('avatar-frame'), 20, 180, 102, 102)
    box(head().querySelector('.pf-name') as Element, 140, 200, 200, 40)
  }
  const menu = (): string | null => within(editorPanel()).getByRole('heading', { level: 2 }).textContent
  it('abre o menu dela, mesmo com o banner por cima', async () => {
    show()
    await openMenu('Temas')
    place()
    at(60, 220)
    expect(menu()).toBe('Foto')
    at(200, 210)
    expect(menu()).toBe('Nome e título')
    at(700, 50)
    expect(menu()).toBe('Banner e cabeçalho')
  })
  it('arrastar o banner não abre nada, e fora do editor também não', async () => {
    show()
    await openMenu('Temas')
    place()
    at(700, 50, 760)
    expect(menu()).toBe('Temas')
    fireEvent.click(within(editorPanel()).getByRole('button', { name: 'Concluir' }))
    at(60, 220)
    expect(screen.queryByRole('complementary', { name: 'Editor do perfil' })).toBeNull()
  })
})

describe('o cartão em grande', () => {
  it('só está à vista no menu Cartão, fora da lista de opções', async () => {
    show()
    await openMenu('Cartão')
    const stage = screen.getByRole('region', { name: 'O teu cartão' })
    expect(stage.textContent).toContain('O que os amigos veem')
    expect(within(editorPanel()).getByRole('heading', { level: 2 }).closest('section')?.contains(stage)).toBe(false)
    back()
    expect(screen.queryByRole('region', { name: 'O teu cartão' })).toBeNull()
  })
  it('cabe no espaço que há, sem crescer demais', () => {
    expect(stageZoom({ width: 0, height: 0 }, { width: 320, height: 460 })).toBe(1)
    expect(stageZoom({ width: 2000, height: 2000 }, { width: 320, height: 460 })).toBe(1.3)
    expect(stageZoom({ width: 700, height: 506 }, { width: 320, height: 460 })).toBeCloseTo(1.1)
    expect(stageZoom({ width: 160, height: 900 }, { width: 320, height: 460 })).toBe(0.5)
  })
  it('todos os grupos têm nome próprio', () => {
    for (const m of MENUS) expect(new Set(m.groups.map((g) => GROUPS[g].name)).size, m.name).toBe(m.groups.length)
  })
})

describe('altura do painel', () => {
  const view = { top: 40, bottom: 760 }
  it('vai até ao fundo do que se vê, mesmo com o menu da app por cima', () => {
    expect(panelHeight(view, 40)).toBe(720)
    // o menu em cima empurra o painel para baixo; ao deslizar, o painel ganha esse espaço
    expect(panelHeight(view, 150)).toBe(610)
    expect(panelHeight(view, -900)).toBe(720)
  })
  it('numa janela muito baixa não desaparece', () => expect(panelHeight({ top: 40, bottom: 200 }, 150)).toBe(320))
})
