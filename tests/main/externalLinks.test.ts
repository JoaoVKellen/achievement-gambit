import { describe, it, expect } from 'vitest'
import { isAllowedExternal, isOwnPage } from '../../src/main/externalLinks'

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

describe('isOwnPage', () => {
  const index = 'file:///C:/Program%20Files/Achievement%20Gambit/resources/app.asar/out/renderer/index.html'
  it('aceita só o index.html da app no instalado', () => {
    expect(isOwnPage(index, undefined, index)).toBe(true)
    expect(isOwnPage(index + '?overlay=1#x', undefined, index)).toBe(true)
    expect(isOwnPage('file:///c:/program%20files/achievement%20gambit/resources/app.asar/out/renderer/index.html', undefined, index)).toBe(true)
  })
  it('recusa outros ficheiros, como um ficheiro largado na janela', () => {
    expect(isOwnPage('file:///C:/Users/joao/Downloads/pagina.html', undefined, index)).toBe(false)
    expect(isOwnPage('file:///C:/Program%20Files/Achievement%20Gambit/resources/app.asar/out/renderer/outra.html', undefined, index)).toBe(false)
    expect(isOwnPage('https://evil.com/', undefined, index)).toBe(false)
    expect(isOwnPage('não é url', undefined, index)).toBe(false)
  })
  it('em desenvolvimento aceita a origem do Vite', () => {
    expect(isOwnPage('http://localhost:5173/?overlay=1', 'http://localhost:5173', index)).toBe(true)
    expect(isOwnPage('http://localhost:5174/', 'http://localhost:5173', index)).toBe(false)
    expect(isOwnPage(index, 'http://localhost:5173', index)).toBe(false)
  })
})
