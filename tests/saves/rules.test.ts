import { describe, it, expect } from 'vitest'
import { compare, expandVars, isForbidden, parseIni, parseSave, satisfied, type Parsed } from '../../src/main/saves/rules'

const env = { USERPROFILE: 'C:\\Users\\joao', APPDATA: 'C:\\Users\\joao\\AppData\\Roaming', LOCALAPPDATA: 'C:\\Users\\joao\\AppData\\Local', PROGRAMDATA: 'C:\\ProgramData' }

describe('regras de save', () => {
  it('lê INI com secções e ignora comentários', () => {
    expect(parseIni('; nota\ntop=1\n[Stats]\nKills = 120\n# x\n[Flags]\nEnding=true')).toEqual({ '': { top: '1' }, Stats: { Kills: '120' }, Flags: { Ending: 'true' } })
  })

  it('compara números, texto, listas e existência', () => {
    expect(compare('120', '>=', 100)).toBe(true)
    expect(compare(99, '>=', 100)).toBe(false)
    expect(compare('Hard', '==', 'hard')).toBe(true)
    expect(compare(true, '==', 1)).toBe(true)
    expect(compare([1, 2, 3], 'count>=', 3)).toBe(true)
    expect(compare({ a: 1 }, 'count>=', 2)).toBe(false)
    expect(compare(['boss_1', 'boss_2'], 'contains', 'boss_2')).toBe(true)
    expect(compare('', 'exists', undefined)).toBe(false)
    expect(compare(undefined, '==', 0)).toBe(false)
    expect(compare('abc', '>', 1)).toBe(false)
  })

  it('confirma com JSON (caminho com pontos e índices), INI e expressões regulares', () => {
    const json = parseSave('json', JSON.stringify({ story: { chapter: 4 }, relics: [1, 2, 3], bosses: [{ id: 'dragon', dead: true }] })) as Parsed
    expect(satisfied(json, { key: 'story.chapter', op: '>=', value: 4 })).toBe(true)
    expect(satisfied(json, { key: 'bosses.0.dead', op: '==', value: true })).toBe(true)
    expect(satisfied(json, [{ key: 'story.chapter', op: '>=', value: 4 }, { key: 'relics', op: 'count>=', value: 50 }])).toBe(false)
    const ini = parseSave('ini', '[Progress]\nChapter=7') as Parsed
    expect(satisfied(ini, { key: 'Progress.Chapter', op: '>=', value: 5 })).toBe(true)
    const text = parseSave('text', 'gold=1500\nending_seen') as Parsed
    expect(satisfied(text, { regex: 'ending_seen' })).toBe(true)
    expect(satisfied(text, { regex: 'gold=(\\d+)', op: '>=', value: 1000 })).toBe(true)
    expect(satisfied(text, { regex: 'gold=(\\d+)', op: '>=', value: 2000 })).toBe(false)
    expect(satisfied(text, [])).toBe(false)
  })

  it('JSON inválido não é lido', () => {
    expect(parseSave('json', '{nope')).toBeNull()
  })

  it('nunca lê pastas ou ficheiros de cracks e emuladores da Steam', () => {
    for (const p of [
      'C:\\Users\\Public\\Documents\\Steam\\CODEX\\1234\\achievements.ini',
      'C:\\Users\\joao\\AppData\\Roaming\\Goldberg SteamEmu Saves\\x.json',
      'C:\\Users\\joao\\AppData\\Roaming\\GSE Saves\\1\\achievements.json',
      'D:\\Jogos\\X\\steam_settings\\achievements.json',
      'D:\\Jogos\\X\\steam_emu.ini',
      'D:\\Jogos\\X\\steam_api64.ini',
      'C:\\ProgramData\\Steam\\RLD!\\1\\stats.ini'.replace('RLD!', 'RUNE')
    ]) expect(isForbidden(p)).toBe(true)
    expect(isForbidden('C:\\Users\\joao\\Saved Games\\Jogo\\save1.json')).toBe(false)
  })

  it('troca as variáveis do Windows e a pasta de instalação', () => {
    expect(expandVars('%APPDATA%\\Jogo\\save.json', env, null)).toBe('C:\\Users\\joao\\AppData\\Roaming\\Jogo\\save.json')
    expect(expandVars('%DOCUMENTS%\\My Games\\X', env, null)).toBe('C:\\Users\\joao\\Documents\\My Games\\X')
    expect(expandVars('%SAVEDGAMES%\\X', env, null)).toBe('C:\\Users\\joao\\Saved Games\\X')
    expect(expandVars('{installDir}\\saves\\a.sav', env, 'D:\\Jogos\\X')).toBe('D:\\Jogos\\X\\saves\\a.sav')
    expect(expandVars('{installDir}\\saves\\a.sav', env, null)).toBeNull()
    expect(expandVars('%NAOEXISTE%\\a', env, null)).toBeNull()
  })
})
