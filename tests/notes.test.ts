import { beforeEach, describe, expect, it } from 'vitest'
import { openDatabase, type Db } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { exportData, importData, undoImports, type DeviceData } from '../src/main/devices/merge'
import { buildFriendPage } from '../src/main/discord/profilePayload'
import { readNotes, setNote, moveNote } from '../src/main/notes'

const PC = 'a'.repeat(16)
const DECK = 'b'.repeat(16)
const NOW = 1_798_000_000
const add = (db: Db, name = 'Hades', app = '1145360'): number => {
  const id = repo.upsertGame(db, { name, coverUrl: null, preferredPlatform: null, exePath: null, installed: true })
  repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: app, installDir: null })
  return id
}
const out = (db: Db, name: string): DeviceData => JSON.parse(JSON.stringify(exportData(db, { name, kind: 'pc' })))

let pc: Db, deck: Db, a: number, b: number
beforeEach(() => {
  pc = openDatabase(':memory:'); deck = openDatabase(':memory:')
  add(deck, 'Outro', '1')
  a = add(pc); b = add(deck)
})
const toDeck = (): unknown => importData(deck, DECK, [{ id: PC, data: out(pc, 'PC') }], NOW)
const toPc = (): unknown => importData(pc, PC, [{ id: DECK, data: out(deck, 'Deck') }], NOW)
const text = (db: Db, id: number): string | undefined => readNotes(db)[id]?.text

describe('nota "Onde fiquei"', () => {
  it('guarda uma por jogo, numa linha e com 140 letras no máximo', () => {
    setNote(pc, a, '  Falta a chave\n da torre ', NOW)
    expect(readNotes(pc)).toEqual({ [a]: { text: 'Falta a chave da torre', at: NOW } })
    setNote(pc, a, '🗝'.repeat(200), NOW + 5)
    expect([...(text(pc, a) ?? '')]).toHaveLength(140)
    setNote(pc, a, ' \n ', NOW + 9)
    expect(readNotes(pc)).toEqual({})
  })
  it('escrever o mesmo não muda a data', () => {
    setNote(pc, a, 'x', NOW)
    setNote(pc, a, 'x ', NOW + 50)
    expect(readNotes(pc)[a].at).toBe(NOW)
  })
  it('passa para o outro aparelho; vale a mais recente, e apagar também passa', () => {
    setNote(pc, a, 'do PC', NOW)
    toDeck()
    expect(text(deck, b)).toBe('do PC')
    setNote(deck, b, 'da Deck', NOW + 10)
    toDeck(); toPc()
    expect([text(pc, a), text(deck, b)]).toEqual(['da Deck', 'da Deck'])
    setNote(pc, a, '', NOW + 20)
    toPc(); toDeck()
    expect([text(pc, a), text(deck, b)]).toEqual([undefined, undefined])
  })
  it('uma nota escrita por cima de outra ganha, mesmo com o relógio atrasado', () => {
    setNote(pc, a, 'do PC', NOW + 9999)
    toDeck()
    setNote(deck, b, 'da Deck', NOW)
    toPc()
    expect(text(pc, a)).toBe('da Deck')
  })
  it('uma nota mal formada não entra', () => {
    for (const note of ['x', [1, 2], ['x', '9'], ['x', -1], ['x', 1.5], null]) {
      const data = out(pc, 'PC')
      data.games = [{ name: 'Hades', cover: null, links: [['steam', '1145360', null]], native: false, system: null, sessions: [], achievements: [], note: note as never }]
      importData(deck, DECK, [{ id: PC, data }], NOW)
    }
    expect(readNotes(deck)).toEqual({})
  })
  it('desfazer a ligação repõe a nota deste aparelho', () => {
    setNote(deck, b, 'minha', NOW)
    setNote(pc, a, 'do PC', NOW + 5)
    toDeck()
    expect(text(deck, b)).toBe('do PC')
    undoImports(deck, NOW)
    expect(text(deck, b)).toBe('minha')
  })
  it('dois jogos repetidos ficam com a nota mais recente', () => {
    const c = add(pc, 'Hades', '2')
    setNote(pc, a, 'antiga', NOW)
    setNote(pc, c, 'nova', NOW + 1)
    moveNote(pc, a, c)
    expect(text(pc, a)).toBe('nova')
  })
  it('num repetido, uma nota apagada depois não ganha à que tem texto', () => {
    const c = add(pc, 'Hades GOTY', '2')
    setNote(pc, a, 'a chave está na torre', NOW)
    setNote(pc, c, 'x', NOW + 1)
    setNote(pc, c, '', NOW + 2)
    moveNote(pc, a, c)
    expect(text(pc, a)).toBe('a chave está na torre')
    moveNote(pc, c, a)
    expect(text(pc, c)).toBe('a chave está na torre')
  })
  it('um jogo da família que deixa de ser partilhado fica se tiver uma nota', () => {
    repo.setFamilyLinks(pc, new Set(['1145360']))
    setNote(pc, a, 'falta o fim', NOW)
    pc.prepare('UPDATE games SET installed = 0').run()
    expect(repo.setFamilyLinks(pc, new Set())).toBe(0)
    expect(text(pc, a)).toBe('falta o fim')
  })
  it('nunca vai no perfil partilhado', () => {
    setNote(pc, a, 'segredo-da-torre', NOW)
    repo.endSession(pc, repo.startSession(pc, a, NOW - 7200), NOW)
    const page = JSON.stringify(buildFriendPage(pc, NOW * 1000, () => null, []))
    expect(page).toContain('Hades')
    expect(page).not.toContain('segredo-da-torre')
  })
})
