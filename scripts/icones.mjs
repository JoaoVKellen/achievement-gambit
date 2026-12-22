// Desenha os ícones da app em cada material: node scripts/icones.mjs <pasta de saída>
// Precisa do Playwright. Cria <nome>-<tamanho>.png; os .ico e .webp fazem-se depois a partir deles.
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')

/** nome: [claro, escuro, fundo] do degradé dos chifres */
const MATERIALS = {
  bronze: ['#E3A06E', '#8C5230', '#1E1916'], prata: ['#F2F4F8', '#8E97A6', '#1C2026'], safira: ['#9CCBFF', '#2A62C9', '#0D1630'], obsidiana: ['#5A5563', '#16141A', '#C9C4CF'],
  'tema-sempre': ['#A9BEFF', '#3D63D6', '#1A1C22'], 'tema-ouro': ['#FFE08A', '#D9992B', '#191713'], 'tema-coral': ['#FFB59C', '#E2552F', '#2A1712'], 'tema-rosa': ['#FF9BDD', '#E0359F', '#170F2B'],
  'tema-violeta': ['#D3C2FF', '#7A4FE0', '#1A1330'], 'tema-azul': ['#A9CBFF', '#2F6FDB', '#0F1A30'], 'tema-agua': ['#9DF2E6', '#1FA596', '#06262F'], 'tema-verde': ['#B4FBC5', '#2FB457', '#0A130D']
}
/** até 32 px o símbolo é maior e o intervalo mais largo, como no ícone de ouro */
const svg = ([a, b, f], size) => {
  const small = size <= 32
  const gap = small ? 236 : 198
  const inner = size <= 16 ? 132 : 152
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs><mask id="m"><circle cx="512" cy="262" r="288" fill="#fff"/><circle cx="512" cy="${inner}" r="278" fill="#000"/><circle cx="512" cy="676" r="${gap}" fill="#000"/></mask><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="200" y1="120" x2="824" y2="860"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1024" height="1024" rx="228" fill="${f}"/><g transform="${small ? 'translate(512 512) scale(1.2) translate(-512 -520)' : ''}"><rect width="1024" height="1024" fill="url(#g)" mask="url(#m)"/><circle cx="512" cy="676" r="170" fill="url(#g)"/></g></svg>`
}
const out = process.argv[2]
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, colors] of Object.entries(MATERIALS)) {
  for (const size of [16, 24, 32, 48, 64, 128, 256]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<body style="margin:0">${svg(colors, size).replace('<svg ', '<svg style="display:block" ')}</body>`)
    writeFileSync(join(out, `${name}-${size}.png`), await page.screenshot({ omitBackground: true }))
  }
}
await browser.close()
