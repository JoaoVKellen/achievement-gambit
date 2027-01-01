// Temporário: a app inteira num Windows, com o rato do sistema. Nunca no main.
import { _electron } from 'playwright-core'
import koffi from 'koffi'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
const extra = process.argv.slice(2)
const u = koffi.load('user32.dll')
const setCur = u.func('bool __stdcall SetCursorPos(int x, int y)'), ev = u.func('void __stdcall mouse_event(uint32_t f, uint32_t x, uint32_t y, uint32_t d, uintptr_t e)')
const longOf = u.func('int32_t __stdcall GetWindowLongW(intptr_t h, int index)')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const dir = mkdtempSync(join(tmpdir(), 'ourox-'))
const app = await _electron.launch({ args: ['.', `--user-data-dir=${dir}`, ...extra], timeout: 60000 })
app.process().stdout.on('data', (d) => console.log('[app]', String(d).trim().slice(0, 300)))
app.process().stderr.on('data', (d) => console.log('[app!]', String(d).trim().slice(0, 300)))
const main = await app.firstWindow(); await sleep(8000)
console.log('extra', extra.join(' '), '| gpu', JSON.stringify(await app.evaluate(({ app: a }) => a.getGPUFeatureStatus())))
console.log(JSON.stringify(await app.evaluate(({ screen }) => screen.getAllDisplays().map((d) => [d.bounds, d.scaleFactor]))))
await main.evaluate(() => window.ourox.setPet({ pet: 'kitsu' }))
await sleep(5000)
const info = () => app.evaluate(({ BrowserWindow, screen }) => {
  const w = BrowserWindow.getAllWindows().find((x) => x.webContents.getURL().includes('pet=pet'))
  return w ? { b: w.getBounds(), vis: w.isVisible(), h: Number(w.getNativeWindowHandle().readBigUInt64LE()), s: screen.getPrimaryDisplay().scaleFactor, top: w.isAlwaysOnTop() } : null
})
let pi = null
for (let i = 0; i < 30 && !(pi = await info())?.vis; i++) await sleep(500)
console.log('pet', JSON.stringify(pi)); if (!pi) { await app.close(); process.exit(1) }
const page = app.windows().find((p) => p.url().includes('pet=pet'))
await page.evaluate(() => { window.__l = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'gotpointercapture']) window.addEventListener(k, (e) => window.__l.push(`${Math.round(performance.now())}:${k}`), true); let n = 0; window.addEventListener('pointermove', () => { n++; window.__m = n }, true) })
const go = (x, y) => setCur(Math.round(x * pi.s), Math.round(y * pi.s))
const size = 96
let bad = 0
async function attempt(name, hold) {
  await page.evaluate(() => { window.__l = []; window.__m = 0 })
  go(5, 5); await sleep(500)
  let i = await info(); const x = i.b.x + i.b.width / 2, y = i.b.y + i.b.height - 20 - size * 0.45
  go(x, y); await sleep(hold)
  const ex = longOf(i.h, -20) >>> 0
  ev(2, 0, 0, 0, 0); await sleep(80)
  for (let k = 1; k <= 20; k++) { go(x + ((500 - x) * k) / 20, y + ((220 - y) * k) / 20); await sleep(20) }
  await sleep(300); i = await info()
  const held = Math.abs(i.b.x + i.b.width / 2 - 500) < 40 && i.b.y < 340
  ev(4, 0, 0, 0, 0); await sleep(1800)
  if (!held) bad++
  console.log(held ? 'OK   ' : 'FALHA', name, hold, 'ex=0x' + ex.toString(16), JSON.stringify(i.b), held ? '' : JSON.stringify(await page.evaluate(() => [window.__l, window.__m])))
}
const key = u.func('void __stdcall keybd_event(uint8_t k, uint8_t s, uint32_t f, uintptr_t e)')
const combo = () => { for (const k of [0x11, 0x10, 0x47]) key(k, 0, 0, 0); for (const k of [0x47, 0x10, 0x11]) key(k, 0, 2, 0) }
const over = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((x) => x.webContents.getURL().includes('overlay=1') && x.isVisible()))
const only = process.env.PARTE
if (only !== 'lento') {
  await attempt('normal', 300); await attempt('normal', 40)
  combo(); await sleep(3000); console.log('overlay aberto', await over())
  await attempt('overlay aberto', 400); console.log('overlay aberto', await over())
  const ov = app.windows().find((p) => p.url().includes('overlay=1'))
  const at = await ov.evaluate(() => { const b = [...document.querySelectorAll('button')].map((x) => [x.getAttribute('aria-label') || x.textContent, x.getBoundingClientRect()]).find(([, r]) => r.width > 10 && r.top > 0 && r.top < 500); return b && [b[0], b[1].x - 8, b[1].y + b[1].height / 2] })
  console.log('carrego em', JSON.stringify(at)); if (at) { go(at[1], at[2]); await sleep(150); ev(2, 0, 0, 0, 0); await sleep(40); ev(4, 0, 0, 0, 0); await sleep(700) } console.log('depois do clique, overlay aberto', await over())
  await attempt('overlay aberto, já se carregou nele', 400); await attempt('overlay aberto, já se carregou nele', 60)
  console.log('overlay aberto', await over()); if (await over()) combo(); await sleep(1500)
  await attempt('overlay fechado outra vez', 300)
}
if (only !== 'overlay') {
  await page.evaluate(() => { window.__i = setInterval(() => { const e = performance.now() + 220; while (performance.now() < e); }, 240) })
  for (const h of [300, 120, 60, 40, 40, 40]) await attempt('página do pet lenta', h)
  await page.evaluate(() => clearInterval(window.__i)); await sleep(500)
  await app.evaluate(() => { globalThis.__i = setInterval(() => { const e = Date.now() + 180; while (Date.now() < e); }, 200) })
  for (const h of [300, 120, 60, 40, 40]) await attempt('app lenta', h)
  await app.evaluate(() => clearInterval(globalThis.__i))
}
console.log('falhas', bad); await Promise.race([app.close(), sleep(5000)]); process.exit(0)
