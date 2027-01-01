import { describe, expect, it } from 'vitest'
import { DEFAULT_PROFILE_CUSTOM, OPT_IN_SECTIONS, type ProfileCustom } from '../../src/shared/profileCustom'
import { CARD_SCENES } from '../../src/shared/cosmetics'
import { cleanBlocks } from '../../src/shared/profileBlocks'
import { EARNED_TAGS } from '../../src/shared/profileTags'
import { ELSEWHERE, GROUPS, MENUS, firstGroup, groupValue, menuOf, menuValue, resetAll, resetMenu, searchEditor, type EditorLook } from '../../src/renderer/src/components/editor/menus'
import { profile } from './fakeApi'

const look = (custom: Partial<ProfileCustom> = {}, more: Partial<EditorLook> = {}): EditorLook =>
  ({ data: profile, custom: { ...DEFAULT_PROFILE_CUSTOM, ...custom }, emblem: null, tags: [], ...more })

describe('menus do editor do perfil', () => {
  it('cada grupo está num só menu', () => {
    const all = MENUS.flatMap((m) => m.groups)
    expect([...all].sort()).toEqual(Object.keys(GROUPS).sort())
    expect(new Set(all).size).toBe(all.length)
  })
  it('cada campo da personalização pertence a um só menu, ou muda-se fora do painel', () => {
    const all = [...MENUS.flatMap((m) => m.fields), ...ELSEWHERE]
    expect([...all].sort()).toEqual(Object.keys(DEFAULT_PROFILE_CUSTOM).sort())
  })
  it('ao entrar num menu abre o primeiro grupo que se dobra', () => {
    expect(firstGroup('foto')).toBe('foto')
    expect(firstGroup('cartao')).toBe('cartao-versao')
    // os temas já estão à vista; o código fica fechado
    expect(firstGroup('temas')).toBeNull()
    expect(firstGroup('lista')).toBeNull()
  })
  it('os resumos dizem o que está escolhido', () => {
    expect(groupValue(look({ shape: 'hexagono' as never, frame: 'nenhuma' }), 'moldura-foto')).toBe('Nenhuma')
    expect(groupValue(look({ stickers: [] }), 'autocolantes')).toBe('Nenhum')
    expect(groupValue(look({ accent: '#112233' }), 'cor')).toBe('Cor tua')
    expect(groupValue(look({ scene: 'x:segredo' }), 'temas')).toBe('Com código')
    expect(groupValue(look({ outline: 'x:segredo' }), 'moldura')).toBe('Com código')
    expect(menuValue(look(), 'temas')).toBe('Sem tema')
    expect(menuValue(look(), 'efeitos')).toBe('Sem moldura, sem partículas')
    expect(menuValue(look({ hidden: [...OPT_IN_SECTIONS] }), 'disposicao')).toMatch(/^\d+ secções à vista$/)
    // por blocos, as secções não estão à vista: conta os blocos
    expect(menuValue(look({ layout: 'blocos', blocks: cleanBlocks([{ kind: 'horas' }, { kind: 'jogos' }]) }), 'disposicao')).toBe('2 blocos')
    expect(menuValue(look({ layout: 'blocos', blocks: [] }), 'disposicao')).toBe('Sem blocos')
    for (const m of MENUS) expect(menuValue(look(), m.key), m.key).not.toBe('')
  })
})

describe('pesquisa no editor do perfil', () => {
  const names = (q: string): string[] => searchEditor(q).map((h) => h.name)
  it('encontra menus, grupos e opções, sem ligar a acentos nem a maiúsculas', () => {
    expect(names('MOLDURA').slice(0, 4)).toEqual(['Moldura e efeitos', 'Moldura da foto', 'Moldura do perfil', 'Moldura do cartão'])
    expect(searchEditor('titulo')[0]).toMatchObject({ menu: 'nome', name: 'Nome e título' })
    expect(searchEditor('vulcao').some((h) => h.menu === 'temas' && h.name === 'Vulcão')).toBe(true)
  })
  it('percebe as palavras de antes', () => {
    expect(searchEditor('avatar')[0].menu).toBe('foto')
    expect(searchEditor('stickers')[0].menu).toBe('banner')
    expect(searchEditor('secções')[0].menu).toBe('disposicao')
    expect(searchEditor('blocos')[0].menu).toBe('disposicao')
    expect(searchEditor('grelha')[0].menu).toBe('disposicao')
  })
  it('com menos de duas letras, ou sem nada igual, não devolve nada', () => {
    expect(searchEditor(' a ')).toEqual([])
    expect(searchEditor('zzzz')).toEqual([])
  })
  it('não revela o que é segredo', () => {
    // há partículas e banners com o mesmo nome de uma cena: o que conta é o sítio
    const at = (name: string, menu: string): boolean => searchEditor(name).some((h) => h.menu === menu && h.name === name)
    for (const s of CARD_SCENES.filter((x) => x.code)) expect(at(s.name, 'cartao'), s.name).toBe(false)
    for (const x of EARNED_TAGS.filter((x) => x.group === 'secretas')) expect(at(x.name, 'etiquetas'), x.name).toBe(false)
  })
})

describe('repor', () => {
  const changed: ProfileCustom = { ...DEFAULT_PROFILE_CUSTOM, shape: 'hexagono' as never, frame: 'nenhuma', accent: '#112233', song: { title: 'x' } as never, hidden: [], order: [...DEFAULT_PROFILE_CUSTOM.order].reverse() }
  it('um menu só mexe no que é dele', () => {
    const c = resetMenu(changed, 'foto')
    expect(c).toMatchObject({ shape: DEFAULT_PROFILE_CUSTOM.shape, frame: DEFAULT_PROFILE_CUSTOM.frame, accent: '#112233' })
  })
  it('a Disposição volta à ordem de origem e deixa ligadas as secções opcionais que ligaste', () => {
    const c = resetMenu(changed, 'disposicao')
    expect(c.order).toEqual(DEFAULT_PROFILE_CUSTOM.order)
    expect(c.hidden).toEqual([])
  })
  it('a Disposição volta a "Como agora" e guarda os blocos para quando os quiseres', () => {
    const mine = { ...changed, layout: 'blocos' as const, blocks: cleanBlocks([{ kind: 'horas' }]) }
    for (const c of [resetMenu(mine, 'disposicao'), resetAll(mine)]) {
      expect(c.layout).toBe('agora')
      expect(c.blocks).toBe(mine.blocks)
    }
  })
  it('repor tudo não leva a música, os cinco, a estante nem o cartão Novo', () => {
    const c = resetAll(changed)
    expect(c.song).toBe(changed.song)
    expect(c.accent).toBe(DEFAULT_PROFILE_CUSTOM.accent)
  })
  it('todos os menus sabem onde estão', () => {
    expect(menuOf('moldura-foto').key).toBe('foto')
  })
})
