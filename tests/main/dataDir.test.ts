import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { dropOldDownloads, openDataDir } from '../../src/main/dataDir'

let base: string
beforeEach(() => { base = mkdtempSync(join(tmpdir(), 'ourox-dados-')) })
afterEach(() => rmSync(base, { recursive: true, force: true }))

const old = (): string => join(base, 'achievement-gambit')
const now = (): string => join(base, 'Ourox')
function oldInstall(): void {
  mkdirSync(join(old(), 'capas'), { recursive: true })
  for (const end of ['', '-wal', '-shm']) writeFileSync(join(old(), `gambit.db${end}`), `db${end}`)
  writeFileSync(join(old(), 'Local State'), 'chave')
  writeFileSync(join(old(), 'capas', '1.png'), 'capa')
}
const fail = (): never => { throw new Error('EBUSY') }

describe('pasta dos dados com o nome novo', () => {
  it('leva tudo o que está na antiga, com a base de dados e o que ainda está no -wal', () => {
    oldInstall()
    expect(openDataDir(base)).toEqual({ dir: now(), db: join(now(), 'ourox.db'), problem: null })
    expect(existsSync(old())).toBe(false)
    expect(readdirSync(now()).sort()).toEqual(['Local State', 'capas', 'ourox.db', 'ourox.db-shm', 'ourox.db-wal'])
    expect(readFileSync(join(now(), 'ourox.db-wal'), 'utf8')).toBe('db-wal')
    // da segunda vez já não há nada a fazer
    expect(openDataDir(base, { rename: fail }).problem).toBeNull()
  })

  it('numa instalação nova usa logo a pasta nova', () => {
    expect(openDataDir(base)).toEqual({ dir: now(), db: join(now(), 'ourox.db'), problem: null })
  })

  it('uma pasta nova vazia não impede a mudança; com ficheiros, fica tudo onde estava', () => {
    oldInstall()
    mkdirSync(now())
    expect(openDataDir(base).dir).toBe(now())
    rmSync(now(), { recursive: true })
    oldInstall()
    mkdirSync(now())
    writeFileSync(join(now(), 'outra-coisa'), '')
    const place = openDataDir(base)
    expect(place).toMatchObject({ dir: old(), db: join(old(), 'gambit.db') })
    expect(place.problem).toContain('outros ficheiros')
  })

  it('se a pasta não puder mudar de nome, a app continua na antiga e tenta outra vez ao abrir', () => {
    oldInstall()
    expect(openDataDir(base, { rename: fail })).toEqual({ dir: old(), db: join(old(), 'gambit.db'), problem: 'EBUSY' })
    expect(openDataDir(base).dir).toBe(now())
  })

  it('se a base de dados falhar a meio, volta tudo ao nome antigo', () => {
    oldInstall()
    const rename = (from: string, to: string): void => { if (from.endsWith('gambit.db')) fail(); renameSync(from, to) }
    expect(openDataDir(base, { rename })).toEqual({ dir: now(), db: join(now(), 'gambit.db'), problem: 'EBUSY' })
    expect(readdirSync(now()).filter((f) => f.includes('.db')).sort()).toEqual(['gambit.db', 'gambit.db-shm', 'gambit.db-wal'])
  })

  it('uma mudança interrompida entre o -wal e a base de dados acaba na vez seguinte', () => {
    oldInstall()
    renameSync(old(), now())
    renameSync(join(now(), 'gambit.db-wal'), join(now(), 'ourox.db-wal'))
    expect(openDataDir(base).db).toBe(join(now(), 'ourox.db'))
    expect(readFileSync(join(now(), 'ourox.db-wal'), 'utf8')).toBe('db-wal')
  })

  it('com as duas pastas cheias fica a nova e a antiga não se toca', () => {
    oldInstall()
    mkdirSync(now())
    writeFileSync(join(now(), 'ourox.db'), 'nova')
    expect(openDataDir(base).dir).toBe(now())
    expect(existsSync(join(old(), 'gambit.db'))).toBe(true)
  })

  it('apaga só os instaladores guardados com o nome antigo', async () => {
    mkdirSync(join(base, 'achievement-gambit-updater', 'pending'), { recursive: true })
    mkdirSync(join(base, 'ourox-updater'))
    await dropOldDownloads({ LOCALAPPDATA: base }, '/ninguem')
    expect(readdirSync(base)).toEqual(['ourox-updater'])
  })

  it.skipIf(process.platform === 'win32')('em Linux não mexe na pasta de uma app antiga aberta', () => {
    oldInstall()
    symlinkSync(`deck-${process.pid}`, join(old(), 'SingletonLock'))
    expect(openDataDir(base).dir).toBe(old())
    rmSync(join(old(), 'SingletonLock'))
    // ficou de uma app que já morreu
    symlinkSync('deck-99999999', join(old(), 'SingletonLock'))
    expect(openDataDir(base).dir).toBe(now())
  })
})
