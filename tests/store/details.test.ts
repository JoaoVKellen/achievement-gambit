import { describe, it, expect, beforeEach } from 'vitest'
import { openDatabase, type Db } from '../../src/main/db/database'
import * as repo from '../../src/main/db/repo'
import { DETAILS_TTL_SEC, decodeEntities, gameDetails, parseAppDetails, parseRequirements, plainText } from '../../src/main/store/details'
import type { Fetch } from '../../src/main/accounts/types'

const MIN =
  '<strong>Mínimos:</strong><br><ul class="bb_ul"><li>Requer um processador e sistema operativo de 64 bits<br></li>' +
  '<li><strong>SO:</strong> Windows 10 64-bit<br></li><li><strong>Processador:</strong> Intel Core i5-3570K &amp; AMD FX-8310<br></li>' +
  '<li><strong>Memória:</strong> 8 GB de RAM<br></li><li><strong>Notas adicionais:</strong> SSD recomendado</li></ul>'

const DATA = {
  type: 'game',
  name: 'Cyberpunk 2077',
  steam_appid: 1091500,
  short_description: 'Cyberpunk 2077 &eacute; um RPG de a&ccedil;&atilde;o &amp; aventura.',
  about_the_game: '<h2 class="bb_tag">Night City</h2><p class="bb_paragraph">Torna-te um mercenário.</p>',
  developers: ['CD PROJEKT RED'],
  publishers: ['CD PROJEKT RED'],
  release_date: { coming_soon: false, date: '9 dez, 2020' },
  genres: [{ id: '1', description: 'Ação' }, { id: '3', description: 'RPG' }],
  metacritic: { score: 86, url: 'https://www.metacritic.com/game/pc/cyberpunk-2077' },
  screenshots: [
    { id: 0, path_thumbnail: 'https://shared.akamai.steamstatic.com/a/ss_1.600x338.jpg', path_full: 'https://shared.akamai.steamstatic.com/a/ss_1.1920x1080.jpg' },
    { id: 1, path_thumbnail: 'https://evil.example.com/x.jpg', path_full: 'https://evil.example.com/y.jpg' }
  ],
  movies: [
    { id: 1, name: 'Trailer', thumbnail: 'https://shared.akamai.steamstatic.com/m/1.jpg', hls_h264: 'https://video.akamai.steamstatic.com/m/1/hls_264_master.m3u8', dash_av1: 'x.mpd', highlight: true },
    { id: 2, name: 'Antigo', thumbnail: 'https://shared.akamai.steamstatic.com/m/2.jpg', mp4: { 480: 'https://video.akamai.steamstatic.com/m/2/movie480.mp4', max: 'https://video.akamai.steamstatic.com/m/2/movie_max.mp4' } },
    { id: 3, name: 'Sem vídeo', thumbnail: 'https://shared.akamai.steamstatic.com/m/3.jpg' }
  ],
  pc_requirements: { minimum: MIN, recommended: '<strong>Recomendados:</strong><br><ul class="bb_ul"><li><strong>SO:</strong> Windows 11<br></li></ul>' }
}
const RESPONSE = { '1091500': { success: true, data: DATA } }

describe('texto da Steam', () => {
  it('descodifica entidades e tira etiquetas', () => {
    expect(decodeEntities('a &amp; b &#233; &#x41; &quot;x&quot; &eacute; &Ccedil; &zzz;')).toBe('a & b é A "x" é Ç &zzz;')
    expect(plainText('<p>Olá<br>mundo</p>  <b>!</b>')).toBe('Olá mundo !')
  })
  it('requisitos em linhas rótulo/valor, sem o cabeçalho "Mínimos:"', () => {
    expect(parseRequirements(MIN)).toEqual([
      { label: null, value: 'Requer um processador e sistema operativo de 64 bits' },
      { label: 'SO', value: 'Windows 10 64-bit' },
      { label: 'Processador', value: 'Intel Core i5-3570K & AMD FX-8310' },
      { label: 'Memória', value: '8 GB de RAM' },
      { label: 'Notas adicionais', value: 'SSD recomendado' }
    ])
    expect(parseRequirements([])).toEqual([])
    expect(parseRequirements('<strong>Minimum:</strong><br><strong>OS:</strong> Windows XP<br><strong>Memory:</strong> 1 GB')).toEqual([
      { label: 'OS', value: 'Windows XP' },
      { label: 'Memory', value: '1 GB' }
    ])
  })
})

describe('parseAppDetails', () => {
  it('lê descrição, factos, galeria e requisitos; só aceita imagens e vídeos das CDNs da Steam', () => {
    const v = parseAppDetails(RESPONSE, 1091500, 100)!
    expect(v.shortDescription).toBe('Cyberpunk 2077 é um RPG de ação & aventura.')
    expect(v).toMatchObject({
      appId: 1091500, name: 'Cyberpunk 2077', developers: ['CD PROJEKT RED'], releaseDate: '9 dez, 2020', comingSoon: false,
      genres: ['Ação', 'RPG'], metacritic: { score: 86 }, storeUrl: 'https://store.steampowered.com/app/1091500/', fetchedAt: 100
    })
    expect(v.aboutHtml).toContain('Night City')
    expect(v.screenshots).toHaveLength(1)
    expect(v.movies).toEqual([
      { id: 1, name: 'Trailer', thumb: 'https://shared.akamai.steamstatic.com/m/1.jpg', file: null, hls: 'https://video.akamai.steamstatic.com/m/1/hls_264_master.m3u8' },
      { id: 2, name: 'Antigo', thumb: 'https://shared.akamai.steamstatic.com/m/2.jpg', file: 'https://video.akamai.steamstatic.com/m/2/movie_max.mp4', hls: null }
    ])
    expect(v.requirements.minimum).toHaveLength(5)
    expect(v.requirements.recommended).toEqual([{ label: 'SO', value: 'Windows 11' }])
  })
  it('sem página ou resposta estranha: null', () => {
    expect(parseAppDetails({ '1': { success: false } }, 1, 0)).toBeNull()
    expect(parseAppDetails(null, 1, 0)).toBeNull()
    expect(parseAppDetails({ '2': { success: true, data: {} } }, 1, 0)).toBeNull()
  })
})

describe('gameDetails', () => {
  let db: Db
  let calls: string[]
  let reply: { ok: boolean; status: number; body: unknown } | Error
  const http: Fetch = async (url) => {
    calls.push(url)
    if (reply instanceof Error) throw reply
    const r = reply
    return { ok: r.ok, status: r.status, json: async () => r.body }
  }
  beforeEach(() => {
    db = openDatabase(':memory:')
    calls = []
    reply = { ok: true, status: 200, body: RESPONSE }
  })

  it('usa o appid da Steam, pede em português e guarda na cache durante 7 dias', async () => {
    const id = repo.upsertGame(db, { name: 'Cyberpunk 2077', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: '1091500', installDir: null })
    expect((await gameDetails(db, id, { http, nowSec: 1000 }))?.name).toBe('Cyberpunk 2077')
    expect(calls).toEqual(['https://store.steampowered.com/api/appdetails?appids=1091500&l=portuguese'])
    reply = new Error('offline')
    expect((await gameDetails(db, id, { http, nowSec: 2000 }))?.name).toBe('Cyberpunk 2077')
    expect(calls).toHaveLength(1)
    // passou a validade e não há rede: fica com a cache antiga
    expect((await gameDetails(db, id, { http, nowSec: 1000 + DETAILS_TTL_SEC + 1 }))?.name).toBe('Cyberpunk 2077')
    expect(calls).toHaveLength(2)
  })

  it('jogo de outra loja usa o appid do plano de recurso; sem appid não pede nada', async () => {
    const epic = repo.upsertGame(db, { name: 'Cyberpunk 2077', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: true })
    repo.setSyncState(db, `fallback_appid_${epic}`, '1091500')
    expect((await gameDetails(db, epic, { http, nowSec: 1 }))?.appId).toBe(1091500)
    const none = repo.upsertGame(db, { name: 'Outro', coverUrl: null, preferredPlatform: 'epic', exePath: null, installed: true })
    expect(await gameDetails(db, none, { http, nowSec: 1 })).toBeNull()
    expect(calls).toHaveLength(1)
  })

  it('loja sem página: guarda "nada" por um dia', async () => {
    const id = repo.upsertGame(db, { name: 'X', coverUrl: null, preferredPlatform: 'steam', exePath: null, installed: true })
    repo.addPlatformLink(db, id, { platform: 'steam', platformGameId: '5', installDir: null })
    reply = { ok: true, status: 200, body: { '5': { success: false } } }
    expect(await gameDetails(db, id, { http, nowSec: 10 })).toBeNull()
    expect(await gameDetails(db, id, { http, nowSec: 20 })).toBeNull()
    expect(calls).toHaveLength(1)
  })
})
