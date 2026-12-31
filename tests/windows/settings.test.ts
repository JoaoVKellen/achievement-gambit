import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { readAppearance } from '../../src/main/ipc'
import { readStartGames, readWindows, saveStartGame, saveWindows, setSystemLook } from '../../src/main/windows/settings'
import { applyTheme } from '../../src/shared/appStyle'
import { DEFAULT_WINDOWS } from '../../src/shared/windows'

let db: Db
beforeEach(() => { db = openDatabase(':memory:') })

describe('opções do Windows', () => {
  it('de origem: recentes e progresso ligados, o que muda o aspeto ou o arranque desligado', () => {
    expect(readWindows(db)).toEqual({ recent: true, progress: true, startMenu: 'nenhum', theme: false, accent: false, bigPicture: false, links: true, quick: true, quickHotkey: 'CommandOrControl+Shift+Space' })
  })
  it('guarda só o que mudou e recusa valores estranhos', () => {
    saveWindows(db, { recent: false })
    saveWindows(db, { startMenu: 'todos' })
    expect(readWindows(db)).toEqual({ ...DEFAULT_WINDOWS, recent: false, startMenu: 'todos' })
    for (const bad of [null, { recent: 'sim' }, { startMenu: 'x' }, { outra: true }, { quickHotkey: 'A' }]) expect(() => saveWindows(db, bad as never)).toThrow()
    repo.setSyncState(db, 'windows_settings', '{estragado')
    expect(readWindows(db)).toEqual(DEFAULT_WINDOWS)
  })
  it('lembra os jogos escolhidos para o menu Iniciar', () => {
    saveStartGame(db, 4, true); saveStartGame(db, 4, true); saveStartGame(db, 9, true); saveStartGame(db, 4, false)
    expect(readStartGames(db)).toEqual([9])
  })
})

describe('claro, escuro e cor do Windows', () => {
  it('seguem o Windows enquanto ligados, e ao desligar volta o que estava', () => {
    setSystemLook(db, { dark: false, accent: '#D83B01' })
    expect(readAppearance(db)).toMatchObject({ mode: 'escuro' })
    expect(readAppearance(db).windowsAccent).toBeUndefined()
    saveWindows(db, { theme: true, accent: true })
    expect(readAppearance(db)).toMatchObject({ mode: 'claro', windowsAccent: '#D83B01' })
    saveWindows(db, { theme: false, accent: false })
    expect(readAppearance(db).mode).toBe('escuro')
  })
  it('um tema completo tem as suas cores: as duas ficam em pausa', () => {
    saveWindows(db, { theme: true, accent: true })
    setSystemLook(db, { dark: false, accent: '#D83B01' })
    const neon = applyTheme(readAppearance(db), 'neon')
    repo.setSyncState(db, 'appearance_mode', neon.mode)
    repo.setSyncState(db, 'appearance_custom', JSON.stringify(neon.custom))
    expect(readAppearance(db).mode).toBe('escuro')
    expect(readAppearance(db).windowsAccent).toBeUndefined()
  })
  it('diz se mudou alguma coisa e ignora uma cor ilegível', () => {
    expect(setSystemLook(db, { dark: true, accent: '#112233' })).toBe(true)
    expect(setSystemLook(db, { dark: true, accent: '#112233' })).toBe(false)
    saveWindows(db, { accent: true })
    setSystemLook(db, { dark: true, accent: 'azul' })
    expect(readAppearance(db).windowsAccent).toBeUndefined()
  })
})
