import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createWinRegistry, parseRegQuery } from '../../src/main/platform/winRegistry'

const fixture = readFileSync(join(__dirname, '../fixtures/reg-gog.txt'), 'utf8')

describe('parseRegQuery', () => {
  it('lê valores REG_SZ preservando espaços e converte REG_DWORD para decimal', () => {
    const v = parseRegQuery(fixture)
    expect(v.gameName).toBe('The Witcher 3')
    expect(v.path).toBe('C:\\GOG Games\\The Witcher 3')
    expect(v.exe).toBe('C:\\GOG Games\\The Witcher 3\\bin\\x64\\witcher3.exe')
    expect(v.gameID).toBe('1207664663')
    expect(v.ver).toBe('1')
    expect(v.dependsOn).toBe('')
  })

  it('ignora linhas de cabeçalho e subchaves', () => {
    expect(parseRegQuery('\r\nHKEY_X\\A\r\nHKEY_X\\A\\Sub\r\n')).toEqual({})
  })
})

describe('createWinRegistry', () => {
  it('values chama reg query sem shell e faz parse', async () => {
    const calls: Array<[string, string[]]> = []
    const reg = createWinRegistry(async (file, args) => {
      calls.push([file, args])
      return fixture
    })
    const v = await reg.values('HKLM\\SOFTWARE\\GOG.com\\Games\\1')
    expect(v.gameID).toBe('1207664663')
    expect(calls[0]).toEqual(['reg.exe', ['query', 'HKLM\\SOFTWARE\\GOG.com\\Games\\1']])
  })

  it('subkeys devolve o último segmento das linhas que começam pelo caminho', async () => {
    const path = 'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games'
    const out = `\r\n${path}\r\n${path}\\1207664663\r\n${path}\\1495134320\r\n    other    REG_SZ    x\r\n`
    const reg = createWinRegistry(async () => out)
    expect(await reg.subkeys(path)).toEqual(['1207664663', '1495134320'])
  })

  it('chave inexistente (erro do exec) devolve {} e [] sem lançar', async () => {
    const reg = createWinRegistry(async () => {
      throw new Error('exit 1')
    })
    expect(await reg.values('HKLM\\Nope')).toEqual({})
    expect(await reg.subkeys('HKLM\\Nope')).toEqual([])
  })
})
