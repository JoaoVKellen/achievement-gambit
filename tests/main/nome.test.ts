import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/main/db/database'
import { UPDATE_OWNER, UPDATE_REPO } from '../../src/main/updates'

const builder = readFileSync('electron-builder.yml', 'utf8')
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, unknown>

describe('a app chama-se Ourox', () => {
  it('o instalador e os atalhos têm o nome novo', () => {
    expect(builder).toMatch(/^productName: Ourox$/m)
    expect(builder).toMatch(/^ {2}shortcutName: Ourox$/m)
    expect(builder).toContain('"Ourox Setup ${version}.${ext}"')
  })

  // sem isto, a atualização instalava uma segunda app ao lado da antiga e não achava as releases
  it('o que encontra quem já tem a app instalada não muda', () => {
    expect(builder).toMatch(/^ {2}guid: 17c56c8b-22cd-5fc5-ad52-640d09e2bf3a$/m)
    expect(builder).toMatch(/^ {2}include: build\/ourox\.nsh$/m)
    expect(builder).not.toContain('Achievement Gambit.exe')
    expect(pkg['name']).toBe('ourox')
    expect(pkg['productName']).toBeUndefined()
    expect(`${UPDATE_OWNER}/${UPDATE_REPO}`).toBe('JoaoVKellen/achievement-gambit')
  })

  it('as capas escolhidas à mão passam para o endereço novo', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ourox-'))
    const path = join(dir, 'ourox.db')
    try {
      const a = openDatabase(path)
      a.prepare("INSERT INTO games (name, cover_url) VALUES ('Hades', 'gambit-capa://capa/12.png?v=3')").run()
      a.close()
      const b = openDatabase(path)
      expect(b.prepare('SELECT cover_url FROM games').get()).toEqual({ cover_url: 'ourox-capa://capa/12.png?v=3' })
      b.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it('quem usava o título "Gambit Supremo" fica com "Ourox Supremo"', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ourox-'))
    const path = join(dir, 'gambit.db')
    try {
      const a = openDatabase(path)
      a.prepare("INSERT OR IGNORE INTO profile (id) VALUES (1)").run()
      a.prepare("UPDATE profile SET title = 'Gambit Supremo'").run()
      a.close()
      const b = openDatabase(path)
      expect(b.prepare('SELECT title FROM profile').get()).toEqual({ title: 'Ourox Supremo' })
      b.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
