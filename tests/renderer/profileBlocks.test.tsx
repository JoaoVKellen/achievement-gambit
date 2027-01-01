// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { BlockGrid } from '../../src/renderer/src/blocos/BlockGrid'
import { BLOCKS, BLOCK_KINDS, cleanBlocks, factKey, type BlockFacts, type ProfileBlock } from '../../src/shared/profileBlocks'
import type { ProfileCustom } from '../../src/shared/profileCustom'
import { installFakeApi, profile } from './fakeApi'

const blocks = (l: object[]): ProfileBlock[] => cleanBlocks(l) as ProfileBlock[]
const kinds = (c: HTMLElement): (string | null)[] => Array.from(c.querySelectorAll('.pf-wrap [data-section]')).map((e) => e.getAttribute('data-section'))

describe('perfil por blocos', () => {
  it('a primeira vez começa com as secções de agora; voltar atrás não perde nada', async () => {
    const api = installFakeApi()
    const { container } = render(<Profile />)
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    const before = kinds(container)
    fireEvent.click(screen.getByRole('tab', { name: 'Disposição' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Por blocos' }))
    expect(kinds(container)).toContain('jogo')
    // tirar um bloco, desfazer e refazer
    const n = kinds(container).length
    const first = screen.getByRole('button', { name: 'Jogos na biblioteca, Número, 3 por 1' })
    fireEvent.keyDown(first, { key: 'Delete' })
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
    fireEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Disposição' }))
    fireEvent.click(screen.getByRole('button', { name: 'Juntar um bloco' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Horas jogadas' }))
    const editor = screen.getByRole('complementary', { name: 'Editor do perfil' })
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
  })

  it('todas as formas se desenham sem dados e dizem que não há nada, sem zeros', () => {
    installFakeApi()
    for (const kind of BLOCK_KINDS) for (const f of BLOCKS[kind].forms) {
      const l = blocks([{ kind, form: f.key }])
      const { container, unmount } = render(<BlockGrid blocks={l} facts={{ [factKey(l[0])]: {} }} />)
      if (!['jogos', 'media', 'cartao'].includes(kind)) expect(container.querySelector('.none')?.textContent, `${kind} ${f.key}`).toBeTruthy()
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
