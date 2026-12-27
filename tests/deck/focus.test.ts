import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDeckFocus, ownAppId, type RootProps } from '../../src/main/deck/focus'

const OUROX = 2900000001
/** gamescope a fazer de conta: à frente fica a janela pedida ou a primeira app da lista que tenha janela */
function screen(list: number[], open: number[], obeys = true) {
  const p: Record<string, number[]> = { GAMESCOPECTRL_BASELAYER_APPID: list, GAMESCOPE_FOCUSABLE_APPS: open }
  let front = list.find((x) => open.includes(x)) ?? 0
  const props: RootProps = {
    get: (n) => (n === 'GAMESCOPE_FOCUSED_APP' ? [front] : p[n] ?? []),
    set: (n, v) => { p[n] = v; if (obeys && n === 'GAMESCOPECTRL_BASELAYER_APPID') front = v.find((x) => open.includes(x)) ?? 0 }
  }
  return { p, props, front: () => front, steam: (v: number[]) => props.set('GAMESCOPECTRL_BASELAYER_APPID', v) }
}
const wait = async (): Promise<void> => undefined

describe('trocar entre o jogo e o Ourox no Modo de Jogo', () => {
  it('passa o Ourox para a frente e volta ao jogo, sem perder o resto da lista', async () => {
    const s = screen([400, OUROX, 769], [OUROX, 400])
    const f = createDeckFocus(s.props, { own: OUROX, wait })
    expect(await f.toOurox(7)).toBe(true)
    expect(s.p.GAMESCOPECTRL_BASELAYER_APPID).toEqual([OUROX, 400, 769])
    expect(await f.toGame()).toBe(true)
    expect(s.front()).toBe(400)
  })
  it('aprende o id do Ourox quando ele está à frente', async () => {
    const s = screen([OUROX], [OUROX, 400])
    const f = createDeckFocus(s.props, { wait })
    expect(await f.toOurox(7)).toBe(false)
    f.learnOwn()
    s.steam([400, OUROX])
    expect(await f.toOurox(7)).toBe(true)
    expect(s.front()).toBe(OUROX)
  })
  it('diz que não deu quando a Steam não deixa, ou quando o jogo já fechou', async () => {
    const s = screen([400, OUROX], [OUROX, 400], false)
    const f = createDeckFocus(s.props, { own: OUROX, wait })
    expect(await f.toOurox(7)).toBe(false)
    s.p.GAMESCOPE_FOCUSABLE_APPS = [OUROX]
    expect(await f.toGame()).toBe(false)
  })
  it('o id vem do SteamGameId, se a Steam o der', () => {
    expect(ownAppId({ SteamGameId: ((BigInt(OUROX) << 32n) | 0x02000000n).toString() })).toBe(OUROX)
    expect(ownAppId({ SteamGameId: '400' })).toBe(400)
    expect(ownAppId({})).toBeNull()
  })

  describe('jogo do Heroic, com o mesmo id do Ourox', () => {
    beforeEach(() => { vi.useFakeTimers() })
    afterEach(() => { vi.useRealTimers() })
    it('prende a janela do Ourox e larga-a ao voltar', async () => {
      const s = screen([OUROX], [OUROX])
      const f = createDeckFocus(s.props, { own: OUROX, wait })
      expect(await f.toOurox(7)).toBe(true)
      expect(s.p.GAMESCOPECTRL_BASELAYER_WINDOW).toEqual([7])
      expect(await f.toGame()).toBe(true)
      expect(s.p.GAMESCOPECTRL_BASELAYER_WINDOW).toEqual([])
    })
    it('larga-a também quando a Steam muda de app', async () => {
      const s = screen([OUROX], [OUROX])
      const f = createDeckFocus(s.props, { own: OUROX, wait })
      await f.toOurox(7)
      s.steam([769, OUROX])
      vi.advanceTimersByTime(300)
      expect(s.p.GAMESCOPECTRL_BASELAYER_WINDOW).toEqual([])
    })
  })
})
