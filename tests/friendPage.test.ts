import type { MediaKind } from '../src/shared/api'
import { describe, it, expect } from 'vitest'
import { cleanFriendPage, imageUrl } from '../src/shared/friendPage'
import { CODE_LISTS, themeCode, token } from '../src/shared/appStyle'
import { DEFAULT_APPEARANCE } from '../src/renderer/src/theme'
import { BLOCK_TEMPLATES } from '../src/shared/profileBlocks'
import { cleanCardFree } from '../src/shared/cardFree'
import { OPT_IN_SECTIONS } from '../src/shared/profileCustom'
import { openDatabase } from '../src/main/db/database'
import * as repo from '../src/main/db/repo'
import { buildFriendPage, buildProfilePayload, profileLookKey } from '../src/main/discord/profilePayload'

describe('profileLookKey', () => {
  it('muda com as escolhas do perfil e com as imagens, não com o resto', () => {
    const db = openDatabase(':memory:')
    let stamp = ''
    const key = (): string => profileLookKey(db, () => stamp)
    const seen = [key()]
    repo.setSyncState(db, 'last_sync', '123')
    repo.setSyncState(db, 'profileXoutro', '1')
    expect(key()).toBe(seen[0])
    for (const change of [
      () => repo.setSyncState(db, 'profile_custom', '{"accent":"verde"}'),
      () => repo.setSyncState(db, 'title_effect', 'halo'),
      () => repo.setSyncState(db, 'appearance_custom', '{"skin":"metro"}'),
      () => { stamp = 'banner.gif:10:1' }
    ]) {
      change()
      expect(seen).not.toContain(key())
      seen.push(key())
    }
  })
})

describe('cleanFriendPage', () => {
  it('o servidor aceita o código de todas as opções de tema (o do BD só tem duas letras)', () => {
    const base = themeCode(DEFAULT_APPEARANCE).split('-')
    CODE_LISTS.forEach((list, i) => {
      for (const { key } of list) {
        const theme = [...base, ...(i === 10 ? [''] : [])].map((part, n) => (n === i + 1 ? token(key) : part)).join('-')
        expect(cleanFriendPage({ theme })?.theme, `${i}:${key}`).toBe(theme)
      }
    })
  })

  it('fica só com o que se conhece, com limites', () => {
    const p = cleanFriendPage({
      name: 'x'.repeat(100), emblem: 'coroa', tags: ['bronze-folha', 'nao-existe', 'coruja'],
      custom: { accent: 'violeta', background: 'imagem', order: ['vitrine', 'pet'], hidden: ['mapa', 'qualquer', 'pet'] },
      banner: { kind: 'file', url: 'javascript:alert(1)' }, avatarUrl: 'https://avatars.steamstatic.com/a.jpg',
      backgroundUrl: 'data:image/svg+xml;base64,PHN2Zz4=', linked: ['steam', 'caixa'], steamKey: 'nunca',
      page: {
        status: 'invisivel', bio: 'olá',
        favorite: { id: 3, name: 'Hades', coverUrl: 'ourox-capa://3', installed: true, installedPlatforms: ['steam'], platforms: ['steam', 'x'] },
        showcase: [{ kind: 'game', game: { name: 'A' } }, { kind: 'hack' }],
        activity: { today: '2026-12-21', days: [{ day: '2026-12-20', seconds: 3600, unlocks: 2 }, { day: 'ontem' }] },
        recent: [{ kind: 'session', at: 1, gameId: 1, gameName: 'B', seconds: 60 }, { kind: 'outro', gameName: 'C' }]
      }
    })!
    expect(p.name).toHaveLength(40)
    expect(p.emblem).toBe('coroa')
    expect(p.tags).toEqual(['bronze-folha', 'coruja'])
    expect(p.custom).toMatchObject({ accent: 'violeta', background: 'imagem', hidden: ['mapa', ...OPT_IN_SECTIONS] })
    // amigos com versões até à 0.19.3 ainda mandam a secção do pet: ignora-se
    expect(p.custom.order).not.toContain('pet')
    expect(p.banner.kind).toBe('preset')
    expect(p.avatarUrl).toBe('https://avatars.steamstatic.com/a.jpg')
    expect(p.backgroundUrl).toBeNull()
    expect(p.linked).toEqual(['steam'])
    expect(p).not.toHaveProperty('steamKey')
    expect(p.page.status).toBe('auto')
    expect(p.page.favorite).toMatchObject({ name: 'Hades', coverUrl: null, installed: false, installedPlatforms: [], platforms: ['steam'] })
    expect(p.page.showcase).toHaveLength(1)
    expect(p.page.activity.days).toEqual([{ day: '2026-12-20', seconds: 3600, unlocks: 2 }])
    expect(p.page.recent).toEqual([{ kind: 'session', at: 1, gameId: 1, gameName: 'B', seconds: 60 }])
    expect(cleanFriendPage('texto')).toBeNull()
  })

  it('imagens embutidas só PNG/JPG/GIF/WebP e até ao limite', () => {
    expect(imageUrl('data:image/jpeg;base64,AAAA', 100)).toBe('data:image/jpeg;base64,AAAA')
    expect(imageUrl(`data:image/jpeg;base64,${'A'.repeat(200)}`, 100)).toBeNull()
    expect(imageUrl('data:text/html;base64,AAAA', 100)).toBeNull()
    expect(imageUrl('http://x/a.png', 100)).toBeNull()
  })
})

describe('buildFriendPage', () => {
  it('não leva nada do PC e esconde o "invisível"', () => {
    const db = openDatabase(':memory:')
    repo.setSyncState(db, 'profile_status', 'invisivel')
    repo.setSyncState(db, 'profile_banner', 'file')
    const p = buildFriendPage(db, Date.now(), (k) => (k === 'banner' ? 'data:image/jpeg;base64,AAAA' : null), ['steam'])
    expect(p.banner).toEqual({ kind: 'file', url: 'data:image/jpeg;base64,AAAA' })
    expect(p.page.status).toBe('auto')
    expect(p.linked).toEqual(['steam'])
    expect(cleanFriendPage(JSON.parse(JSON.stringify(p)))).toEqual(p)
  })

  it('leva o código do tema do dono; um código estragado não passa', () => {
    const db = openDatabase(':memory:')
    const code = 'OUROX-SEC-SEM-NEN-SIS-RET-AMB-SOL-APP-BLO-NEV-SEC'
    const p = buildFriendPage(db, Date.now(), () => null, [], () => null, code)
    expect(cleanFriendPage(JSON.parse(JSON.stringify(p)))?.theme).toBe(code)
    for (const theme of ['OUROX-SEC', `${code}"}</style>`, 7, code.toLowerCase()]) expect(cleanFriendPage({ ...p, theme })).not.toHaveProperty('theme')
  })

  it('um GIF que não cabe segue à parte, com a versão na página', () => {
    const db = openDatabase(':memory:')
    repo.setSyncState(db, 'profile_banner', 'file')
    repo.setSyncState(db, 'profile_custom', JSON.stringify({ background: 'imagem' }))
    const v: Partial<Record<MediaKind, string | null>> = { banner: 'a'.repeat(32), fundo: 'b'.repeat(32), avatar: null, placa: 'c'.repeat(32), faixa: 'd'.repeat(32) }
    const p = buildFriendPage(db, Date.now(), () => null, [], (k) => v[k] ?? null)
    expect(p.images).toEqual({ banner: v.banner, fundo: v.fundo })
    expect(cleanFriendPage(JSON.parse(JSON.stringify(p)))).toEqual(p)
    // um banner predefinido não leva a imagem que ficou guardada
    repo.setSyncState(db, 'profile_banner', 'aurora')
    expect(buildFriendPage(db, Date.now(), () => null, [], (k) => v[k] ?? null).images).toEqual({ fundo: v.fundo })
  })

  it('o banner da lista de amigos leva só a imagem que usa', () => {
    const db = openDatabase(':memory:')
    const v: Partial<Record<MediaKind, string | null>> = { banner: 'a'.repeat(32), fundo: 'b'.repeat(32), avatar: null, placa: 'c'.repeat(32), faixa: 'd'.repeat(32) }
    const share = (custom: object, banner: string): { look: unknown; images: unknown } => {
      repo.setSyncState(db, 'profile_custom', JSON.stringify(custom))
      repo.setSyncState(db, 'profile_banner', banner)
      return {
        look: buildProfilePayload(db, Date.now(), (k) => v[k] ?? null).look,
        images: buildFriendPage(db, Date.now(), () => 'data:image/jpeg;base64,BBBB', [], (k) => v[k] ?? null).images
      }
    }
    const look = { scene: 'nenhum', shape: 'circulo', tint: 'original' }
    // a imagem dele
    expect(share({ plate: 'minha' }, 'aurora')).toEqual({ look: { ...look, plate: 'minha', plateImage: v.placa }, images: { placa: v.placa } })
    // o banner do perfil: a faixa cortada, um pré-definido ou o do tema
    expect(share({ plate: 'cena' }, 'file')).toEqual({ look: { ...look, plate: 'cena', plateImage: v.faixa }, images: { faixa: v.faixa } })
    expect(share({ plate: 'cena' }, 'aurora')).toEqual({ look: { ...look, plate: 'cena', banner: 'aurora' }, images: undefined })
    expect(share({ plate: 'cena', scene: 'trono' }, 'file')).toEqual({ look: { ...look, plate: 'cena', scene: 'trono' }, images: undefined })
    // os que se mexem não precisam de imagem
    expect(share({ plate: 'aurora' }, 'file')).toEqual({ look: { ...look, plate: 'aurora' }, images: undefined })
  })

  it('toda a personalização chega igual ao amigo', () => {
    const db = openDatabase(':memory:')
    const custom = {
      accent: '#12ABEF', background: 'banner', blur: 12, frame: 'arte-gelo', bannerY: 80, bannerDark: 40, bannerHeight: 240, bannerEdge: 'onda', displayName: 'Kellen',
      order: ['vitrine', 'numeros', 'completos', 'destaque', 'mapa', 'rara', 'lojas', 'atividade', 'estante', 'cartao', 'linha', 'som', 'adn', 'cinco'],
      hidden: ['mapa'], optIn: ['estante', 'cartao', 'linha', 'som', 'adn', 'cinco'],
      header: 'cinema', medals: false, nameFont: 'brasao', material: 'marmore', corner: 'bilhete', stickers: [{ key: 'coroa', x: 70, y: 30, size: 120, turn: -15 }, { key: 'st-gato', x: 20, y: 60, size: 84, turn: 0 }], entrance: 'portal',
      song: { title: 'A', artist: 'B', cover: null, uri: null }, topFive: { title: 'finais', items: ['Celeste'] }, shelf: [3, 1],
      scene: 'trono', sceneMoves: false, tint: 'roxo', shape: 'escudo', nameFx: 'cromado', outline: 'galaxia', outlineForce: 60, plate: 'cena',
      particles: 'x:segredo', particlesAt: 'cartao', particlesTint: 'tema', particlesAmount: 140, particlesSpeed: 50, tagFx: { 'bronze-folha': 'neon' },
      cardShine: 'holo', cardEntrance: 'queda', cardPhrase: 'Só mais uma', cardScene: 'pesca', cardFrame: 'dragao', cardStyle: 'nova', pet: 'geada', petAt: 'ambos', petWear: {},
      cardFree: cleanCardFree({ frame: 'gelo', flip: 'cima', front: { scene: 'vulcao', pieces: [{ t: 'nome', id: 'a', x: 40, y: 90, r: 12 }] }, back: {} }),
      layout: 'blocos', blocks: BLOCK_TEMPLATES[0].blocks
    }
    repo.setSyncState(db, 'profile_custom', JSON.stringify(custom))
    repo.setSyncState(db, 'profile_banner', 'aurora')
    repo.setSyncState(db, 'profile_emblem', 'coroa')
    repo.setSyncState(db, 'profile_tags', JSON.stringify(['bronze-folha']))
    repo.setSyncState(db, 'title_effect', 'halo')
    const p = cleanFriendPage(JSON.parse(JSON.stringify(buildFriendPage(db, Date.now(), () => null, []))))!
    expect(p.custom).toEqual(custom)
    expect(p).toMatchObject({ name: 'Kellen', emblem: 'coroa', tags: ['bronze-folha'], titleEffect: 'halo', banner: { kind: 'preset', key: 'aurora' } })
  })

  it('o cartão Novo só segue quando é o escolhido, sem as peças escondidas, e com o que elas mostram', () => {
    const db = openDatabase(':memory:')
    const game = Number(db.prepare("INSERT INTO games (name) VALUES ('Hades')").run().lastInsertRowid)
    const a = repo.upsertAchievement(db, { gameId: game, origin: 'platform', platform: 'steam', apiName: 'fim', name: 'Sem um arranhão', description: null, iconUrl: null, rarityPct: 1.8, xp: 100 })
    repo.unlock(db, a, 1_700_000_000)
    const cardFree = cleanCardFree({
      frame: 'gelo', platinum: game, game,
      front: { scene: 'imagem', img: 'carta1', pieces: [{ t: 'nome' }, { t: 'nums' }, { t: 'texto', text: 'só para mim', hide: true }] },
      back: { pieces: [{ t: 'platina' }, { t: 'st', img: 'carta3' }, { t: 'st', img: 'carta4', hide: true }] }
    })
    const share = (custom: object): ReturnType<typeof buildFriendPage> => {
      repo.setSyncState(db, 'profile_custom', JSON.stringify({ cardFree, ...custom }))
      return buildFriendPage(db, Date.now(), () => null, [], (k) => (k.startsWith('carta') ? 'e'.repeat(32) : null))
    }
    const classic = share({ cardStyle: 'classica' })
    expect(classic.custom.cardFree).toBeNull()
    expect(classic.images).toBeUndefined()
    expect(classic).not.toHaveProperty('card')

    const nova = share({ cardStyle: 'nova', hidden: ['numeros'] })
    expect(nova.custom.cardFree).toMatchObject({ frame: 'gelo', platinum: null, game: null })
    expect(nova.custom.cardFree?.front.pieces.map((p) => p.t)).toEqual(['nome'])
    expect(JSON.stringify(nova)).not.toContain('só para mim')
    expect(nova.images).toEqual({ carta1: 'e'.repeat(32), carta3: 'e'.repeat(32) })
    // a platina tem peça; o jogo não, e por isso não segue
    expect(nova.card).toMatchObject({ platinum: { id: 0, name: 'Hades', achievement: 'Sem um arranhão', rarityPct: 1.8 }, game: null })
    expect(cleanFriendPage(JSON.parse(JSON.stringify(nova)))).toEqual(nova)
    expect(share({ cardStyle: 'nova', hidden: ['completos'] }).card?.platinum).toBeNull()
  })

  it('as secções escondidas não saem do PC e as imagens grandes saem primeiro', () => {
    const db = openDatabase(':memory:')
    repo.setSyncState(db, 'profile_custom', JSON.stringify({ hidden: ['atividade', 'mapa', 'vitrine', 'lojas'], background: 'imagem' }))
    repo.setSyncState(db, 'profile_banner', 'file')
    const big = 'data:image/jpeg;base64,' + 'A'.repeat(500 * 1024)
    const p = buildFriendPage(db, Date.now(), (k) => (k === 'avatar' ? 'data:image/jpeg;base64,BBBB' : big), [])
    expect(p.page.recent).toEqual([])
    expect(p.page.activity.days).toEqual([])
    expect(p.page.showcase).toEqual([])
    expect(p.page.stores).toEqual([])
    expect(JSON.stringify(p).length).toBeLessThanOrEqual(900 * 1024)
    expect(p.backgroundUrl).toBeNull()
    expect(p.banner.kind).toBe('file')
    expect(p.avatarUrl).toBe('data:image/jpeg;base64,BBBB')
  })

  it('música, cinco, estante, géneros e marcos só seguem com a secção ligada', () => {
    const db = openDatabase(':memory:')
    const c = { song: { title: 'A', artist: 'B', cover: null, uri: null }, topFive: { title: 'x', items: ['y'] }, shelf: [1] }
    repo.setSyncState(db, 'profile_custom', JSON.stringify({ ...c, optIn: ['som'] }))
    const p = buildFriendPage(db, Date.now(), () => null, [])
    expect(p.custom).toMatchObject({ song: c.song, topFive: { title: '', items: [] }, shelf: [] })
    expect(p.page).toMatchObject({ genres: [], timeline: [] })
  })

  it('géneros e marcos de um amigo passam pela limpeza', () => {
    const page = cleanFriendPage({ page: {
      genres: [{ key: 'rpg', pct: 400 }, { key: 'toString', pct: 1 }],
      timeline: [{ kind: 'first', at: 5, gameName: 'Hades', n: 1 }, { kind: 'mau', at: 5 }, { kind: 'count', at: 'x' }]
    } })!.page
    expect(page.genres).toEqual([{ key: 'rpg', pct: 100 }])
    expect(page.timeline).toEqual([{ kind: 'first', at: 5, gameName: 'Hades', n: 1 }])
  })
})
