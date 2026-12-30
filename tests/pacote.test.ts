import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..')
const files = (dir: string): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : /\.tsx?$/.test(f.name) ? [`${dir}/${f.name}`] : []))

describe('o que vai no instalador', () => {
  // o electron-builder mete lá dentro tudo o que está em dependencies; a interface já vai preparada pelo Vite,
  // por isso as letras e o React em dependencies iam duas vezes (28 MB)
  it('dependencies só tem o que o processo principal usa', () => {
    const code = [...files('src/main'), ...files('src/preload')].map((f) => readFileSync(join(root, f), 'utf8')).join('\n')
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> }
    const unused = Object.keys(pkg.dependencies).filter((d) => !new RegExp(`['"]${d}(/[^'"]*)?['"]`).test(code))
    expect(unused).toEqual([])
  })

  it('as licenças das letras e do React continuam a ir com a app', () => {
    const builder = readFileSync(join(root, 'electron-builder.yml'), 'utf8')
    expect(builder).toMatch(/from: node_modules\/@fontsource\r?\n\s+to: licencas\/letras/)
    expect(builder).toMatch(/from: node_modules\/react\/LICENSE/)
  })
})
