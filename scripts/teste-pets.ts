// Temporário: os pets com janelas verdadeiras do Windows. Nunca no main.
import { app, screen, BrowserWindow } from 'electron'
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createPet } from '../src/main/pet/pet'
import { loadWin32 } from '../src/main/pet/win32'
import { channelOf } from '../src/shared/api'
import { DEFAULT_PET, PETS, type PetId, type PetSettings } from '../src/shared/pet/settings'
import { ipcMain } from 'electron'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const bad: string[] = []
const check = (w: string, ok: boolean, seen?: unknown) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${w}${seen === undefined ? '' : ' -> ' + JSON.stringify(seen)}`); if (!ok) bad.push(w) }
const until = async (f: () => unknown, ms: number) => { const e = Date.now() + ms; while (Date.now() < e) { const v = f(); if (v) return v; await sleep(50) } return null }
mkdirSync('fotos', { recursive: true })
const FORM = (t: string, x: number, y: number, c: string) => `Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$f=New-Object Windows.Forms.Form;$f.Text='${t}';$f.StartPosition='Manual';$f.Location='${x},${y}';$f.Size='330,240';$f.BackColor='${c}';$l=New-Object Windows.Forms.Label;$l.Text='${t}';$l.Font=New-Object Drawing.Font('Segoe UI',28);$l.AutoSize=$true;$f.Controls.Add($l);[Windows.Forms.Application]::Run($f)`
const SHOT = (n: string) => `Add-Type -AssemblyName System.Windows.Forms,System.Drawing;$b=[Windows.Forms.Screen]::PrimaryScreen.Bounds;$i=New-Object Drawing.Bitmap $b.Width,$b.Height;$g=[Drawing.Graphics]::FromImage($i);$g.CopyFromScreen(0,0,0,0,$b.Size);$i.Save('${join(process.cwd(), 'fotos', n)}.jpg',[Drawing.Imaging.ImageFormat]::Jpeg)`
const ps = (c: string) => execFileSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' })
const shot = (n: string) => new Promise<void>((r) => spawn('powershell.exe', ['-NoProfile', '-Command', SHOT(n)]).on('exit', () => r()))

process.on('unhandledRejection', (e) => { console.log('ERRO', e); process.exit(1) })
void app.whenReady().then(async () => {
  const w32 = (await loadWin32())!
  check('leitura das janelas', !!w32)
  const kids = [spawn('powershell.exe', ['-NoProfile', '-Command', FORM('Teste A', 80, 260, 'SteelBlue')]), spawn('powershell.exe', ['-NoProfile', '-Command', FORM('Teste B', 600, 330, 'IndianRed')])]
  const find = (t: string) => w32.list().find((w) => w.title === t)
  await until(() => find('Teste A') && find('Teste B'), 30000)
  console.log(JSON.stringify(w32.list().map((w) => ({ ...w, exe: w32.exe(w.pid) }))), 'escala', screen.getPrimaryDisplay().scaleFactor, screen.getPrimaryDisplay().workArea)
  let s: PetSettings = { ...DEFAULT_PET, pet: 'kitsu' }
  const pet = createPet({ preload: join(process.cwd(), 'out/preload/index.js'), settings: () => s, save: (p) => { s = { ...s, ...p }; pet.refresh() }, alive: () => true, openSettings: () => undefined, widgets: async () => [] })
  const over: boolean[] = []
  ipcMain.handle(channelOf('petOver'), (_e, on: boolean) => { over.push(on); pet.over(on) })
  ipcMain.handle(channelOf('petPointer'), (_e, k: never) => pet.pointer(k))
  const errors: string[] = []
  app.on('web-contents-created', (_e, c) => { c.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') errors.push(e.message) }); c.on('render-process-gone', (_x, d) => errors.push(d.reason)) })
  pet.refresh()
  const mine = () => BrowserWindow.getAllWindows().filter((w) => w.isVisible())
  check('o pet aparece', !!(await until(() => mine().length === 1, 15000)))
  const size0 = mine()[0].getBounds()
  await sleep(4000); await shot('1-kitsu')
  const cpu = () => app.getAppMetrics().reduce((a, m) => a + m.cpu.percentCPUUsage, 0)
  cpu(); await sleep(10000); console.log('CPU a passear (% de um núcleo)', cpu().toFixed(1), 'núcleos', process.env.NUMBER_OF_PROCESSORS)
  s = { ...s, quiet: true }; pet.refresh(); await sleep(14000); cpu(); await sleep(8000); console.log('CPU a dormir', cpu().toFixed(1), 'MB', Math.round(app.getAppMetrics().reduce((a, m) => a + m.memory.workingSetSize, 0) / 1024))
  const size1 = mine()[0].getBounds()
  check('a janela do pet não cresce', size0.width === size1.width && size0.height === size1.height, [size0, size1])
  // o rato em cima do boneco
  ps(`Add-Type -AssemblyName System.Windows.Forms;[Windows.Forms.Cursor]::Position=New-Object Drawing.Point(${Math.round(size1.x + size1.width / 2)},${size1.y + size1.height - 60})`)
  await sleep(1500); check('sente o rato em cima do desenho', over.includes(true), over)
  ps(`Add-Type -AssemblyName System.Windows.Forms;[Windows.Forms.Cursor]::Position=New-Object Drawing.Point(5,5)`)
  await sleep(1000); check('e deixa de o sentir', over.at(-1) === false, over)
  // sem permissão, nada
  const pos = () => JSON.stringify([find('Teste A')?.rect, find('Teste B')?.rect])
  const start = pos()
  s = { ...s, quiet: false, pet: 'grifo' }; pet.refresh(); await sleep(3000)
  check('sem permissão recusa', pet.mischief() === false && pos() === start)
  console.log('à espera de 30 s sem uso'); await sleep(31000)
  const go = async (id: PetId) => { s = { ...s, pet: id, allowed: [PETS[id].mischief!] }; pet.refresh(); return !!(await until(() => pet.mischief(), 45000)) }

  check('Grifo começa', await go('grifo'))
  await until(() => pos() !== start, 15000); await sleep(700); await shot('2-grifo')
  await sleep(5000); await shot('3-grifo-sentado')
  check('Grifo mudou uma janela de sítio', pos() !== start, pos())
  pet.restore(); await sleep(1000); check('Repor devolve o sítio exato', pos() === start, [start, pos()])

  check('Sombra começa', await go('sombra'))
  await until(() => pos() !== start, 15000); await sleep(900); await shot('4-sombra'); await sleep(3000)
  check('Sombra empurrou', pos() !== start, pos()); pet.restore(); await sleep(1000); check('e repõe', pos() === start)

  check('Geada começa', await go('geada'))
  await until(() => mine().length === 2, 20000); await shot('5-geada-sopra'); await shot('5b-geada'); await sleep(2500); await shot('6-gelo')
  check('gelo em cima da janela', mine().length === 2 && pos() === start, mine().map((w) => w.getBounds()))
  const fx = mine().find((w) => w.webContents.getURL().includes('efeitos'))!
  const b = fx.getBounds()
  ps(`Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class M{[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")]public static extern void mouse_event(uint f,uint x,uint y,uint d,UIntPtr e);}';[M]::SetCursorPos(${b.x + 140},${b.y + 140});Start-Sleep -Milliseconds 200;[M]::mouse_event(2,0,0,0,[UIntPtr]::Zero);[M]::mouse_event(4,0,0,0,[UIntPtr]::Zero)`)
  check('um clique parte o gelo', !!(await until(() => mine().length === 1, 3000)))
  await sleep(500)
  check('Geada outra vez', await go('geada')); await until(() => mine().length === 2, 20000)
  const t0 = Date.now(); await until(() => mine().length === 1, 40000); console.log('derreteu em', Date.now() - t0, 'ms'); check('derrete sozinho', mine().length === 1)

  await sleep(31000)
  check('Gelatina começa', await go('gelatina'))
  await until(() => mine().length === 2, 20000); void shot('7-gelatina')
  await until(() => !find('Teste A') || !find('Teste B'), 5000); await sleep(2500)
  check('uma janela ficou minimizada, a outra não', !!find('Teste A') !== !!find('Teste B')); check('os dois programas continuam abertos', kids.every((k) => k.exitCode === null))
  await shot('8-gelatina-fim')
  // num jogo, nada
  pet.update({ game: true, front: true }); await sleep(2500); check('num jogo recusa', pet.mischief() === false); await shot('9-jogo')
  s = { ...s, pet: null }; pet.refresh(); await sleep(500); check('sem pet não fica nenhuma janela', BrowserWindow.getAllWindows().length === 0)
  check('sem erros nas janelas', errors.length === 0, errors)
  for (const k of kids) k.kill()
  console.log(bad.length ? `FALHARAM ${bad.length}: ${bad.join(' | ')}` : 'TUDO OK'); app.exit(bad.length ? 1 : 0)
})
app.on('window-all-closed', () => undefined)
