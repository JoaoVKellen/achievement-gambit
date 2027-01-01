// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { cleanup, act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Material } from '../../src/renderer/src/components/ProfileHead'
import { ThemeContext, themes } from '../../src/renderer/src/theme'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { BlockGrid } from '../../src/renderer/src/blocos/BlockGrid'
import type { BlockEditing } from '../../src/renderer/src/blocos/editing'
import { BLOCKS, BLOCK_KINDS, cleanBlocks, factKey, type BlockFacts, type ProfileBlock } from '../../src/shared/profileBlocks'
import type { ProfileCustom } from '../../src/shared/profileCustom'
import { editorPanel, openMenu } from './editor'
import { installFakeApi, profile } from './fakeApi'

const blocks = (l: object[]): ProfileBlock[] => cleanBlocks(l) as ProfileBlock[]
const title = (): string | null => within(editorPanel()).getByRole('heading', { level: 2 }).textContent
/** cada toque a sério é uma volta do programa */
const tick = (): Promise<void> => act(async () => { await Promise.resolve() })
const kinds = (c: HTMLElement): (string | null)[] => Array.from(c.querySelectorAll('.pf-wrap [data-section]')).map((e) => e.getAttribute('data-section'))

describe('perfil por blocos', () => {
  it('a primeira vez começa com as secções de agora; voltar atrás não perde nada', async () => {
    const api = installFakeApi()
    const { container } = render(<Profile />)
    await openMenu('Disposição')
    const before = kinds(container)
    fireEvent.click(screen.getByRole('radio', { name: 'Por blocos' }))
    await tick()
    expect(kinds(container)).toContain('jogo')
    // tirar um bloco, anular e refazer
    const n = kinds(container).length
    const first = screen.getByRole('button', { name: 'Jogos na biblioteca, Número, 3 por 1' })
    fireEvent.keyDown(first, { key: 'Delete' })
    await tick()
    expect(kinds(container)).toHaveLength(n - 1)
    fireEvent.keyDown(window, { key: 'z', ctrlKey: true })
    expect(kinds(container)).toHaveLength(n)
    fireEvent.click(screen.getByRole('button', { name: 'Refazer' }))
    expect(kinds(container)).toHaveLength(n - 1)
    fireEvent.click(screen.getByRole('radio', { name: 'Como agora' }))
    expect(kinds(container)).toEqual(before)
    await waitFor(() => expect(api.setProfileCustom).toHaveBeenCalled())
    const saved = vi.mocked(api.setProfileCustom).mock.calls.at(-1)?.[0] as ProfileCustom
    expect(saved.layout).toBe('agora')
    expect(saved.blocks).toHaveLength(n - 1)
  })

  it('juntar um bloco, mudar a forma, o tamanho e o estilo no painel', async () => {
    installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, layout: 'blocos', blocks: [] } }) })
    render(<Profile />)
    const editor = await openMenu('Disposição')
    fireEvent.click(screen.getByRole('button', { name: 'Juntar um bloco' }))
    expect(title()).toBe('Juntar um bloco')
    fireEvent.click(screen.getByRole('radio', { name: 'Horas jogadas' }))
    expect(title()).toBe('Horas jogadas')
    fireEvent.click(within(editor).getByRole('button', { name: 'Tamanho' }))
    fireEvent.click(within(editor).getByRole('radio', { name: 'Faixa' }))
    expect(screen.getByRole('button', { name: 'Horas jogadas, Número, 6 por 1' })).toBeTruthy()
    fireEvent.click(within(editor).getByRole('button', { name: 'Conteúdo' }))
    // o gráfico não cabe numa linha: o bloco cresce
    fireEvent.click(within(editor).getByRole('radio', { name: 'Gráfico' }))
    const b = screen.getByRole('button', { name: 'Horas jogadas, Gráfico, 6 por 2' })
    fireEvent.keyDown(b, { key: 'ArrowLeft', shiftKey: true })
    expect(screen.getByRole('button', { name: 'Horas jogadas, Gráfico, 5 por 2' })).toBeTruthy()
    fireEvent.click(within(editor).getByRole('button', { name: 'Estilo' }))
    fireEvent.click(within(editor).getByRole('radio', { name: 'Papel' }))
    fireEvent.click(within(editor).getByRole('radio', { name: 'Linha' }))
    expect(document.querySelector('.bk .bk-fr.linha')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(within(editor).getByRole('radio', { name: 'Por blocos' })).toBeTruthy()
    expect(title()).toBe('Disposição')
  })

  it('carregar num bloco do perfil abre o painel dele, e "Voltar" sai um passo de cada vez', async () => {
    installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, layout: 'blocos', blocks: blocks([{ kind: 'horas' }]) } }) })
    render(<Profile />)
    const editor = within(await openMenu('Foto'))
    const block = (): HTMLElement => screen.getByRole('button', { name: /^Horas jogadas, Número/ })
    fireEvent.keyDown(block(), { key: 'Enter' })
    expect(title()).toBe('Horas jogadas')
    // um só "Voltar", e um só sítio para anular
    expect(editor.getAllByRole('button', { name: /^Voltar/ })).toHaveLength(1)
    expect(editor.queryByRole('button', { name: 'Desfazer' })).toBeNull()
    fireEvent.click(editor.getByRole('button', { name: 'Voltar a Disposição' }))
    expect(title()).toBe('Disposição')
    fireEvent.keyDown(block(), { key: 'Enter' })
    const go = editor.getByRole('button', { name: 'Voltar a Disposição' })
    go.focus()
    fireEvent.keyDown(go, { key: 'Escape' })
    expect(title()).toBe('Disposição')
    fireEvent.keyDown(go, { key: 'Escape' })
    expect(title()).toBe('Editar perfil')
    // sair do menu larga o bloco: carregar outra vez nele volta a abri-lo
    fireEvent.keyDown(block(), { key: 'Enter' })
    expect(title()).toBe('Horas jogadas')
  })

  it('o Anular do painel apanha tudo pela ordem em que se fez, blocos e resto', async () => {
    const api = installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, layout: 'blocos', shape: 'circulo', blocks: blocks([{ kind: 'horas' }]) } }) })
    const { container } = render(<Profile />)
    const editor = within(await openMenu('Foto', 'Forma da foto'))
    fireEvent.click(editor.getByRole('radio', { name: 'Hexágono' }))
    await tick()
    fireEvent.keyDown(screen.getByRole('button', { name: /^Horas jogadas, Número/ }), { key: 'Delete' })
    await tick()
    expect(kinds(container)).toHaveLength(0)
    fireEvent.click(editor.getByRole('button', { name: 'Anular' }))
    expect(kinds(container)).toHaveLength(1)
    fireEvent.click(editor.getByRole('button', { name: 'Anular' }))
    await waitFor(() => expect(vi.mocked(api.setProfileCustom).mock.calls.at(-1)?.[0]).toMatchObject({ shape: 'circulo', layout: 'blocos' }))
    fireEvent.click(editor.getByRole('button', { name: 'Refazer' }))
    fireEvent.click(editor.getByRole('button', { name: 'Refazer' }))
    expect(kinds(container)).toHaveLength(0)
    expect(editor.queryByRole('button', { name: 'Refazer' })).toBeNull()
  })

  it('escolher uma cor no seletor de um bloco anula-se de uma vez', async () => {
    installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, layout: 'blocos', blocks: blocks([{ kind: 'horas' }]) } }) })
    render(<Profile />)
    const editor = within(await openMenu('Disposição'))
    fireEvent.keyDown(screen.getByRole('button', { name: /^Horas jogadas, Número/ }), { key: 'Enter' })
    fireEvent.click(editor.getByRole('button', { name: 'Estilo' }))
    for (const value of ['#112233', '#223344', '#334455']) { fireEvent.input(editor.getByLabelText('Outra cor para o bloco'), { target: { value } }); await tick() }
    fireEvent.click(editor.getByRole('button', { name: 'Anular' }))
    expect((editor.getByRole('button', { name: 'Anular' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('Ctrl+Z num campo de texto é do campo, não do perfil', async () => {
    installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, shape: 'circulo' } }) })
    render(<Profile />)
    const editor = within(await openMenu('Foto', 'Forma da foto'))
    fireEvent.click(editor.getByRole('radio', { name: 'Hexágono' }))
    await openMenu('Nome e título')
    const undo = editor.getByRole('button', { name: 'Anular' }) as HTMLButtonElement
    fireEvent.keyDown(editor.getByRole('textbox', { name: 'Nome a mostrar' }), { key: 'z', ctrlKey: true })
    expect(undo.disabled).toBe(false)
    fireEvent.keyDown(undo, { key: 'z', ctrlKey: true })
    expect(undo.disabled).toBe(true)
  })

  it('ao lado do editor, numa janela estreita, a grelha não se empilha e os blocos arrastam-se', () => {
    installFakeApi()
    const wide = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360)
    const l = blocks([{ id: 1, kind: 'horas', w: 2, h: 1 }, { id: 2, kind: 'dias', x: 2, w: 2, h: 1 }])
    const change = vi.fn()
    const edit = { blocks: l, selected: null, reveal: 0, change, select: vi.fn() } as unknown as BlockEditing
    const { container } = render(<BlockGrid blocks={l} facts={{}} edit={edit} />)
    const grid = container.querySelector('.bk-grid') as HTMLElement
    expect(grid.dataset.narrow).toBeUndefined()
    expect(grid.style.transform).toBe('scale(0.5)')
    // metade do tamanho: 250 px no ecrã são 500 na grelha, quatro colunas
    const b = container.querySelector('[data-block="1"]') as HTMLElement
    fireEvent.pointerDown(b, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: 10, clientY: 10 })
    fireEvent.pointerMove(grid, { pointerId: 1, pointerType: 'mouse', clientX: 255, clientY: 12 })
    fireEvent.pointerUp(grid, { pointerId: 1, pointerType: 'mouse', clientX: 255, clientY: 12 })
    expect(change.mock.calls[0][0].find((x: ProfileBlock) => x.id === 1)).toMatchObject({ x: 4, y: 0 })
    cleanup()
    // fora da montagem continua a empilhar-se
    expect(render(<BlockGrid blocks={l} facts={{}} />).container.querySelector('[data-narrow]')).toBeTruthy()
    wide.mockRestore()
  })

  it('num tema de painéis claros, os blocos usam a cor do perfil e os sem fundo as da página', () => {
    installFakeApi()
    const l = blocks([{ kind: 'horas' }, { kind: 'dias', x: 3, material: 'nu' }])
    const { container } = render(<ThemeContext.Provider value={themes.escuro}><Material kind="marmore"><BlockGrid blocks={l} facts={{}} /></Material></ThemeContext.Provider>)
    const [panel, bare] = Array.from(container.querySelectorAll<HTMLElement>('.bk')).map((e) => e.style)
    expect(panel.getPropertyValue('--a')).toBe(themes.escuro.accentBtn)
    expect(panel.getPropertyValue('--tx')).not.toBe(themes.escuro.text)
    expect(bare.getPropertyValue('--tx')).toBe(themes.escuro.text)
  })

  it('todas as formas se desenham sem dados e dizem que não há nada, sem zeros', () => {
    installFakeApi()
    for (const kind of BLOCK_KINDS) for (const f of BLOCKS[kind].forms) {
      const l = blocks([{ kind, form: f.key }])
      const { container, unmount } = render(<BlockGrid blocks={l} facts={{ [factKey(l[0])]: {} }} />)
      if (!['jogos', 'media', 'cartao', 'casa'].includes(kind)) expect(container.querySelector('.none')?.textContent, `${kind} ${f.key}`).toBeTruthy()
      unmount()
    }
  })

  it('a frase e o número leem a fonte e o período', () => {
    installFakeApi()
    const l = blocks([{ kind: 'horas', form: 'frase', source: 'l:steam', period: 'mes' }, { kind: 'conquistas', source: 'j:4' }, { kind: 'horas', period: 'semana' }])
    const facts: Record<string, BlockFacts> = { [factKey(l[0])]: { value: 72 }, [factKey(l[1])]: { value: 1, where: 'Hades' }, [factKey(l[2])]: { value: 0 } }
    const { container } = render(<BlockGrid blocks={l} facts={facts} />)
    const text = Array.from(container.querySelectorAll('.bk-body')).map((e) => e.textContent)
    expect(text).toEqual(['Joguei 72 horas na Steam nos últimos 30 dias. São 3 dias inteiros.', '1conquista em Hades, desde sempre', 'Sem horas nos últimos 7 dias.'])
  })
})
