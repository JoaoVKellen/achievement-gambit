import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const root = join(__dirname, 'src/movel')

/** Escreve o sw.js com a lista do que a app precisa para abrir sem rede. Das letras, só a latina; as outras e os fundos guardam-se ao usar. */
function serviceWorker(): Plugin {
  return {
    name: 'ourox-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => !/\.woff2?$/.test(f) || /inter-latin-\d+-normal.*\.woff2$/.test(f)).filter((f) => f !== 'index.html' && !f.endsWith('.webp'))
      const files = ['/', '/manifest.webmanifest', '/icone-192.png', ...built.map((f) => `/${f}`)].sort()
      const template = readFileSync(join(root, 'sw.js'), 'utf8')
      const index = bundle['index.html']
      const version = createHash('sha256').update(template + files.join() + (index?.type === 'asset' ? String(index.source) : '')).digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)) })
    }
  }
}

/** A app do telemóvel (src/movel), servida pelo Worker em server/publico. */
export default defineConfig({
  root,
  base: '/',
  plugins: [react(), serviceWorker()],
  build: { outDir: join(__dirname, 'server/publico'), emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 }
})
