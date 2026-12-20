import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createWinRegistry, parseRegExport } from '../../src/main/platform/winRegistry'

const fixtureBytes = readFileSync(join(__dirname, '../fixtures/reg-gog.reg'))
const fixtureText = fixtureBytes.toString('utf16le')
const ROOT = 'HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\GOG.com\\Games'

describe('parseRegExport', () => {
  const sections = parseRegExport(fixtureText)
  const v = sections.get(`${ROOT}\\1207664663`)!

  it('lê secções e strings com acentos, escapes e vazios', () => {
    expect(v.gameName).toBe('The Witcher 3')
    expect(v.path).toBe('C:\\GOG Games\\Pokémon Ação')
    expect(v.quote).toBe('diz "olá"')
    expect(v.dependsOn).toBe('')
    expect(v['']).toBe('The Witcher 3 (default)')
  })

  it('converte dword, qword, expand_sz, multi_sz e binário', () => {
    expect(v.ver).toBe('1')
    expect(v.count).toBe('10')
    expect(v.big).toBe('9223372036854775807')
    expect(v.expand).toBe('%ProgramFiles%\\GOG')
    expect(v.multi).toBe('um\ndois')
    expect(v.bin).toBe('deadbeef')
  })

  it('ignora linhas malformadas sem lançar', () => {
    expect(() => parseRegExport('[HKEY_X\\A]\r\n"oops\r\n=\r\nlixo')).not.toThrow()
    expect(sections.size).toBe(4)
  })
})

describe('createWinRegistry', () => {
  const makeExec =
    (calls: Array<[string, string[]]> = []) =>
    async (file: string, args: string[]) => {
      calls.push([file, args])
      writeFileSync(args[2], fixtureBytes)
      return ''
    }

  it('values usa reg export sem shell, com ficheiro temporário', async () => {
    const calls: Array<[string, string[]]> = []
    const reg = createWinRegistry(makeExec(calls))
    const v = await reg.values('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\1207664663')
    expect(v.path).toBe('C:\\GOG Games\\Pokémon Ação')
    expect(calls[0][0]).toBe('reg.exe')
    expect(calls[0][1][0]).toBe('export')
    expect(calls[0][1][1]).toBe('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games\\1207664663')
    expect(calls[0][1]).toContain('/y')
  })

  it('subkeys com alias HKLM encontra filhos diretos em secções de raiz longa', async () => {
    const reg = createWinRegistry(makeExec())
    expect(await reg.subkeys('HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games')).toEqual([
      '1207664663',
      '1495134320'
    ])
    expect(await reg.subkeys('hklm\\software\\wow6432node\\gog.com\\games\\1495134320')).toEqual(['Sub'])
  })

  it('chave inexistente devolve {} e [] sem lançar', async () => {
    const reg = createWinRegistry(async () => {
      throw new Error('exit 1')
    })
    expect(await reg.values('HKLM\\Nope')).toEqual({})
    expect(await reg.subkeys('HKLM\\Nope')).toEqual([])
  })
})
