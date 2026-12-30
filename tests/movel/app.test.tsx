// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { CSSProperties } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { App } from '../../src/movel/App'
import { contrast } from '../../src/shared/ambient'
import { linkColor, pageColor, wallFor } from '../../src/movel/fundo'
import { DEFAULT_APPEARANCE, makeTheme } from '../../src/renderer/src/theme'
import { OPTIONS, optsOf, applyTheme, styleOf } from '../../src/shared/appStyle'
import type { Session, SessionState } from '../../src/movel/session'
import { sampleSnapshot } from './fixture'

function fake(over: Partial<SessionState> = {}, extra: Partial<Session> = {}): Session {
  const state: SessionState = { phase: 'ligado', snapshot: sampleSnapshot(), offline: false, outdated: false, removed: false, ...over }
  return { state: () => state, subscribe: () => () => undefined, start: async () => undefined, pair: vi.fn(async () => 'recusado' as const), refresh: vi.fn(async () => undefined), forget: vi.fn(async () => undefined), ...extra }
}
const tab = (name: string): void => void fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name }))

beforeEach(() => {
  history.replaceState(null, '', '/')
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo
})

describe('app do telemóvel ligada', () => {
  it('Início: último jogo, hora dos dados, semana, quase a 100% e recentes; nunca um botão Jogar', () => {
    render(<App session={fake()} installed />)
    expect(screen.getByRole('heading', { name: 'Ashen Keep' })).toBeTruthy()
    expect(screen.getByText('Atualizado há 12 min')).toBeTruthy()
    expect(screen.getByText('Esta semana')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Quase a 100%' })).getAllByRole('button')[0].textContent).toMatch(/Neon Syndicate.*faltam 4/)
    expect(within(screen.getByRole('region', { name: 'Conquistas recentes' })).getByText('Caminho das Sombras')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /jogar|instalar/i })).toBeNull()
  })
  it('sem rede diz de quando são os dados', () => {
    render(<App session={fake({ offline: true })} installed />)
    expect(screen.getByText('Sem rede · dados de há 12 min')).toBeTruthy()
  })
  it('Biblioteca: procura, filtra por loja e muda a ordem', () => {
    render(<App session={fake()} installed />)
    tab('Biblioteca')
    const names = (): string[] => screen.getAllByTestId('game').map((x) => x.getAttribute('aria-label')!)
    expect(names()).toHaveLength(7)
    fireEvent.click(screen.getByRole('button', { name: 'Epic' }))
    expect(names()).toEqual(['Neon Syndicate'])
    fireEvent.click(screen.getByRole('button', { name: 'Todas' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'marés' } })
    expect(names()).toEqual(['Vale das Marés'])
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'xpto' } })
    expect(screen.getByText('Nenhum jogo com esse nome.')).toBeTruthy()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ordem: última sessão' }))
    expect(names()[0]).toBe('Apex Horizon')
  })
  it('a página do jogo abre com as conquistas dele e o botão de voltar do telemóvel regressa', async () => {
    render(<App session={fake()} installed />)
    tab('Biblioteca')
    fireEvent.click(screen.getByRole('button', { name: 'Ashen Keep' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Ashen Keep' })).toBeTruthy()
    expect(screen.getByText('Steam · instalado no PC')).toBeTruthy()
    expect(screen.getByText('Guardião da cripta')).toBeTruthy()
    expect(screen.queryByText('Primeira volta')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Biblioteca' })).toBeTruthy()
  })
  it('explica quando a lista de conquistas não veio ou não existe', () => {
    render(<App session={fake()} installed />)
    tab('Biblioteca')
    fireEvent.click(screen.getByRole('button', { name: 'Solaris: Horizon' }))
    expect(screen.getByText(/A lista deste jogo só está no PC/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
  })
  it('Conquistas: recentes, raras e em falta', () => {
    render(<App session={fake()} installed />)
    tab('Conquistas')
    const names = (): (string | null)[] => screen.getAllByTestId('achievement').map((x) => x.querySelector('b')!.textContent)
    expect(screen.getByText('2.918')).toBeTruthy()
    expect(names()[0]).toBe('Caminho das Sombras')
    fireEvent.click(screen.getByRole('button', { name: 'Raras' }))
    expect(names()[0]).toBe('Sem um arranhão')
    fireEvent.click(screen.getByRole('button', { name: 'Em falta' }))
    expect(names()).toEqual(['Guardião da cripta', 'Cidade sem luz', 'Última chama'])
  })
  it('Perfil: respeita as secções escondidas e deixa desligar com confirmação', async () => {
    const s = fake()
    s.state().snapshot!.profile.custom.hidden = ['lojas']
    render(<App session={s} installed />)
    tab('Perfil')
    expect(screen.getByRole('heading', { level: 1, name: 'João' })).toBeTruthy()
    expect(screen.getByText('Nível 12')).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Vitrine' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Horas por loja' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar este telemóvel' }))
    expect(s.forget).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Desligar mesmo' }))
    await waitFor(() => expect(s.forget).toHaveBeenCalled())
  })
  it('ligado mas ainda sem dados, deixa tentar outra vez', () => {
    const s = fake({ snapshot: null, offline: true })
    render(<App session={s} installed />)
    fireEvent.click(screen.getByRole('button', { name: 'Tentar outra vez' }))
    expect(s.refresh).toHaveBeenCalled()
  })
  it('uma biblioteca vazia não rebenta', () => {
    const snapshot = { ...sampleSnapshot(), games: [], achievements: [], days: [] }
    render(<App session={fake({ snapshot })} installed />)
    expect(screen.getByText(/Ainda não há jogos/)).toBeTruthy()
    for (const t of ['Biblioteca', 'Conquistas', 'Perfil']) tab(t)
  })
})

describe('ligar o telemóvel', () => {
  it('no navegador explica primeiro como instalar, e não gasta o código do endereço', () => {
    history.replaceState(null, '', '/#ligar=K7QM2XRA94TDHW3PE1V86NCB')
    const s = fake({ phase: 'por-ligar', snapshot: null })
    render(<App session={s} installed={false} />)
    expect(screen.getByRole('heading', { name: 'Põe o Ourox no ecrã principal' })).toBeTruthy()
    expect(s.pair).not.toHaveBeenCalled()
  })
  it('quem fica no navegador usa o código do endereço sem o escrever', async () => {
    history.replaceState(null, '', '/#ligar=K7QM2XRA94TDHW3PE1V86NCB')
    const s = fake({ phase: 'por-ligar', snapshot: null })
    render(<App session={s} installed={false} />)
    fireEvent.click(screen.getByRole('button', { name: 'Continuar no navegador' }))
    await waitFor(() => expect(s.pair).toHaveBeenCalledWith('K7QM2XRA94TDHW3PE1V86NCB'))
    expect(location.hash).toBe('')
  })
  it('escrever o código à mão, com o motivo quando não serve', async () => {
    const s = fake({ phase: 'por-ligar', snapshot: null })
    render(<App session={s} installed />)
    fireEvent.click(screen.getByRole('button', { name: 'Escrever o código à mão' }))
    const box = screen.getByLabelText('Código que está no PC')
    fireEvent.change(box, { target: { value: 'k7qm2xra94tdhw3pe1v86ncb' } })
    expect((box as HTMLInputElement).value).toBe('K7QM-2XRA-94TD-HW3P-E1V8-6NCB')
    fireEvent.click(screen.getByRole('button', { name: 'Ligar' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/já não serve/)
  })
  it('diz quando foi o PC a desligar', () => {
    render(<App session={fake({ phase: 'por-ligar', snapshot: null, removed: true })} installed={false} />)
    expect(screen.getByText(/foi desligado no PC/)).toBeTruthy()
  })
})

describe('temas de consola no telemóvel', () => {
  const wall = (k: 'torres' | 'onda' | 'encaixe' | 'eclipse', opts?: string[]): CSSProperties => {
    const a = applyTheme(DEFAULT_APPEARANCE, k), b = opts ? { ...a, custom: { ...styleOf(a), opts } } : a
    return wallFor(styleOf(b), makeTheme(b, null))
  }
  it('o Torres e a Onda levam o fundo do tema; o Encaixe e os outros ficam com a parede de sempre', () => {
    expect(wall('torres').background).toContain('fd-torres')
    expect(wall('onda').background).toContain('fd-fita')
    for (const k of ['encaixe', 'eclipse'] as const) expect(wall(k)).toEqual({ background: makeTheme(applyTheme(DEFAULT_APPEARANCE, k), null).wall })
  })
  it('com outra cor escolhida, a arte é pintada dessa cor', () => {
    expect(wall('torres').backgroundBlendMode).toBeUndefined()
    const red = wall('torres', ['rubro'])
    expect(red.background).toContain('#FF3F52')
    expect(red.backgroundBlendMode).toBe('normal,color,normal')
  })
  it('a Secretária antiga, o Grimório e o Fanzine escrevem por cima de uma cor em que o texto se lê', () => {
    for (const k of ['secretaria', 'grimorio', 'fanzine'] as const) {
      const a = applyTheme(DEFAULT_APPEARANCE, k), t = makeTheme(a, null), page = pageColor(styleOf(a), t)
      expect(page).toBe(k === 'fanzine' ? t.surface : t.bg)
      expect(wallFor(styleOf(a), t).background).toContain(page)
    }
  })
  it('na BD, a página tem a cor da parede e as ligações leem-se em cima dela, em todas as cores', () => {
    const base = applyTheme(DEFAULT_APPEARANCE, 'bd')
    for (const c of OPTIONS.bd![0].options) {
      const a = { ...base, custom: { ...styleOf(base), opts: optsOf(styleOf(base)).map((x, n) => (n === 0 ? c.key : x)) } }, t = makeTheme(a, null)
      expect(pageColor(styleOf(a), t)).toBe(t.wall)
      expect(contrast(linkColor(styleOf(a), t), t.wall), c.key).toBeGreaterThanOrEqual(3.9)
    }
  })
  it('um fundo HD aparece com um véu por cima; a fotografia do PC não chega cá', () => {
    const a = applyTheme(DEFAULT_APPEARANCE, 'abismo'), t = makeTheme(a, null)
    expect(wallFor({ ...styleOf(a), backdrop: 'aurora' }, t).background).toMatch(/^linear-gradient\(.*aurora/)
    expect(wallFor({ ...styleOf(a), backdrop: 'foto' }, t)).toEqual({ background: t.wall })
  })
})
