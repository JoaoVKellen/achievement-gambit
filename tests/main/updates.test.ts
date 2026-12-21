import { describe, it, expect } from 'vitest'
import { shouldCheckForUpdates } from '../../src/main/updates'

describe('shouldCheckForUpdates', () => {
  const real = { owner: 'joao', repo: 'achievement-gambit' }
  it('só corre na app instalada com owner e repo reais', () => {
    expect(shouldCheckForUpdates({ isPackaged: true, ...real })).toBe(true)
  })
  it('não corre em desenvolvimento', () => {
    expect(shouldCheckForUpdates({ isPackaged: false, ...real })).toBe(false)
  })
  it('não corre com marcadores de posição ou vazios', () => {
    expect(shouldCheckForUpdates({ isPackaged: true, owner: 'OWNER', repo: 'REPO' })).toBe(false)
    expect(shouldCheckForUpdates({ isPackaged: true, owner: '', repo: 'x' })).toBe(false)
    expect(shouldCheckForUpdates({ isPackaged: true, owner: 'x', repo: '  ' })).toBe(false)
  })
})

describe('startUpdates', () => {
  async function setup() {
    const mod = await import('../../src/main/updates')
    const handlers: Record<string, (x: unknown) => void> = {}
    const u = {
      autoInstallOnAppQuit: false,
      checks: 0,
      installed: false,
      on(ev: string, cb: (x: unknown) => void) { handlers[ev] = cb },
      async checkForUpdates() { u.checks++ },
      quitAndInstall() { u.installed = true }
    }
    let tick: (() => void) | null = null
    let interval = 0
    const ready: string[] = []
    await mod.startUpdates(true, (v) => ready.push(v), () => undefined, async () => u as never, (fn, ms) => { tick = fn; interval = ms })
    return { mod, u, handlers, ready, tick: () => tick?.(), interval }
  }
  it('procura no arranque e de hora a hora, e instala ao fechar', async () => {
    const s = await setup()
    expect(s.u.checks).toBe(1)
    expect(s.interval).toBe(60 * 60 * 1000)
    expect(s.u.autoInstallOnAppQuit).toBe(true)
    s.tick()
    expect(s.u.checks).toBe(2)
  })
  it('avisa quando a versão nova está descarregada e reinicia a pedido', async () => {
    const s = await setup()
    s.handlers['update-downloaded']({ version: '0.3.0' })
    expect(s.ready).toEqual(['0.3.0'])
    expect(s.mod.updateReady()).toBe('0.3.0')
    s.tick()
    expect(s.u.checks).toBe(1) // já pronta: não volta a procurar
    s.mod.installUpdate()
    expect(s.u.installed).toBe(true)
  })
  it('em desenvolvimento não faz nada', async () => {
    const { startUpdates } = await import('../../src/main/updates')
    let loaded = false
    await startUpdates(false, () => undefined, () => undefined, async () => { loaded = true; return {} as never })
    expect(loaded).toBe(false)
  })
  it('a versão Portátil não descarrega nem instala nada sozinha', async () => {
    const { startUpdates } = await import('../../src/main/updates')
    let loaded = false
    await startUpdates(true, () => undefined, () => undefined, async () => { loaded = true; return {} as never }, () => undefined, true)
    expect(loaded).toBe(false)
  })
})

describe('estado da atualização', () => {
  it('avisa logo que encontra uma versão e mostra o progresso', async () => {
    const mod = await import('../../src/main/updates')
    mod.resetUpdatesForTests()
    const handlers: Record<string, (x: unknown) => void> = {}
    const u = { autoInstallOnAppQuit: false, on(ev: string, cb: (x: unknown) => void) { handlers[ev] = cb }, async checkForUpdates() {}, quitAndInstall() {} }
    const pings: string[] = []
    await mod.startUpdates(true, (v) => pings.push(v), () => undefined, async () => u as never, () => undefined)
    handlers['update-available']({ version: '0.5.0' })
    expect(pings).toEqual(['0.5.0'])
    handlers['download-progress']({ percent: 42.4 })
    handlers['download-progress']({ percent: 44 })
    expect(pings).toHaveLength(2) // só de 10 em 10%
    const s = mod.updateState()
    expect(s?.version).toBe('0.5.0')
    expect(s?.percent).toBe(44)
    expect(s?.ready).toBe(false)
  })
})

describe('Procurar atualizações (botão)', () => {
  async function setup(opts: { available?: string } = {}) {
    const mod = await import('../../src/main/updates')
    mod.resetUpdatesForTests()
    const handlers: Record<string, (x: unknown) => void> = {}
    const u = {
      autoInstallOnAppQuit: false,
      checks: 0,
      installs: 0,
      on(ev: string, cb: (x: unknown) => void) { handlers[ev] = cb },
      async checkForUpdates() {
        u.checks++
        if (opts.available) {
          handlers['update-available']({ version: opts.available })
          return { isUpdateAvailable: true, updateInfo: { version: opts.available } }
        }
        return { isUpdateAvailable: false, updateInfo: { version: '0.5.0' } }
      },
      quitAndInstall() { u.installs++ }
    }
    await mod.startUpdates(true, () => undefined, () => undefined, async () => u as never, () => undefined)
    return { mod, u, handlers }
  }

  it('sem versão nova diz que já está atualizada', async () => {
    const s = await setup()
    expect(await s.mod.checkNow(false)).toEqual({ status: 'latest' })
    expect(s.u.checks).toBe(2)
    // um download que chegue depois não instala sozinho
    s.handlers['update-downloaded']({ version: '0.6.0' })
    expect(s.u.installs).toBe(0)
  })

  it('com versão nova descarrega e instala logo que acaba', async () => {
    const s = await setup({ available: '0.6.0' })
    expect(await s.mod.checkNow(false)).toEqual({ status: 'downloading', version: '0.6.0' })
    expect(s.u.installs).toBe(0)
    s.handlers['update-downloaded']({ version: '0.6.0' })
    expect(s.u.installs).toBe(1)
  })

  it('com a versão já descarregada instala agora', async () => {
    const s = await setup()
    s.handlers['update-downloaded']({ version: '0.6.0' })
    expect(s.u.installs).toBe(0)
    expect(await s.mod.checkNow(false)).toEqual({ status: 'installing', version: '0.6.0' })
    expect(s.u.installs).toBe(1)
  })

  it('release ainda sem latest.yml: diz que há uma versão a ser publicada', async () => {
    const s0 = await import('../../src/main/updates')
    expect(s0.publishing(new Error('Cannot find latest.yml in the latest release artifacts (https://github.com/x/y/releases/download/v0.8.1/latest.yml): HttpError: 404'))).toBe(true)
    expect(s0.publishing(new Error('net::ERR_INTERNET_DISCONNECTED'))).toBe(false)
  })

  it('na versão Portátil e em desenvolvimento não procura', async () => {
    const s = await setup()
    expect(await s.mod.checkNow(true)).toEqual({ status: 'unavailable', reason: 'portable' })
    s.mod.resetUpdatesForTests()
    expect(await s.mod.checkNow(false)).toEqual({ status: 'unavailable', reason: 'dev' })
    expect(s.mod.isPortable({ PORTABLE_EXECUTABLE_FILE: 'C:\\x\\AG.exe' })).toBe(true)
    expect(s.mod.isPortable({})).toBe(false)
  })

  it('erro de rede devolve erro', async () => {
    const s = await setup()
    s.u.checkForUpdates = async () => { throw new Error('offline') }
    expect(await s.mod.checkNow(false, () => undefined)).toEqual({ status: 'error' })
  })
})

describe('arranque do electron-updater', () => {
  const fake = { checkForUpdates: async () => null }
  it('encontra o autoUpdater no import de um módulo CommonJS (em default) ou direto', async () => {
    const { pickAutoUpdater } = await import('../../src/main/updates')
    expect(pickAutoUpdater({ default: { autoUpdater: fake } })).toBe(fake)
    expect(pickAutoUpdater({ autoUpdater: fake, default: {} })).toBe(fake)
    expect(() => pickAutoUpdater({ default: {} })).toThrow()
    expect(() => pickAutoUpdater(null)).toThrow()
  })

  it('na app instalada, se o atualizador não arrancar o botão diz erro (não "desenvolvimento")', async () => {
    const mod = await import('../../src/main/updates')
    mod.resetUpdatesForTests()
    await mod.startUpdates(true, () => undefined, () => undefined, async () => { throw new Error('sem módulo') }, () => undefined)
    expect(await mod.checkNow(false, () => undefined)).toEqual({ status: 'error' })
  })
})
