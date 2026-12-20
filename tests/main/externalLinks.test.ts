import { describe, it, expect } from 'vitest'
import { isAllowedExternal } from '../../src/main/externalLinks'

describe('isAllowedExternal', () => {
  it('aceita os sites da Steam e o SteamDB por https', () => {
    expect(isAllowedExternal('https://steamcommunity.com/dev/apikey')).toBe(true)
    expect(isAllowedExternal('https://store.steampowered.com/app/570')).toBe(true)
    expect(isAllowedExternal('https://steamdb.info/app/570/')).toBe(true)
  })
  it('rejeita sósias, subdomínios, http e outros protocolos', () => {
    expect(isAllowedExternal('https://steamdb.info.evil.com/app/570/')).toBe(false)
    expect(isAllowedExternal('https://evilsteamdb.info/app/570/')).toBe(false)
    expect(isAllowedExternal('https://steamdb.info@evil.com/')).toBe(false)
    expect(isAllowedExternal('https://www.steamdb.info/app/570/')).toBe(false)
    expect(isAllowedExternal('http://steamdb.info/app/570/')).toBe(false)
    expect(isAllowedExternal('file:///C:/x')).toBe(false)
    expect(isAllowedExternal('javascript:alert(1)')).toBe(false)
    expect(isAllowedExternal('não é um url')).toBe(false)
  })
})
