// Temporário: agarrar o pet com o rato verdadeiro do Windows. Nunca no main.
import { app, screen, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import koffi from 'koffi'
import { createPet } from '../src/main/pet/pet'
import { channelOf } from '../src/shared/api'
import { DEFAULT_PET, type PetId, type PetSettings } from '../src/shared/pet/settings'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const until = async (f: () => unknown, ms: number) => { const e = Date.now() + ms; while (Date.now() < e) { const v = f(); if (v) return v; await sleep(15) } return null }
const user = koffi.load('user32.dll')
const setCur = user.func('bool __stdcall SetCursorPos(int x, int y)'), ev = user.func('void __stdcall mouse_event(uint32_t f, uint32_t x, uint32_t y, uint32_t d, uintptr_t e)')
process.on('unhandledRejection', (e) => { console.log('ERRO', e); process.exit(1) })
void app.whenReady().then(async () => {
  const S = screen.getPrimaryDisplay().scaleFactor
  console.log('escala', S, JSON.stringify(screen.getPrimaryDisplay().workArea))
  const go = (x: number, y: number) => { setCur(Math.round(x * S), Math.round(y * S)) }
  let s: PetSettings = { ...DEFAULT_PET, pet: 'kitsu' }
  const pet = createPet({ preload: join(process.cwd(), 'out/preload/index.js'), settings: () => s, save: (p) => { s = { ...s, ...p }; pet.refresh() }, alive: () => true, openSettings: () => undefined, widgets: async () => [] })
  let log: string[] = []; const t0 = Date.now(), note = (t: string) => log.push(`${Date.now() - t0}:${t}`)
  let isOver = false
  ipcMain.handle(channelOf('petOver'), (_e, on: boolean) => { isOver = on; note('over=' + on); pet.over(on) })
  ipcMain.handle(channelOf('petPointer'), (_e, k: never) => { note('pointer=' + k); pet.pointer(k) })
  const win = () => BrowserWindow.getAllWindows().find((w) => w.isVisible())
  const aim = () => { const b = win()!.getBounds(); return { x: b.x + b.width / 2, y: b.y + b.height - 20 - s.size * 0.45 } }
  let bad = 0
  const attempt = async (name: string, hold: number) => {
    log = []; go(5, 5); await sleep(400)
    const a = aim(); go(a.x, a.y); await sleep(hold)
    const before = win()!.getBounds(); note('press over=' + isOver); ev(2, 0, 0, 0, 0)
    await sleep(60)
    const tx = 500, ty = 200
    for (let i = 1; i <= 20; i++) { go(a.x + ((tx - a.x) * i) / 20, a.y + ((ty - a.y) * i) / 20); await sleep(20) }
    await sleep(250)
    const b = win()!.getBounds(), held = Math.abs(b.x + b.width / 2 - tx) < 30 && b.y < 320
    ev(4, 0, 0, 0, 0); await sleep(1800)
    if (!held) bad++
    console.log(`${held ? 'OK   ' : 'FALHA'} ${name}`, JSON.stringify([before, b]), held ? '' : log.join(' '))
  }
  pet.refresh(); await until(win, 15000); await sleep(4000)
  for (const id of ['kitsu', 'sombra', 'gelatina'] as PetId[]) {
    s = { ...s, pet: id, quiet: false }; pet.refresh(); await sleep(1500)
    for (const hold of [30, 60, 120, 400, 1500]) await attempt(`${id} vivo, rato em cima há ${hold} ms`, hold)
  }
  s = { ...s, pet: 'kitsu', quiet: true }; pet.refresh(); await sleep(9000)
  for (const hold of [40, 60, 250, 1000]) await attempt(`kitsu sossegado, ${hold} ms`, hold)
  s = { ...s, quiet: false }; pet.refresh()
  pet.update({ game: true, front: true, sure: false }); await sleep(2500)
  for (const hold of [60, 400]) await attempt(`jogo que a app não reconhece, ${hold} ms`, hold)
  pet.update({ sure: true }); await sleep(2500); const n = bad
  await attempt('jogo à frente (aqui tem de falhar)', 400); console.log(bad === n + 1 ? 'OK    num jogo os cliques passam' : 'FALHA num jogo agarrou'); bad = n
  console.log('falhas', bad); app.exit(0)
})
app.on('window-all-closed', () => undefined)
