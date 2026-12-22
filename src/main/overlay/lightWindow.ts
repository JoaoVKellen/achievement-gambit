import { BrowserWindow, desktopCapturer, session } from 'electron'
import { join } from 'path'
import { SCENE_SIZE, type SceneLight } from '../../shared/sceneLight'

/** de quanto em quanto tempo se vê se a captura ainda faz falta */
export const LIGHT_CHECK_MS = 3000

/** corre na janela escondida: liga um vídeo pequeno do ecrã, a 2 imagens por segundo */
const start = (id: string): string => `(async () => {
  const v = document.getElementById('v')
  v.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: {
    chromeMediaSource: 'desktop', chromeMediaSourceId: ${JSON.stringify(id)}, maxWidth: 320, maxHeight: 180, maxFrameRate: 2 } } })
  await v.play()
  return true
})()`

/** o último quadro do vídeo em ${SCENE_SIZE.width}x${SCENE_SIZE.height} pontos RGB; null se a captura acabou */
const GRAB = `(() => {
  const v = document.getElementById('v'), t = v.srcObject && v.srcObject.getVideoTracks()[0]
  if (!t || t.readyState !== 'live' || !v.videoWidth) return null
  const c = window.c ??= Object.assign(document.createElement('canvas'), { width: ${SCENE_SIZE.width}, height: ${SCENE_SIZE.height} })
  const x = window.x ??= c.getContext('2d', { willReadFrequently: true })
  x.drawImage(v, 0, 0, c.width, c.height)
  const d = x.getImageData(0, 0, c.width, c.height).data, rgb = []
  for (let i = 0; i < d.length; i += 4) rgb.push(d[i], d[i + 1], d[i + 2])
  return rgb
})()`

/**
 * Captura do ecrã para a luz do jogo: uma janela escondida com um vídeo pequeno, de onde se tiram
 * poucos pontos. No PC do João uma leitura assim custa 0,4 ms; pedir uma miniatura custava 420 ms.
 */
export function createLightWindow(opts: {
  /** há overlay ou widgets à vista; sem eles a captura fecha, para não gastar nem segurar a app aberta */
  wanted(): boolean
}): { grab(displayId: number): Promise<SceneLight | null>; close(): void } {
  let win: BrowserWindow | null = null
  let display: number | null = null
  let check: ReturnType<typeof setInterval> | null = null

  function close(): void {
    if (check) clearInterval(check)
    check = null
    display = null
    if (win && !win.isDestroyed()) win.destroy()
    win = null
  }

  async function open(id: number): Promise<BrowserWindow | null> {
    close()
    const all = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    const src = all.find((s) => s.display_id === String(id)) ?? (all.length === 1 ? all[0] : null)
    if (!src) return null
    // sessão à parte, só na memória, que só pode capturar o ecrã
    const ses = session.fromPartition('gambit-luz')
    ses.setPermissionRequestHandler((_w, p, done) => done(p === 'media' || p === 'display-capture'))
    const w = (win = new BrowserWindow({
      show: false, width: 200, height: 120, skipTaskbar: true, focusable: false,
      webPreferences: { session: ses, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
    }))
    const dev = process.env.ELECTRON_RENDERER_URL
    if (dev) await w.loadURL(`${dev}/luz.html`)
    else await w.loadFile(join(__dirname, '../renderer/luz.html'))
    await w.webContents.executeJavaScript(start(src.id))
    display = id
    return w
  }

  return {
    async grab(id) {
      try {
        const w = win && !win.isDestroyed() && display === id ? win : await open(id)
        const rgb = w ? ((await w.webContents.executeJavaScript(GRAB)) as number[] | null) : null
        if (!rgb) { close(); return null }
        check ??= setInterval(() => { if (!opts.wanted()) close() }, LIGHT_CHECK_MS)
        return { ...SCENE_SIZE, rgb }
      } catch (e) {
        close()
        throw e
      }
    },
    close
  }
}
