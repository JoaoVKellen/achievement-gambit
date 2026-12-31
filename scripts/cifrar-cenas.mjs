// Cifra as cenas do cartão com código para o servidor de perfis (server/cifra.ts).
//   node scripts/cifrar-cenas.mjs <pasta com cenas.json e os vídeos> <chave pública>
// A chave pública está em https://ourox.jgvkrs.workers.dev/v1/cenas/chave. A pasta de origem nunca vem para o repositório.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'

// os ficheiros do projeto importam-se uns aos outros sem ".ts"
registerHooks({
  resolve(name, ctx, next) {
    try {
      return next(name, ctx)
    } catch (e) {
      if (!name.startsWith('.')) throw e
      return next(`${name}.ts`, ctx)
    }
  }
})
const { sealScenes } = await import('../server/cifra.ts')

const [from, key] = process.argv.slice(2)
if (!from || !key) throw new Error('Uso: node scripts/cifrar-cenas.mjs <pasta> <chave pública>')
const list = JSON.parse(readFileSync(join(from, 'cenas.json'), 'utf8'))
const names = ['cenas.json', ...new Set(list.flatMap((c) => Object.values(c.partes)))]
const sealed = await sealScenes(key, Object.fromEntries(names.map((n) => [n, new Uint8Array(readFileSync(join(from, n)))])))
const to = join(import.meta.dirname, '../server/cenas')
mkdirSync(to, { recursive: true })
for (const f of readdirSync(to)) if (f === 'chave.txt' || f.endsWith('.cifra')) rmSync(join(to, f))
for (const [name, data] of Object.entries(sealed)) writeFileSync(join(to, name), data)
console.log(`${names.length} ficheiros cifrados em server/cenas`)
