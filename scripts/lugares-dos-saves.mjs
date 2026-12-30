/**
 * Faz build/saves/lugares.json.gz a partir do manifesto do Ludusavi (MIT, https://github.com/mtkennerly/ludusavi-manifest),
 * só com os sítios dos saves em Windows e Linux. Correr antes de uma versão, para apanhar jogos novos:
 *   node scripts/lugares-dos-saves.mjs [manifest.yaml já descarregado]
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { load } from 'js-yaml'

const URL_ = 'https://raw.githubusercontent.com/mtkennerly/ludusavi-manifest/refs/heads/data/data/manifest.yaml'
const file = process.argv[2]
let text
if (file) text = readFileSync(file, 'utf8')
else {
  const r = await fetch(URL_)
  if (!r.ok) throw new Error(`O manifesto respondeu ${r.status}`)
  text = await r.text()
}
const games = []
for (const [name, g] of Object.entries(load(text))) {
  const places = []
  for (const [path, info] of Object.entries(g?.files ?? {})) {
    if (!info?.tags?.includes('save') || /(^|\/)\.\.(\/|$)/.test(path)) continue
    const when = (info.when ?? [{}]).filter((w) => !w.os || w.os === 'windows' || w.os === 'linux')
    if (when.length === 0) continue
    // "w:steam" = Windows, na Steam; vazio = qualquer
    places.push([path, [...new Set(when.map((w) => `${(w.os ?? '')[0] ?? ''}:${w.store ?? ''}`))]])
  }
  if (places.length === 0) continue
  const cloud = Object.entries(g.cloud ?? {}).filter(([, on]) => on).map(([s]) => s)
  games.push([name, g.steam?.id ?? 0, g.gog?.id ?? 0, g.id?.steamExtra ?? [], g.id?.gogExtra ?? [], cloud, places])
}
if (games.length < 10_000) throw new Error(`Só ${games.length} jogos: o manifesto mudou de forma?`)
const out = gzipSync(JSON.stringify(games), { level: 9 })
writeFileSync(new URL('../build/saves/lugares.json.gz', import.meta.url), out)
console.log(`${games.length} jogos, ${Math.round(out.length / 1024)} KB`)
