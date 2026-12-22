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

  // mudar qualquer um destes deixa quem já tem a app sem dados ou sem atualizações
  it('a identidade de quem já tem a app instalada não muda', () => {
    expect(builder).toMatch(/^appId: pt\.gambit\.app$/m)
    expect(builder).toMatch(/^ {2}executableName: Achievement Gambit$/m)
    expect(pkg['name']).toBe('achievement-gambit')
    expect(pkg['productName']).toBeUndefined()
    expect(`${UPDATE_OWNER}/${UPDATE_REPO}`).toBe('JoaoVKellen/achievement-gambit')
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
