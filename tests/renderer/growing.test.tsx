// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { forgetGrown, useGrowing } from '../../src/renderer/src/components/growing'
import { LaunchProvider } from '../../src/renderer/src/launch'
import { Achievements } from '../../src/renderer/src/screens/Achievements'
import { Library } from '../../src/renderer/src/screens/Library'
import { game, installFakeApi } from './fakeApi'

/** o fim da lista à vista (ou não), como o navegador o diria */
let reach: (() => void) | null = null
class FakeObserver {
  constructor(private cb: (e: { isIntersecting: boolean }[]) => void) {}
  observe(): void { reach = () => this.cb([{ isIntersecting: true }]) }
  disconnect(): void { reach = null }
}
const toTheEnd = (): void => act(() => reach?.())
/** a lista chegou por um pedido: o fim só se começa a vigiar um instante depois de ela se ver */
const watched = (): Promise<void> => waitFor(() => expect(reach).not.toBeNull())

function List({ total, filter = 'a', memory }: { total: number; filter?: string; memory?: string }): JSX.Element {
  const { count, end } = useGrowing(total, 10, filter, memory)
  return <div><ul>{Array.from({ length: count }, (_, i) => <li key={i}>{i}</li>)}</ul>{end}</div>
}
const rows = (): number => screen.queryAllByRole('listitem').length

describe('listas que crescem ao descer', () => {
  beforeEach(() => { forgetGrown(); vi.stubGlobal('IntersectionObserver', FakeObserver) })
  afterEach(() => { vi.unstubAllGlobals(); reach = null })

  it('mostra as primeiras e junta mais ao chegar ao fim, até acabarem', () => {
    render(<List total={25} />)
    expect(rows()).toBe(10)
    toTheEnd()
    expect(rows()).toBe(20)
    toTheEnd()
    expect(rows()).toBe(25)
    expect(reach).toBeNull()
  })

  it('outro filtro volta às primeiras; dados novos com o mesmo filtro não encolhem a lista', () => {
    const { rerender } = render(<List total={50} />)
    toTheEnd()
    rerender(<List total={51} />)
    expect(rows()).toBe(20)
    rerender(<List total={51} filter="b" />)
    expect(rows()).toBe(10)
  })

  it('ao voltar de um jogo a lista abre com o tamanho que tinha; esquecida, abre do princípio', () => {
    const first = render(<List total={50} memory="biblioteca" />)
    toTheEnd()
    first.unmount()
    const second = render(<List total={50} memory="biblioteca" />)
    expect(rows()).toBe(20)
    second.unmount()
    forgetGrown()
    render(<List total={50} memory="biblioteca" />)
    expect(rows()).toBe(10)
  })

  it('sem forma de saber o que está à vista, mostra tudo', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<List total={50} />)
    expect(rows()).toBe(50)
  })

  it('a Biblioteca abre só com os primeiros jogos e chega ao último', async () => {
    const many = Array.from({ length: 130 }, (_, i) => ({ ...game, id: i + 1, name: `Jogo ${i + 1}` })) as never
    installFakeApi({ getLibrary: vi.fn(async () => many) })
    render(<Library onOpenGame={() => undefined} />, { wrapper: LaunchProvider })
    await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(60))
    await watched()
    toTheEnd()
    toTheEnd()
    expect(screen.queryAllByRole('article')).toHaveLength(130)
  })

  it('as Conquistas dizem quantas são e deixam chegar a todas, não só às primeiras 300', async () => {
    const many = Array.from({ length: 450 }, (_, i) => ({ ...game.official[0], id: i + 1, name: `Feito ${i + 1}`, unlockedAt: null }))
    installFakeApi({ getAllAchievements: vi.fn(async () => many) })
    render(<Achievements />)
    expect(await screen.findByText('450 conquistas')).toBeTruthy()
    expect(screen.queryByText('Feito 450')).toBeNull()
    await watched()
    for (let i = 0; i < 5; i++) toTheEnd()
    expect(screen.getByText('Feito 450')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Feito 449' } })
    expect(await screen.findByText('1 conquista')).toBeTruthy()
  })
})
