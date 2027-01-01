// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { BlockGrid } from '../../src/renderer/src/blocos/BlockGrid'
import { withHouse } from '../../src/renderer/src/blocos/editing'
import { CALL_PET, House, PET_DOES } from '../../src/renderer/src/pet/House'
import { Profile } from '../../src/renderer/src/screens/Profile'
import { DEFAULT_ROOMS } from '../../src/shared/pet/house'
import { cleanBlocks, type ProfileBlock } from '../../src/shared/profileBlocks'
import { DEFAULT_PROFILE_CUSTOM, type ProfileCustom } from '../../src/shared/profileCustom'
import { editorPanel, openMenu } from './editor'
import { installFakeApi, profile } from './fakeApi'

const blocks = (l: object[]): ProfileBlock[] => cleanBlocks(l) as ProfileBlock[]
const house = (o: Partial<Parameters<typeof House>[0]> = {}): JSX.Element => <House w={478} h={277} most={1} rooms={DEFAULT_ROOMS} pet="kitsu" named still={false} {...o} />
const last = (f: unknown): ProfileCustom => vi.mocked(f as (c: ProfileCustom) => void).mock.calls.at(-1)?.[0] as ProfileCustom

describe('casa do pet', () => {
  it('carregar num móvel chama o pet, e a casa diz o que ele está a fazer', () => {
    const { container } = render(house())
    const root = container.querySelector('[data-casa]') as HTMLElement, called: string[] = []
    container.addEventListener(CALL_PET, (e) => called.push((e as CustomEvent<string>).detail))
    for (const n of ['dormir', 'comer', 'tomar banho', 'brincar']) fireEvent.click(screen.getByRole('button', { name: `Kitsu: ${n}` }))
    expect(called).toEqual(['dormir', 'comer', 'banho', 'brincar'])
    const does = (chore: string | null, home: boolean): void => act(() => { root.dispatchEvent(new CustomEvent(PET_DOES, { detail: { chore, home } })) })
    expect(container.textContent).toContain('Kitsu, a passear')
    does('dormir', true)
    expect(container.textContent).toContain('Kitsu, a dormir')
    expect(root.dataset.night).toBe('')
    does('brincar', true)
    expect([root.dataset.night, root.dataset.plays]).toEqual([undefined, ''])
    does(null, true)
    expect(container.textContent).toContain('Kitsu, em casa')
  })
  it('sem pet, ou a montar os blocos, não há botões', () => {
    const { container, rerender } = render(house({ pet: null }))
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(container.textContent).toContain('Casa do pet')
    rerender(house({ still: true }))
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    rerender(house({ named: false, most: 4, w: 970, h: 180 }))
    expect(container.querySelector('.ph-name')).toBeNull()
    expect(container.querySelectorAll('.ph-room')).toHaveLength(4)
  })
  it('desenha-se no bloco, com o pet de quem é o perfil', () => {
    installFakeApi()
    const { container } = render(<BlockGrid blocks={blocks([{ kind: 'casa', rooms: { dormir: 'gruta' } }])} facts={{}} pet="grifo" />)
    expect(container.textContent).toContain('Grifo')
    expect(container.querySelector('.ph-room img')?.getAttribute('src')).toContain('gruta')
  })
  it('pôr a casa passa o perfil a blocos e garante um pet na página', () => {
    const a = withHouse(DEFAULT_PROFILE_CUSTOM)
    expect(a.custom).toMatchObject({ layout: 'blocos', pet: 'kitsu', petAt: 'pagina' })
    expect(a.custom.blocks?.filter((b) => b.kind === 'casa')).toHaveLength(1)
    expect(a.custom.blocks?.length).toBeGreaterThan(1)
    expect(withHouse({ ...DEFAULT_PROFILE_CUSTOM, pet: 'ouro', petAt: 'cartao' }).custom).toMatchObject({ pet: 'ouro', petAt: 'ambos' })
    // já lá está: só a abre
    expect(withHouse(a.custom).custom).toEqual(a.custom)
  })
  it('do menu Pet: põe-se, muda-se o cenário, e um só Anular tira tudo', async () => {
    const api = installFakeApi()
    const { container } = render(<Profile />)
    const editor = within(await openMenu('Pet'))
    fireEvent.click(editor.getByRole('button', { name: 'Pôr uma casa no perfil' }))
    await waitFor(() => expect(within(editorPanel()).getByRole('heading', { level: 2 }).textContent).toBe('Casa do pet'))
    expect(container.querySelector('[data-casa]')).toBeTruthy()
    expect(editor.queryByRole('button', { name: 'Duplicar' })).toBeNull()
    fireEvent.click(editor.getByRole('radio', { name: 'Vulcão' }))
    await waitFor(() => expect(last(api.setProfileCustom).blocks?.find((b) => b.kind === 'casa')?.rooms?.dormir).toBe('vulcao'))
    expect(last(api.setProfileCustom)).toMatchObject({ layout: 'blocos', pet: 'kitsu' })
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }))
    fireEvent.click(screen.getByRole('button', { name: 'Anular' }))
    await waitFor(() => expect(container.querySelector('[data-casa]')).toBeNull())
    await waitFor(() => expect(last(api.setProfileCustom)).toMatchObject({ layout: 'agora', pet: null }))
  })
  it('já com casa, o menu Pet leva a ela, e a lista de blocos não a oferece outra vez', async () => {
    installFakeApi({ getProfile: async () => ({ ...profile, custom: { ...profile.custom, pet: 'ouro' as const, layout: 'blocos' as const, blocks: blocks([{ kind: 'casa', w: 6, h: 2 }]) } }) })
    render(<Profile />)
    const editor = within(await openMenu('Disposição'))
    fireEvent.click(editor.getByRole('button', { name: 'Juntar um bloco' }))
    expect(editor.getByRole('radio', { name: 'Horas jogadas' })).toBeTruthy()
    expect(editor.queryByRole('radio', { name: 'Casa do pet' })).toBeNull()
    fireEvent.click(editor.getByRole('button', { name: 'Voltar a Disposição' }))
    await openMenu('Pet')
    fireEvent.click(editor.getByRole('button', { name: 'Mudar a casa' }))
    const rooms = await waitFor(() => editor.getByRole('group', { name: 'Divisão' }))
    expect(within(rooms).getAllByRole('button').map((e) => e.textContent)).toEqual(['Dormir', 'Comer', 'Tomar banho', 'Brincar'])
  })
})
