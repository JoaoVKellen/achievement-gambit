// Temporário: o que o Ourox põe no Windows entra, funciona e sai.
import { spawn, execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
const [oldSetup, newSetup] = process.argv.slice(2)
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
const running = (name) => Number(ps(`@(Get-Process -Name '${name}' -ErrorAction SilentlyContinue).Count`))
const visible = () => ps(`@(Get-Process Ourox -ErrorAction SilentlyContinue | ? { $_.MainWindowHandle -ne 0 }).Count`) !== '0'
const runEntry = () => ps(`(Get-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run).'electron.app.Ourox'`)
const lnk = (p) => ps(`$l = (New-Object -ComObject WScript.Shell).CreateShortcut('${p}'); $l.TargetPath + '|' + $l.Arguments + '|' + $l.IconLocation`)
const dir = join(process.env.LOCALAPPDATA, 'Programs', 'Ourox'), EXE = join(dir, 'Ourox.exe')
const start = join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Ourox')
const NAME = 'Jogo de Teste', gameLnk = join(start, `${NAME}.lnk`)
const stopGame = () => ps(`Stop-Process -Name '${NAME}' -Force -ErrorAction SilentlyContinue`)
const quit = async () => { ps(`Stop-Process -Name Ourox -Force -ErrorAction SilentlyContinue`); await until('a app fechar', () => running('Ourox') === 0) }
async function open(exe, extra = []) {
  spawn(exe, ['--remote-debugging-port=9222', ...extra], { detached: true, stdio: 'ignore' }).unref()
  const page = await until('a janela abrir', async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find((t) => t.type === 'page' && /renderer\/index\.html([?#].*)?$/.test(t.url)))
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

mkdirSync(`D:\\Games\\${NAME}`, { recursive: true })
ps(`Add-Type -TypeDefinition 'class P { static void Main() { System.Threading.Thread.Sleep(600000); } }' -OutputAssembly 'D:\\Games\\${NAME}\\${NAME}.exe' -OutputType WindowsApplication`)
check('jogo de teste feito', existsSync(`D:\\Games\\${NAME}\\${NAME}.exe`))

console.log('\n== Versão pública, com o arranque ligado')
execFileSync(oldSetup, ['/S', '/currentuser'], { stdio: 'inherit' })
await until('instalar', () => existsSync(EXE)); await sleep(3000)
let app = await open(EXE)
await app.run('window.ourox.setOpenAtLogin(true)')
check('entrada de arranque criada pela versão pública', /--com-o-windows/.test(runEntry()), runEntry())
app.close(); await quit()

console.log('\n== Versão nova por cima')
execFileSync(newSetup, ['/S', '/currentuser', '--updated'], { stdio: 'inherit' }); await sleep(3000)
check('a atualização não tirou o arranque', /--com-o-windows/.test(runEntry()), runEntry())
app = await open(EXE)
let s = await app.run('window.ourox.getSettings()')
check('Iniciar com o Windows continua ligado na app', s.openAtLogin === true)
check('o separador existe', !!s.windows, s.windows)
await app.run('window.ourox.setOpenAtLogin(false)')
check('desligar tira a entrada', runEntry() === '', runEntry())

console.log('\n== Jogos')
const LIB = 'window.ourox.getLibrary({})'
const names = async () => { return (await app.run(LIB)).map((g) => ({ id: g.id, name: g.name, played: g.lastPlayedAt })) }
await until('encontrar o jogo', async () => (await names()).some((g) => g.name === NAME), 60000).catch(async () => console.log('biblioteca', await names()))
const game = (await names()).find((g) => g.name === NAME)
await app.run(`window.ourox.setInStartMenu(${game.id}, true)`)
await until('atalho no menu Iniciar', () => existsSync(gameLnk), 20000).catch(() => null)
check('atalho no menu Iniciar', existsSync(gameLnk), existsSync(gameLnk) ? lnk(gameLnk) : 'não existe')
check('atalho no ambiente de trabalho', await app.run(`window.ourox.createDesktopShortcut(${game.id})`))
const desk = join(ps(`[Environment]::GetFolderPath('Desktop')`), `${NAME}.lnk`)
check('aponta para o Ourox, com o ícone do jogo', lnk(desk).toLowerCase() === `${EXE}|--jogar=${game.id}|D:\\Games\\${NAME}\\${NAME}.exe,0`.toLowerCase(), lnk(desk))
await app.run('window.ourox.refresh()'); await sleep(3000)
check('os atalhos não viram jogos', (await names()).length === 1, await names())

console.log('\n== Abrir pelo atalho')
ps(`Get-Process Ourox | ? { $_.MainWindowHandle -ne 0 } | % { [void]$_.CloseMainWindow() }`); await sleep(2000)
check('a janela ficou em segundo plano', !visible())
ps(`Start-Process '${desk}'`)
check('com o Ourox aberto, o atalho abre o jogo', await until('abrir', () => running(NAME) > 0, 20000).then(() => true, () => false))
check('sem mostrar a janela', !visible())
await sleep(12000); stopGame(); await sleep(12000)
check('a sessão contou', (await names())[0].played !== null, await names())
const jump = () => { const d = join(process.env.APPDATA, 'Microsoft', 'Windows', 'Recent', 'CustomDestinations'); return existsSync(d) ? readdirSync(d).filter((f) => readFileSync(join(d, f)).includes(Buffer.from(`--jogar=${game.id}`, 'utf16le'))) : [] }
await until('lista na barra de tarefas', () => jump().length > 0, 15000).catch(() => null)
check('jogos recentes na barra de tarefas', jump().length > 0, jump())
await app.run('window.ourox.setWindows({ recent: false })'); await sleep(4000)
check('desligar tira-os', jump().length === 0, jump())
await app.run('window.ourox.setWindows({ recent: true })')
app.close(); await quit()
ps(`Start-Process '${gameLnk}'`)
check('com o Ourox fechado, o atalho abre os dois', await until('abrir', () => running(NAME) > 0 && running('Ourox') > 0, 40000).then(() => true, () => false))
await sleep(3000)
check('e a janela fica escondida', !visible())
stopGame(); await quit()

console.log('\n== Cores')
const light = (v) => ps(`Set-ItemProperty HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize AppsUseLightTheme ${v}; Add-Type -Name U -Namespace W -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, string l, uint f, uint t, out IntPtr r);'; $r=[IntPtr]::Zero; [void][W.U]::SendMessageTimeout([IntPtr]0xffff, 0x1A, [IntPtr]::Zero, 'ImmersiveColorSet', 2, 2000, [ref]$r)`)
light(1)
app = await open(EXE)
const look = () => app.run('window.ourox.getSettings().then((s) => s.appearance)')
await app.run('window.ourox.setWindows({ theme: true, accent: true })'); await sleep(500)
let a = await look()
check('segue o claro e a cor', a.mode === 'claro' && /^#[0-9A-F]{6}$/.test(a.windowsAccent ?? ''), [a.mode, a.windowsAccent])
light(0); await sleep(3000)
check('muda sozinho para o escuro', (await look()).mode === 'escuro', (await look()).mode)
const photo = async (name) => { const d = await app.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }); if (d.result?.data) console.log(`FOTO ${name} ${d.result.data}`) }
const click = (sel, text) => app.run(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)}) && x.offsetParent); e?.click(); return !!e })()`)
await app.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 1000, deviceScaleFactor: 1, mobile: false })
for (const label of ['Fixe', 'Fechar', 'Entendido', 'Continuar', 'Agora não', 'Saltar']) if (await click('button', label)) await sleep(1000)
await click('nav button, nav a, aside button, aside a', 'Definições'); await sleep(1500)
await photo('definicoes'); check('separador Windows', await click('[role=tab]', 'Windows')); await sleep(1000); await photo('windows')
await app.run('window.ourox.setWindows({ theme: false, accent: false })'); await sleep(800); await photo('windows-sem-cores')
await click('nav button, nav a, aside button, aside a', 'Biblioteca'); await sleep(1500)
await app.run(`[...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent).includes('${NAME}'))?.click()`); await sleep(2000)
await click('button', 'Atalhos'); await sleep(800); await photo('jogo')

console.log('\n== Links')
const proto = () => ps(`(Get-Item 'HKCU:\\Software\\Classes\\ourox\\shell\\open\\command' -ErrorAction SilentlyContinue).GetValue('')`)
check('o Windows abre os links com o Ourox', proto().toLowerCase().includes(EXE.toLowerCase()) && proto().includes('%1'), proto())
await app.run('window.ourox.setWindows({ links: false })'); await sleep(500)
check('desligar tira os links', proto() === '', proto())
await app.run('window.ourox.setWindows({ links: true })'); await sleep(500)
ps(`Start-Process 'ourox://jogo/1145360'`)
check('um link abre a página na Loja', await until('loja', () => app.run(`!!document.querySelector('[data-testid=store-game]')`), 20000).then(() => true, () => false)); await sleep(2500); await photo('link')

console.log('\n== Procura rápida')
const keys = () => ps(`Add-Type -Name K -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);'; foreach ($k in 0x11,0x10,0x20) { [W.K]::keybd_event($k,0,0,[UIntPtr]::Zero) }; Start-Sleep -Milliseconds 80; foreach ($k in 0x20,0x10,0x11) { [W.K]::keybd_event($k,0,2,[UIntPtr]::Zero) }`)
const quickPage = async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find((t) => t.url.includes('rapida=1'))
console.log('teclas ocupadas?', (await app.run('window.ourox.getSettings()')).quickTaken)
keys()
const qp = await until('a caixa abrir', quickPage, 15000).catch(() => null)
check('as teclas abrem a caixa', !!qp)
if (qp) {
  const ws = new WebSocket(qp.webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r })
  const ask = (method, params) => new Promise((r) => { ws.onmessage = (m) => r(JSON.parse(m.data).result); ws.send(JSON.stringify({ id: 1, method, params })) })
  await sleep(3000)
  const v = (await ask('Runtime.evaluate', { returnByValue: true, expression: '({ visible: document.visibilityState, focus: document.hasFocus() && document.activeElement?.tagName, text: document.body.innerText })' })).result.value
  check('à vista, pronta a escrever e com os recentes', v.visible === 'visible' && v.focus === 'INPUT' && v.text.includes(NAME), v)
  const d = await ask('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); if (d?.data) console.log(`FOTO rapida ${d.data}`)
  ps(`(New-Object -ComObject WScript.Shell).SendKeys('jogo'); Start-Sleep -Milliseconds 600; (New-Object -ComObject WScript.Shell).SendKeys('{ENTER}')`)
  check('escrever e Enter abre o jogo', await until('jogo', () => running(NAME) > 0, 20000).then(() => true, () => false))
  ws.close(); await sleep(7000)
  keys(); await sleep(1500)
  const again = await app.run('document.visibilityState')
  console.log('com o jogo aberto', again); stopGame()
}
console.log('\n== Big Picture ao ligar')
await app.run('window.ourox.setWindows({ bigPicture: true })')
check('liga o arranque com o Windows', /--com-o-windows/.test(runEntry()), runEntry())
app.close(); await quit()
app = await open(EXE, ['--com-o-windows']); await sleep(5000)
const full = await app.run('[innerWidth, innerHeight, screen.width, screen.height]')
check('abre em ecrã inteiro', visible() && full[0] === full[2] && full[1] === full[3], full); await photo('big-picture')
check('sem erros na janela', app.errors.length === 0, app.errors)
app.close(); await quit()
console.log(readFileSync(join(process.env.APPDATA, 'Ourox', 'registo.txt'), 'utf8').split('\n').slice(-15).join('\n'))

console.log('\n== Atualizar e desinstalar')
execFileSync(newSetup, ['/S', '/currentuser', '--updated'], { stdio: 'inherit' }); await sleep(3000)
check('atualizar deixa os atalhos e o arranque', existsSync(gameLnk) && runEntry() !== '')
await quit()
execFileSync(join(dir, 'Uninstall Ourox.exe'), ['/S', '/currentuser'], { stdio: 'inherit' })
await until('desinstalar', () => !existsSync(EXE), 60000); await sleep(3000)
check('desinstalar tira os links', proto() === '', proto())
check('desinstalar tira a pasta do menu Iniciar', !existsSync(start))
check('e o arranque', runEntry() === '', runEntry())
if (problems.length) { console.log(`\n${problems.length} FALHAS:\n${problems.join('\n')}`); process.exit(1) }
console.log('\nTudo certo.')
process.exit(0)
