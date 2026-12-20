import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { detectSteamId } from '../../src/main/steam/account'
import { fakeFs } from '../platform/fakes'

const VDF = readFileSync('tests/fixtures/steam/loginusers.vdf', 'utf8')
const P = 'C:\\Steam'
const F = 'C:\\Steam\\config\\loginusers.vdf'

describe('detectSteamId', () => {
  it('devolve o utilizador com MostRecent 1', async () => {
    expect(await detectSteamId(fakeFs({ [F]: VDF }), P)).toBe('76561198000000002')
  })
  it('usa o único utilizador se nenhum for MostRecent', async () => {
    const one = '"users"\n{\n"76561198000000009"\n{\n"MostRecent" "0"\n}\n}'
    expect(await detectSteamId(fakeFs({ [F]: one }), P)).toBe('76561198000000009')
  })
  it('null com vários utilizadores sem MostRecent', async () => {
    const two = '"users"\n{\n"1"\n{\n"MostRecent" "0"\n}\n"2"\n{\n"MostRecent" "0"\n}\n}'
    expect(await detectSteamId(fakeFs({ [F]: two }), P)).toBeNull()
  })
  it('null se o ficheiro não existe', async () => {
    expect(await detectSteamId(fakeFs({}), P)).toBeNull()
  })
  it('null se o ficheiro é inválido', async () => {
    expect(await detectSteamId(fakeFs({ [F]: '"users"\n{\n' }), P)).toBeNull()
    expect(await detectSteamId(fakeFs({ [F]: '"outro"\n{\n}' }), P)).toBeNull()
  })
})
