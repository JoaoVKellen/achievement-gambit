import { describe, expect, it } from 'vitest'
import { CODE_LISTS, OPTIONS, PALCOS, activeSkin, applyTheme, applyThemeCode, styleOf, themeCode, toastLook, token } from '../src/shared/appStyle'
import { cleanFriendPage } from '../src/shared/friendPage'
import { rowPlaces, staysPut, moveKey, typeKey, KEYS, rarestOf } from '../src/renderer/src/palcos/palco'
import { DEFAULT_APPEARANCE } from '../src/renderer/src/theme'
import { ach } from './renderer/fakeApi'

describe('Cristal, Cinema e Convés: o tema', () => {
  it('mandam na disposição, com o aviso de sempre, e o código deles lê-se com todas as cores', () => {
    for (const k of PALCOS) {
      const a = applyTheme(DEFAULT_APPEARANCE, k)
      expect(activeSkin(a)).toBe(k)
      expect(toastLook(a).style).toBe('ilha')
      for (const o of OPTIONS[k]![0].options) {
        const mine = { ...a, custom: { ...styleOf(a), opts: [o.key] } }
        const code = themeCode(mine)
        expect(cleanFriendPage({ theme: code })?.theme).toBe(code)
        expect(styleOf(applyThemeCode(DEFAULT_APPEARANCE, code)!)).toMatchObject({ palette: k, opts: [o.key] })
      }
    }
  })

  it('nenhuma letra do código se confunde com a de outra opção', () => {
    for (const list of CODE_LISTS) expect(new Set(list.map((o) => token(o.key))).size).toBe(list.length)
  })
})

describe('Cristal, Cinema e Convés: a fila', () => {
  const at = (kind: (typeof PALCOS)[number], sel: number, app = false) => rowPlaces(kind, app, 10, sel, 1422)
  it('o jogo escolhido é maior e os outros encostam a ele', () => {
    const p = at('conves', 1)
    expect(p[1].w).toBeGreaterThan(p[0].w)
    expect(p[2].x).toBe(p[1].x + p[1].w + 17)
    // assentam todos na mesma linha
    expect(p[0].y + p[0].w).toBe(p[1].y + p[1].w)
  })
  it('no Cinema o escolhido fica sempre à esquerda', () => {
    expect([0, 4, 9].map((i) => at('cinema', i)[i].x)).toEqual([28, 28, 28])
  })
  it('nos outros, a fila só anda quando o escolhido chega à borda, e nunca sai do ecrã', () => {
    expect(at('conves', 2)[0].x).toBe(68)
    for (const k of ['prisma', 'conves'] as const) for (let i = 0; i < 10; i++) {
      const p = at(k, i)[i]
      expect(p.x).toBeGreaterThanOrEqual(0)
      expect(p.x + p.w).toBeLessThanOrEqual(1422)
    }
  })
})

describe('Cristal e Convés: passar o rato por cima de um cartão', () => {
  it('só o escolhe se ele ficar debaixo do rato', () => {
    // o quinto cartão do Cristal está cortado pela borda: escolhê-lo puxava-o para longe
    expect([1, 2, 3, 4].map((i) => staysPut('prisma', 10, 0, i, 1422))).toEqual([true, true, true, false])
    expect([1, 5, 7, 9].map((i) => staysPut('conves', 10, 0, i, 1422))).toEqual([true, true, true, false])
    // da direita para a esquerda, a fila volta para trás por baixo do rato
    expect(staysPut('prisma', 10, 9, 7, 1422)).toBe(false)
    expect(staysPut('conves', 10, 5, 2, 1422)).toBe(true)
  })
})

describe('Cristal, Cinema e Convés: teclado no ecrã', () => {
  const key = (k: string): number => KEYS.findIndex((x) => x.id === k)
  it('anda pelas teclas sem sair delas', () => {
    expect(moveKey(key('q'), 'left')).toBe(key('q'))
    expect(moveKey(key('q'), 'down')).toBe(key('a'))
    expect(moveKey(key('p'), 'right')).toBe(key('p'))
    expect(moveKey(key('z'), 'down')).toBe(key(' '))
    expect(moveKey(key("'"), 'down')).toBe(key('apagar'))
    expect(moveKey(key('apagar'), 'up')).toBeGreaterThan(key('z'))
    expect(moveKey(key('apagar'), 'down')).toBe(key('apagar'))
  })
  it('escreve, dá espaço e apaga', () => {
    expect(['h', 'a', ' ', 'd', 'apagar'].reduce(typeKey, '')).toBe('ha ')
  })
})

describe('a conquista mais rara que se tem', () => {
  it('só conta as desbloqueadas com percentagem conhecida', () => {
    const list = [ach({ name: 'c', id: 1, rarityPct: 2, unlockedAt: null }), ach({ name: 'c', id: 2, rarityPct: 9, unlockedAt: 5 }), ach({ name: 'c', id: 3, rarityPct: 30, unlockedAt: 5 }), ach({ name: 'c', id: 4, rarityPct: null, unlockedAt: 5 })]
    expect(rarestOf(list)?.id).toBe(2)
    expect(rarestOf([list[0], list[3]])).toBeNull()
  })
})
