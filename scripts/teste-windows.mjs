// Atualização real num Windows: instala uma versão pública, guarda dados, atualiza para a versão deste ramo e compara.
import { spawn, execFileSync, spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

const [scenario, feed, ...old] = process.argv.slice(2)
const all = scenario === 'todos'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ps = (c) => spawnSync('powershell.exe', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).stdout.trim()
const problems = []
const check = (what, ok, seen) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${what}${seen === undefined ? '' : ` -> ${typeof seen === 'string' ? seen : JSON.stringify(seen)}`}`); if (!ok) problems.push(what) }
async function until(what, fn, ms = 120000) {
  const end = Date.now() + ms
  for (;;) {
    const v = await Promise.resolve(fn()).catch(() => null)
    if (v) return v
    if (Date.now() > end) throw new Error(`Demorou demais: ${what}`)
    await sleep(1000)
  }
}
const uninstall = () => JSON.parse(ps(`ConvertTo-Json -Compress @(Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*,HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\* -ErrorAction SilentlyContinue | ? { $_.DisplayName -match 'Ourox|Gambit' } | select DisplayName,DisplayVersion,UninstallString,DisplayIcon)`) || '[]')
const runEntries = () => ps(`(Get-Item HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run).Property | % { "$_ = " + (Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run).$_ }`).split(/\r?\n/).filter((l) => /ourox|gambit/i.test(l))
const links = () => ps(`$s = New-Object -ComObject WScript.Shell; Get-ChildItem "$env:APPDATA\\Microsoft\\Windows\\Start Menu","$env:ProgramData\\Microsoft\\Windows\\Start Menu","$env:USERPROFILE\\Desktop","$env:PUBLIC\\Desktop" -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | ? { $_.Name -match 'Ourox|Gambit' } | % { $_.FullName + ' => ' + $s.CreateShortcut($_.FullName).TargetPath }`).split(/\r?\n/).filter(Boolean)
const procs = () => ps(`Get-CimInstance Win32_Process | ? { $_.Name -match '^(Ourox|Achievement Gambit)\\.exe$' } | % { $_.ExecutablePath }`).split(/\r?\n/).filter(Boolean)
const installed = () => { const u = uninstall()[0]; return u ? dirname(u.UninstallString.replace(/^"([^"]+)".*/, '$1')) : null }
const exeIn = (dir) => join(dir, readdirSync(dir).find((f) => /^(Ourox|Achievement Gambit)\.exe$/.test(f)))

async function open(exe) {
  spawn(exe, ['--remote-debugging-port=9222'], { detached: true, stdio: 'ignore' }).unref()
  const page = await until('a janela abrir', async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find((t) => t.type === 'page' && /renderer\/index\.html(#.*)?$/.test(t.url)))
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j })
  let id = 0
  const wait = new Map()
  const errors = []
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text)
    wait.get(d.id)?.(d); wait.delete(d.id)
  }
  const send = (method, params = {}) => new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method, params })) })
  await send('Runtime.enable')
  const run = async (expression) => {
    const d = await new Promise((r) => { wait.set(++id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })) })
    if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails.exception?.description ?? d.result.exceptionDetails))
    return d.result?.result?.value
  }
  await until('a app responder', () => run('!!(window.ourox || window.gambit)'))
  return { run, send, errors, close: () => ws.close() }
}
// só fecha a app que este teste instalou
const leave = async () => {
  // fechar como uma pessoa, para o Chromium gravar o que tem em memória (a chave da cifra e o localStorage)
  ps(`Get-Process | ? { $_.ProcessName -match '^(Ourox|Achievement Gambit)$' -and $_.MainWindowHandle -ne 0 } | % { [void]$_.CloseMainWindow() }`)
  await until('a app fechar pela janela', () => procs().length === 0, 40000)
}
const quit = async () => { ps(`Get-CimInstance Win32_Process | ? { $_.Name -match '^(Ourox|Achievement Gambit)\\.exe$' } | % { Stop-Process -Id $_.ProcessId -Force }`); await until('a app fechar', () => procs().length === 0) }

for (const setup of old) {
  console.log(`\n== Instalar ${basename(setup)} (${scenario})`)
  execFileSync(setup, ['/S', all ? '/allusers' : '/currentuser'], { stdio: 'inherit' })
  await until('instalar', () => installed() && existsSync(exeIn(installed())))
  await sleep(3000)
}
const oldDir = installed()
console.log({ oldDir, uninstall: uninstall(), links: links() })
const data = join(process.env.APPDATA, 'Ourox')

// na versão antiga as atualizações vêm daqui, e não do GitHub; ao guardar os dados ainda não há nenhuma
writeFileSync(join(oldDir, 'resources', 'app-update.yml'), 'provider: generic\nurl: http://127.0.0.1:8099/\nupdaterCacheDirName: achievement-gambit-updater\n')
console.log('\n== Guardar dados na versão antiga')
let app = await open(exeIn(oldDir))
const API = '(window.ourox || window.gambit)'
console.log('chave cifrada', await app.run(`${API}.setImageKey('chave-de-teste-0123456789abcdef')`))
await app.run(`${API}.setOpenAtLogin(true)`)
await app.run(`${API}.setCloseToTray(false)`)
await app.run(`localStorage.setItem('gambit-biblioteca-vista', 'disco')`)
const before = await app.run(`${API}.getSettings()`)
check('dados guardados na versão antiga', before.imageKey && before.openAtLogin && before.closeToTray === false, { imageKey: before.imageKey, openAtLogin: before.openAtLogin, closeToTray: before.closeToTray })
console.log('Arranque com o Windows', runEntries())
await sleep(12000)
app.close()
await leave()
app = await open(exeIn(oldDir))
await sleep(3000)
check('a versão antiga lê o que guardou', (await app.run(`${API}.getSettings()`)).imageKey && (await app.run(`localStorage.getItem('gambit-biblioteca-vista')`)) === 'disco')
app.close()
await leave()
console.log('Pasta antiga', readdirSync(data).join(', '))

console.log('\n== Atualizar')
const yml = readFileSync(join(feed, 'latest.yml'), 'utf8')
const version = /^version: (.+)$/m.exec(yml)[1]
const setup = join(feed, readdirSync(feed).find((f) => f.endsWith('.exe')))
if (scenario === 'manual') {
  // como quem descarrega o Setup e carrega sempre em Seguinte, com a app antiga ainda aberta
  spawn(exeIn(oldDir), [], { detached: true, stdio: 'ignore' }).unref()
  await sleep(8000)
  spawn(setup, ['/currentuser'], { detached: true, stdio: 'ignore' }).unref()
  writeFileSync('clicar.ps1', `
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public class W {
  public delegate bool P(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(P p, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern IntPtr GetDlgItem(IntPtr h, int id);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  public static string Click() {
    string r = "";
    EnumWindows((h, l) => {
      var c = new StringBuilder(99); GetClassName(h, c, 99);
      var t = new StringBuilder(199); GetWindowText(h, t, 199);
      if (c.ToString() != "#32770" || !IsWindowVisible(h) || !t.ToString().Contains("Ourox")) return true;
      var b = GetDlgItem(h, 1);
      if (b == IntPtr.Zero || !IsWindowEnabled(b)) return true;
      var bt = new StringBuilder(99); GetWindowText(b, bt, 99);
      r += t + " [" + bt + "]"; PostMessage(b, 0x00F5, IntPtr.Zero, IntPtr.Zero);
      return true;
    }, IntPtr.Zero);
    return r;
  }
}
'@
for ($i = 0; $i -lt 60; $i++) {
  $r = [W]::Click(); if ($r) { Write-Output $r }
  Start-Sleep -Seconds 2
  $p = Get-Process | ? { $_.ProcessName -like 'Ourox-Setup*' }
  if (-not $p) { break }
  if ($i % 5 -eq 4) { Write-Output ("a correr: " + (Get-Process | ? { $_.MainWindowTitle } | % { $_.ProcessName + '=' + $_.MainWindowTitle }) + ' | ' + (Get-CimInstance Win32_Process | ? { $_.ParentProcessId -in $p.Id } | % { $_.CommandLine })) }
  if ($i -eq 30) {
    Add-Type -AssemblyName System.Windows.Forms,System.Drawing
    $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object Drawing.Bitmap $b.Width,$b.Height
    [Drawing.Graphics]::FromImage($m).CopyFromScreen(0,0,0,0,$m.Size); $m.Save("$PWD\\ecra.png")
  }
}
`)
  console.log(spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'clicar.ps1'], { encoding: 'utf8' }).stdout)
} else {
  const srv = createServer((q, r) => {
    const f = join(feed, decodeURIComponent(q.url.split('?')[0].slice(1)))
    if (!existsSync(f)) { r.writeHead(404); r.end(); return }
    r.writeHead(200, { 'content-length': statSync(f).size }); createReadStream(f).pipe(r)
  }).listen(8099, '127.0.0.1')
  app = await open(exeIn(oldDir))
  await until('descarregar a atualização', async () => (await app.run(`${API}.getUpdateState()`))?.ready)
  console.log('Descarregada. A instalar pelo botão da app.')
  await app.run(`${API}.installUpdate()`).catch(() => null)
  await until('instalar a versão nova', () => uninstall().some((u) => u.DisplayVersion === version), 180000)
  await until('a app voltar a abrir sozinha', () => procs().length > 0, 90000).then(() => check('a app volta a abrir depois de atualizar', true, procs()[0]), () => check('a app volta a abrir depois de atualizar', false))
  srv.close(); srv.closeAllConnections()
}
await sleep(15000)

console.log('\n== Depois')
const u = uninstall()
check('uma só app instalada, com a versão nova', u.length === 1 && u[0].DisplayVersion === version, u)
const dir = installed()
if (!dir) process.exit(1)
check('pasta de instalação com o nome novo', basename(dir) === 'Ourox' && dirname(dir) === dirname(oldDir), dir)
check('Ourox.exe existe', existsSync(join(dir, 'Ourox.exe')))
check('a pasta antiga saiu', dir === oldDir || !existsSync(oldDir))
const l = links()
check('atalhos só para o Ourox.exe', l.length >= 1 && l.every((x) => x.endsWith('\\Ourox\\Ourox.exe')), l)
await quit().catch(() => null)
app = await open(join(dir, 'Ourox.exe'))
await sleep(6000)
const after = await app.run('window.ourox.getSettings()')
check('a chave cifrada ainda se decifra', after.imageKey === true)
check('as definições da base de dados ficaram', after.closeToTray === false)
check('Iniciar com o Windows continua ligado', after.openAtLogin === true)
check('a vista da Biblioteca ficou', (await app.run(`localStorage.getItem('gambit-biblioteca-vista')`)) === 'disco')

console.log('\n== Ecrãs')
// a janela do GitHub é pequena: a esta largura os separadores das Definições estão todos à vista
await app.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1, mobile: false })
await sleep(800)
const click = (sel, text) => app.run(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) && x.offsetParent); e?.click(); return !!e })()`)
const text = () => app.run('document.body.innerText')
const photo = async (name) => {
  const d = await app.send('Page.captureScreenshot', { format: 'jpeg', quality: 55 })
  if (d.result?.data) console.log(`FOTO ${name} ${d.result.data}`)
}
// a novidade da versão ou o assistente podem estar por cima
console.log('ao abrir:', (await text()).slice(0, 300).replace(/\n+/g, ' | '))
await photo('abrir')
for (const label of ['Fixe', 'Fechar', 'Entendido', 'Continuar', 'Agora não', 'Saltar']) if (await click('button', label)) { console.log('carreguei em', label); await sleep(1200) }
for (const [name, seen] of [['Início', /./], ['Biblioteca', /Biblioteca/], ['Conquistas', /Conquistas/], ['Perfil', /Mapa de atividade|Perfil/], ['Definições', /Notificações/]]) {
  const went = await click('nav button, nav a, aside button, aside a', name)
  await sleep(2500)
  const t = await text()
  check(`abre ${name}`, went && seen.test(t), t.length)
  await photo(name)
}
check('separador Notificações', await click('button, [role=tab]', 'Notificações'))
await sleep(1500)
check('as definições dos avisos estão lá', /Mostrar um pop-up quando desbloqueio uma conquista/.test(await text()))
await photo('Notificacoes')
// os temas de consola, um a um: escolher na Aparência e abrir o Início e a Biblioteca com ele
const go = (name) => app.run(`(() => { const e = [...document.querySelectorAll('nav button, nav a, aside button, aside a, [role=navigation] button')].find((x) => [x.getAttribute('aria-label'), x.title, x.textContent].some((v) => v?.trim().startsWith(${JSON.stringify(name)}))); e?.click(); return !!e })()`)
for (const name of ['Torres', 'Onda', 'Canais', 'Encaixe', 'Néon', 'BD', 'Aero', 'Grimório']) {
  const there = await go('Definições'); await sleep(1500)
  await click('button, [role=tab]', 'Aparência'); await sleep(1500)
  const picked = await app.run(`(() => { const e = document.querySelector('[aria-label="Tema ${name}"]'); e?.click(); return !!e })()`)
  await sleep(1500)
  const on = await app.run(`document.querySelector('[aria-label="Tema ${name}"]')?.getAttribute('aria-checked')`)
  const home = await go('Início'); await sleep(1500)
  await photo(`${name}-inicio`)
  const lib = await go('Biblioteca'); await sleep(1500)
  await photo(`${name}-biblioteca`)
  check(`tema ${name}`, there && picked && on === 'true' && home && lib, { there, picked, on, home, lib })
}
check('sem erros na janela', app.errors.length === 0, app.errors)
const lic = join(dir, 'resources', 'licencas')
check('licenças das letras e do React', existsSync(join(lic, 'react.txt')) && readdirSync(join(lic, 'letras')).length > 0)
const r = runEntries()
check('uma só entrada de arranque, para o Ourox.exe', r.length === 1 && /\\Ourox\\Ourox\.exe" --com-o-windows/.test(r[0]) && !/gambit/i.test(r[0]), r)
app.close()
await quit()
const nd = join(process.env.APPDATA, 'Ourox')
const names = readdirSync(process.env.APPDATA).filter((f) => /ourox|gambit/i.test(f))
check('uma só pasta de dados, chamada Ourox', names.length === 1 && names[0] === 'Ourox', names)
if (existsSync(nd)) {
  check('base de dados com o nome novo', existsSync(join(nd, 'ourox.db')) && !existsSync(join(nd, 'gambit.db')), readdirSync(nd).join(', '))
  if (existsSync(join(nd, 'registo.txt'))) console.log(readFileSync(join(nd, 'registo.txt'), 'utf8').split('\n').slice(-8).join('\n'))
}
console.log('LocalAppData', readdirSync(process.env.LOCALAPPDATA).filter((f) => /ourox|gambit/i.test(f)))
if (problems.length) { console.log(`\n${problems.length} FALHAS:\n${problems.join('\n')}`); process.exit(1) }
console.log('\nTudo certo.')
process.exit(0)
