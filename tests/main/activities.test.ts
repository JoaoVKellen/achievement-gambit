import { describe, it, expect, beforeEach } from 'vitest'
import { ActivityTracker, DONE_SHOW_MS, REFRESH_EVERY_MS, steamInstallProgress, type ActivityStart, type SteamManifestState } from '../../src/main/activities'

const base: ActivityStart = {
  gameId: 1, gameName: 'Hades', steamAppId: 1145360, coverUrl: null, platform: 'steam', platformGameId: '1145360', kind: 'install'
}

function manifest(p: Partial<SteamManifestState>): SteamManifestState {
  return { flags: 0, bytesToDownload: 0, bytesDownloaded: 0, bytesToStage: 0, bytesStaged: 0, ...p }
}

describe('steamInstallProgress', () => {
  it('sem manifesto: a abrir (à espera da confirmação na Steam)', () => {
    expect(steamInstallProgress(null).phase).toBe('a-abrir')
  })
  it('a descarregar: percentagem do download, nunca 100 antes de acabar', () => {
    expect(steamInstallProgress(manifest({ flags: 1026 | 1048576, bytesToDownload: 1000, bytesDownloaded: 250 }))).toEqual({
      phase: 'a-instalar', percent: 25, done: 250, total: 1000
    })
    expect(steamInstallProgress(manifest({ flags: 1026, bytesToDownload: 1000, bytesDownloaded: 1000 })).percent).toBe(99)
  })
  it('a aplicar (staging) usa os bytes do staging', () => {
    expect(steamInstallProgress(manifest({ flags: 2097152, bytesToStage: 200, bytesStaged: 50 })).percent).toBe(25)
  })
  it('sem tamanhos ainda: a instalar sem percentagem', () => {
    expect(steamInstallProgress(manifest({ flags: 1026 }))).toMatchObject({ phase: 'a-instalar', percent: null })
  })
  it('instalado só com FullyInstalled e nada a decorrer', () => {
    expect(steamInstallProgress(manifest({ flags: 4 })).phase).toBe('instalado')
    expect(steamInstallProgress(manifest({ flags: 4 | 1048576 })).phase).toBe('a-instalar')
  })
})

describe('ActivityTracker', () => {
  let now: number
  let manifestState: SteamManifestState | null
  let installed: boolean
  let refreshes: number
  let notified: number
  let status: 'waiting' | 'running' | null
  let t: ActivityTracker

  beforeEach(() => {
    now = 1_000_000
    manifestState = null
    installed = false
    refreshes = 0
    notified = 0
    status = null
    t = new ActivityTracker({
      now: () => now,
      readSteamManifest: async () => manifestState,
      refreshInstalled: async () => void refreshes++,
      isInstalled: () => installed,
      playStatus: () => status,
      onInstalled: () => void notified++
    })
  })

  it('instalação na Steam: a abrir → percentagem → instalado → sai do ecrã', async () => {
    t.start(base)
    expect(t.list()[0]).toMatchObject({ phase: 'a-abrir', kind: 'install', gameName: 'Hades' })
    manifestState = manifest({ flags: 1026, bytesToDownload: 4 * 1024 ** 3, bytesDownloaded: 1024 ** 3 })
    expect(await t.tick()).toBe(true)
    expect(t.list()[0]).toMatchObject({ phase: 'a-instalar', percent: 25 })
    manifestState = manifest({ flags: 4 })
    await t.tick()
    expect(t.list()[0].phase).toBe('instalado')
    expect(refreshes).toBe(1)
    expect(notified).toBe(1)
    now += DONE_SHOW_MS + 1
    await t.tick()
    expect(t.list()).toEqual([])
  })

  it('outras lojas: volta a ler os jogos instalados de 30 em 30 s até aparecer instalado', async () => {
    t.start({ ...base, platform: 'epic', platformGameId: 'abc', steamAppId: null })
    expect(t.list()[0].phase).toBe('a-instalar')
    await t.tick()
    expect(refreshes).toBe(0)
    now += REFRESH_EVERY_MS
    await t.tick()
    expect(refreshes).toBe(1)
    expect(t.list()[0].phase).toBe('a-instalar')
    installed = true
    now += REFRESH_EVERY_MS
    await t.tick()
    expect(t.list()[0].phase).toBe('instalado')
    expect(notified).toBe(1)
  })

  it('jogar: a iniciar → bom jogo quando o vigia vê o processo', async () => {
    t.start({ ...base, kind: 'play' })
    expect(t.list()[0].phase).toBe('a-iniciar')
    status = 'waiting'
    await t.tick()
    expect(t.list()[0].phase).toBe('a-iniciar')
    status = 'running'
    await t.tick()
    expect(t.list()[0].phase).toBe('a-jogar')
  })

  it('jogar: o vigia desiste → "o jogo não abriu"', async () => {
    t.start({ ...base, kind: 'play' })
    status = 'waiting'
    await t.tick()
    status = null
    await t.tick()
    expect(t.list()[0].phase).toBe('sem-sinal')
    // o aviso fica no ecrã: pede uma ação na loja
    now += 5 * 60 * 1000
    await t.tick()
    expect(t.list()[0].phase).toBe('sem-sinal')
  })

  it('jogar: depois do aviso, se o jogo acabar por abrir, passa a "Bom jogo!"', async () => {
    t.start({ ...base, kind: 'play' })
    status = 'waiting'
    await t.tick()
    status = null
    await t.tick()
    expect(t.list()[0].phase).toBe('sem-sinal')
    now += 60_000
    status = 'running'
    await t.tick()
    expect(t.list()[0].phase).toBe('a-jogar')
  })

  it('jogar sem vigia (sem pasta): só um "a iniciar" curto', async () => {
    t.start({ ...base, kind: 'play' })
    await t.tick()
    expect(t.list()).toHaveLength(1)
    now += 13_000
    await t.tick()
    expect(t.list()).toEqual([])
  })

  it('um pop-up por jogo, e fechar tira-o', () => {
    t.start(base)
    t.start({ ...base, kind: 'play' })
    expect(t.list()).toHaveLength(1)
    expect(t.list()[0].kind).toBe('play')
    t.dismiss(t.list()[0].id)
    expect(t.hasActive()).toBe(false)
  })

  it('erro a ler o manifesto não rebenta o tick', async () => {
    t = new ActivityTracker({
      now: () => now,
      readSteamManifest: async () => { throw new Error('x') },
      refreshInstalled: async () => undefined,
      isInstalled: () => false,
      playStatus: () => null,
      onInstalled: () => undefined
    })
    t.start(base)
    await expect(t.tick()).resolves.toBe(false)
    expect(t.list()[0].phase).toBe('a-abrir')
  })
})
