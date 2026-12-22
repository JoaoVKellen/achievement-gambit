// Teste avulso, fora da app: mede no Windows as duas formas de ler a luz do jogo.
// Nenhuma imagem é guardada ou enviada; só ficam 32x18 pontos na memória e, no fim, tempos.
const { app, BrowserWindow, desktopCapturer, ipcMain, screen, session, clipboard, shell } = require('electron')
const { join } = require('path')
const { writeFileSync } = require('fs')
const os = require('os')

const auto = process.argv.includes('--auto')
const out = (process.argv.find((a) => a.startsWith('--saida=')) || '').slice(8)
const FASE_MS = auto ? 6000 : 15000
const ESPERA_S = auto ? 1 : 10
const CADA_MS = 700
const W = 32, H = 18
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(1) }
const resumo = (a) => ({ n: a.length, mediana: pct(a, 0.5), p95: pct(a, 0.95), max: pct(a, 1) })

let painel, ilha, leitor, aCorrer = false
const web = { preload: join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }

function janelaIlha(d) {
  const w = new BrowserWindow({ ...d.bounds, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, focusable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false, thickFrame: false, show: false, webPreferences: web })
  w.setAlwaysOnTop(true, 'screen-saver')
  w.setIgnoreMouseEvents(true)
  return w.loadFile(join(__dirname, 'ilha.html')).then(() => { w.showInactive(); w.setBounds(d.bounds); return w })
}

async function fonte(d, size) {
  const s = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size })
  return s.find((x) => x.display_id === String(d.id)) || s[0]
}

/** Uma miniatura do ecrã em pontos RGB (o bitmap do Electron vem em BGRA). */
async function miniatura(d) {
  const t = performance.now()
  const s = await fonte(d, { width: W, height: H })
  if (!s || s.thumbnail.isEmpty()) return { ms: performance.now() - t, px: null }
  const { width, height } = s.thumbnail.getSize()
  const b = s.thumbnail.toBitmap(), px = []
  for (let i = 0; i + 3 < b.length; i += 4) px.push([b[i + 2], b[i + 1], b[i]])
  return { ms: performance.now() - t, px, width, height }
}
const media = (px) => px.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0]).map((v) => Math.round(v / px.length))
const magenta = (px) => px ? px.filter(([r, g, b]) => r > 200 && g < 70 && b > 200).length : null

const cpu = () => app.getAppMetrics().reduce((a, m) => a + m.cpu.percentCPUUsage, 0)

async function fase(nome, d, ler) {
  ilha.webContents.send('fase', nome)
  await ilha.webContents.executeJavaScript('quadros.splice(0)')
  const ms = [], cpus = [], fim = Date.now() + FASE_MS
  let vazias = 0, escuras = 0, erro = null
  cpu()
  while (Date.now() < fim) {
    const t = Date.now()
    if (ler) {
      try {
        const r = await ler()
        if (!r || !r.px) vazias++
        else {
          ms.push(r.ms)
          if (r.px.every(([a, b, c]) => a + b + c < 6)) escuras++
          ilha.webContents.send('cor', media(r.px.slice(0, W * 4)))
        }
      } catch (e) { erro = String(e && e.message || e); vazias++ }
    }
    await wait(Math.max(50, CADA_MS - (Date.now() - t)))
    cpus.push(cpu())
  }
  const q = await ilha.webContents.executeJavaScript('quadros.slice()')
  return { leituras: resumo(ms), vazias, escuras, cpuPct: resumo(cpus), quadrosMs: resumo(q), erro }
}

async function abrirLeitor(d) {
  const s = await fonte(d, { width: 0, height: 0 })
  leitor = new BrowserWindow({ show: false, width: 200, height: 120, webPreferences: web })
  await leitor.loadFile(join(__dirname, 'leitor.html'))
  await leitor.webContents.executeJavaScript(`ligar(${JSON.stringify(s.id)})`)
}

async function correr() {
  if (aCorrer) return
  aCorrer = true
  const aviso = (t) => { if (painel && !painel.isDestroyed()) painel.webContents.send('estado', t) }
  const r = { versao: 1, quando: new Date().toISOString(), windows: os.release(), electron: process.versions.electron, cpu: os.cpus()[0]?.model.trim(), nucleos: os.cpus().length, fases: {} }
  try {
    for (let s = ESPERA_S; s > 0; s--) { aviso(`Entra no jogo. Começa daqui a ${s} s.`); await wait(1000) }
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    r.ecra = { largura: Math.round(d.size.width * d.scaleFactor), altura: Math.round(d.size.height * d.scaleFactor), escala: d.scaleFactor, hz: d.displayFrequency, ecras: screen.getAllDisplays().length }
    aviso('A medir. Continua a jogar.')
    ilha = await janelaIlha(d)
    // o overlay apanha-se a si próprio? um quadrado magenta, primeiro à vista da captura e depois escondido dela
    await ilha.webContents.executeJavaScript('alvo(true)'); await wait(700)
    const antes = magenta((await miniatura(d)).px)
    ilha.setContentProtection(true); await wait(700)
    const depois = magenta((await miniatura(d)).px)
    await ilha.webContents.executeJavaScript('alvo(false)'); await wait(300)
    r.proprioOverlay = { pontosSemProtecao: antes, pontosComProtecao: depois }
    r.fases.semLer = await fase('Sem ler', d, null)
    r.fases.miniatura = await fase('Leitura A', d, () => miniatura(d))
    try {
      await abrirLeitor(d)
      r.fases.video = await fase('Leitura B', d, () => leitor.webContents.executeJavaScript('ler()'))
    } catch (e) { r.fases.video = { erro: String(e && e.message || e) } }
  } catch (e) { r.erro = String(e && e.stack || e) }
  if (leitor && !leitor.isDestroyed()) leitor.destroy()
  if (ilha && !ilha.isDestroyed()) ilha.destroy()
  aCorrer = false
  if (painel && !painel.isDestroyed()) { painel.webContents.send('fim', r); painel.show(); painel.focus() }
  if (auto) { if (out) writeFileSync(out, JSON.stringify(r)); console.log(JSON.stringify(r, null, 1)); app.quit() }
}

ipcMain.on('comecar', () => void correr())
ipcMain.on('copiar', (_e, t) => clipboard.writeText(String(t)))

app.whenReady().then(async () => {
  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(p === 'media' || p === 'display-capture'))
  session.defaultSession.setPermissionCheckHandler((_w, p) => p === 'media' || p === 'display-capture')
  painel = new BrowserWindow({ width: 560, height: 700, autoHideMenuBar: true, backgroundColor: '#101a18', title: 'Teste de luz do Gambit', webPreferences: web })
  painel.on('closed', () => app.quit())
  await painel.loadFile(join(__dirname, 'painel.html'))
  if (auto) void correr()
})
app.on('window-all-closed', () => app.quit())
