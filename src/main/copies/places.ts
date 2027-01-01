import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { normalizeName } from '../library/normalize'
import type { Platform } from '../db/repo'

/**
 * Onde cada jogo guarda o save. Os sítios vêm do manifesto do Ludusavi (PCGamingWiki), reduzido por
 * scripts/lugares-dos-saves.mjs: "<winDocuments>/Jogo/*.sav" e em que sistema e loja valem.
 */
type Raw = [name: string, steam: number, gog: number, steamExtra: number[], gogExtra: number[], cloud: string[], places: [string, string[]][]]

export interface SaveEntry {
  name: string
  steamId: number
  gogId: number
  /** lojas que levam o save para a cloud delas */
  cloud: string[]
  places: { pattern: string; when: string[] }[]
}

export interface GameIds {
  name: string
  steam: number | null
  gog: number | null
}

export class SaveIndex {
  private readonly steam = new Map<number, SaveEntry>()
  private readonly gog = new Map<number, SaveEntry>()
  /** null = dois jogos com o mesmo nome: na dúvida, nenhum */
  private readonly names = new Map<string, SaveEntry | null>()

  constructor(raw: Raw[]) {
    const all = raw.map((r) => ({ r, e: { name: r[0], steamId: r[1], gogId: r[2], cloud: r[5], places: r[6].map(([pattern, when]) => ({ pattern, when })) } }))
    for (const { r, e } of all) {
      if (r[1]) this.steam.set(r[1], e)
      if (r[2]) this.gog.set(r[2], e)
      const n = normalizeName(r[0])
      this.names.set(n, this.names.has(n) ? null : e)
    }
    // outras edições do mesmo jogo: só valem se o número não for o principal de outro
    for (const { r, e } of all) {
      for (const id of r[3]) if (!this.steam.has(id)) this.steam.set(id, e)
      for (const id of r[4]) if (!this.gog.has(id)) this.gog.set(id, e)
    }
  }

  static read(file: string): SaveIndex {
    return new SaveIndex(JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')) as Raw[])
  }

  find(g: GameIds): SaveEntry | null {
    const byId = (g.steam !== null && this.steam.get(g.steam)) || (g.gog !== null && this.gog.get(g.gog))
    if (byId) return byId
    const e = this.names.get(normalizeName(g.name)) ?? null
    // o mesmo nome com outro número na mesma loja é outro jogo
    if (e && ((g.steam !== null && e.steamId !== 0) || (g.gog !== null && e.gogId !== 0))) return null
    return e
  }
}

/** Lojas como o Ludusavi lhes chama. */
const STORE_NAMES: Partial<Record<Platform, string[]>> = {
  steam: ['steam'], gog: ['gog'], epic: ['epic'], ubisoft: ['uplay'], ea: ['ea', 'origin'], xbox: ['microsoft']
}
export const storeNames = (p: Platform): string[] => STORE_NAMES[p] ?? []

/** Uma pasta de onde partem os caminhos. scope = a loja, quando a pasta é só dela; vazio = do utilizador, igual para todas. */
export interface Base { dir: string; scope: string }

/** Um sítio onde o jogo pode ter saves: o Windows deste PC, ou o Windows de faz de conta do Proton. */
export interface Context {
  os: 'windows' | 'linux'
  platform: Platform
  bases: Partial<Record<string, Base>>
  /** nomes possíveis da pasta da conta na loja; null = não se sabe */
  userIds: string[] | null
}

export interface Place {
  /** igual em todas as leituras: loja (se for só dela) e caminho por resolver */
  key: string
  token: string
  scope: string
  dir: string
  segments: string[]
  userIds: string[] | null
}

const TOKEN = /^<(\w+)>\/(.+)$/

/** Os sítios de um jogo neste aparelho, com a pasta de onde partem. */
export function placesOf(entry: SaveEntry, contexts: Context[]): Place[] {
  const out = new Map<string, Place>()
  for (const c of contexts) {
    const stores = storeNames(c.platform)
    for (const p of entry.places) {
      const fits = p.when.some((w) => {
        const [os, store] = w.split(':')
        return (os === '' || os === c.os[0]) && (store === '' || stores.includes(store))
      })
      const m = TOKEN.exec(p.pattern)
      const base = m && c.bases[m[1]]
      if (!fits || !m || !base) continue
      const segments = m[2].split('/').filter(Boolean)
      if (segments.includes('..')) continue
      const key = `${base.scope}|${p.pattern}`
      if (!out.has(key)) out.set(key, { key, token: m[1], scope: base.scope, dir: base.dir, segments, userIds: c.userIds })
    }
  }
  return [...out.values()]
}

/** A pasta que o jogador escolheu. */
export const CHOSEN = 'escolhida'
const CHOSEN_KEY = `|<${CHOSEN}>`
/** a pasta vai na chave: uma cópia de outra pasta escolhida não é desta */
const chosenKey = (dir: string): string => `${CHOSEN_KEY}${process.platform === 'win32' ? dir.toLowerCase() : dir}`
/** Este sítio é o da cópia? As cópias até à 0.37.1 não diziam que pasta era. */
export const isPlace = (p: Place, key: string): boolean => p.key === key || (p.token === CHOSEN && key === CHOSEN_KEY)
export const chosenPlace = (dir: string): Place => ({ key: chosenKey(dir), token: CHOSEN, scope: '', dir, segments: [], userIds: null })
