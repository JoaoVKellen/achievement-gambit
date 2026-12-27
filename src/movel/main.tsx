import '@fontsource/inter/400.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@fontsource/inter/800.css'
import './style.css'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { claimLink, fetchSnapshot } from './link'
import { createSession, indexedVault } from './session'
import { isApple } from './Pair'

const phone = !isApple() ? 'Android' : /iPhone|iPod/.test(navigator.userAgent) ? 'iPhone' : 'iPad'
const http: typeof fetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(30_000) })
const session = createSession({ vault: indexedVault(), claim: (code) => claimLink(code, http), fetch: (link, etag) => fetchSnapshot(link, etag, http, phone) })

const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
createRoot(document.getElementById('root')!).render(<App session={session} installed={installed} />)
void session.start()
// pede ao navegador que não apague os dados guardados quando faltar espaço
if (installed) void navigator.storage?.persist?.().catch(() => undefined)
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(() => undefined)
