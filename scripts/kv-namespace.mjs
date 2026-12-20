// Garante o espaço KV "perfis-gambit-PERFIS" na conta da Cloudflare e escreve o id no wrangler.toml.
// Corre no workflow "Servidor de perfis", com CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID.
import { readFileSync, writeFileSync } from 'node:fs'

const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = process.env
if (!token || !account) throw new Error('Faltam os segredos CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID')
const TITLE = 'perfis-gambit-PERFIS'
const base = `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces`
const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }

const list = await (await fetch(`${base}?per_page=100`, { headers })).json()
if (!list.success) throw new Error(`Cloudflare: ${JSON.stringify(list.errors)}`)
let id = list.result.find((n) => n.title === TITLE)?.id
if (!id) {
  const made = await (await fetch(base, { method: 'POST', headers, body: JSON.stringify({ title: TITLE }) })).json()
  if (!made.success) throw new Error(`Cloudflare: ${JSON.stringify(made.errors)}`)
  id = made.result.id
}
const toml = 'server/wrangler.toml'
writeFileSync(toml, readFileSync(toml, 'utf8').replace('id = "POR_CRIAR"', `id = "${id}"`))
console.log(`Espaço KV: ${id}`)
