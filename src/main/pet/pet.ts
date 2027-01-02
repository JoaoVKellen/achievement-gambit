import { BrowserWindow, Menu, nativeImage, screen, systemPreferences, type MenuItemConstructorOptions } from 'electron'
import { join } from 'path'
import { PetBrain, type PetOptions, type PetWorld, type Platform, type Rect } from '../../shared/pet/brain'
import { PET_EVENT_CHANNEL, type PetEvent } from '../../shared/pet/events'
import { MISCHIEF_TEXT, PACE_SECONDS, PETS, PET_IDS, petAsks, petMay, type PetApp, type PetId, type PetPointer, type PetSettings } from '../../shared/pet/settings'
import { Grip, type GripEvent } from './grip'
import { coversScreen, ledges, mayTouch, visibleEnough, type DesktopWindow, type Screen } from './rules'
import { loadWin32, type Win32 } from './win32'

export interface PetState {
  /** há um jogo aberto */
  game: boolean
  /** e está à frente */
  front: boolean
  /** viu-se mesmo a janela do jogo à frente; false: a app não a reconhece */
  sure?: boolean
  overlayOpen: boolean
}
/** O pet está no ecrã? `busy`: vídeo, apresentação ou outro jogo em ecrã inteiro. */
export function petShows(s: Pick<PetSettings, 'pet' | 'place'>, st: PetState, busy: boolean): boolean {
  if (!s.pet) return false
  const inGame = st.game && st.front
  if (busy && !inGame && !st.overlayOpen) return false
  return s.place === 'sempre' || (s.place === 'overlay' ? st.overlayOpen : inGame || (st.game && st.overlayOpen))
}

export interface Pet {
  /** as opções mudaram */
  refresh(): void
  update(s: Partial<PetState>): void
  celebrate(): void
  pointer(kind: PetPointer): void
  /** o rato está em cima do desenho */
  over(on: boolean): void
  /** apps abertas, para a lista das que nenhum pet toca */
  apps(): PetApp[]
  /** faz já a traquinice, se puder */
  mischief(): boolean
  /** devolve as janelas aos seus sítios */
  restore(): void
  destroy(): void
}

const ICE_MS = 20_000, SWALLOW_MS = 1050, SCAN_MS = 500

export function createPet(opts: {
  preload: string
  settings(): PetSettings
  save(p: Partial<PetSettings>): void
  /** já se abriu este pet */
  isOpen(id: PetId): boolean
  /** a janela principal existe (à vista ou escondida); sem ela, o pet não segura a app aberta */
  alive(): boolean
  openSettings(): void
  /** widgets fixos à vista por cima do jogo */
  widgets(): Promise<Rect[]>
}): Pet {
  /** as opções, lidas outra vez só quando mudam */
  let prefs = opts.settings()
  let win: BrowserWindow | null = null
  let fx: BrowserWindow | null = null
  let brain: PetBrain | null = null
  let w32: Win32 | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let last = 0, scanned = 0
  let world: PetWorld = { area: { left: 0, top: 0, right: 1, bottom: 1 }, platforms: [], targets: [], game: false }
  let widgetRects: Rect[] = []
  let busy = false, over = false, raised = 0
  const grip = new Grip()
  /** o rato no corpo (visto aqui, sem esperar pelo desenho) e num ponto pintado do desenho */
  let body = false, paint = false
  const state: PetState = { game: false, front: true, overlayOpen: false }
  const used = new Map<string, number>()
  let foreground = 0
  /** a janela em que o pet está a mexer: o sítio que se lhe deu, sem esperar que o Windows o confirme */
  let moving: { id: string; rect: Rect; from: Rect; steps: number } | null = null
  /** onde estava cada janela mexida, e onde o pet a deixou */
  const homes = new Map<string, { home: Rect; left: Rect }>()
  let ice: { id: string; until: number; whole: boolean; /** a janela gelada */ rect: Rect; /** a janela do efeito, com folga para o sopro */ bounds: Rect } | null = null
  let fxTimer: ReturnType<typeof setTimeout> | null = null

  const scale = (): number => screen.getPrimaryDisplay().scaleFactor
  const toDip = (r: Rect): Rect => { const s = scale(); return { x: r.x / s, y: r.y / s, w: r.w / s, h: r.h / s } }
  const display = (): Screen => {
    const d = screen.getPrimaryDisplay(), a = d.workArea, b = d.bounds
    return { area: { left: a.x, top: a.y, right: a.x + a.width, bottom: a.y + a.height }, full: { x: b.x, y: b.y, w: b.width, h: b.height } }
  }
  const send = (w: BrowserWindow | null, e: PetEvent): void => { if (w && !w.isDestroyed()) w.webContents.send(PET_EVENT_CHANNEL, e) }

  function make(page: string): BrowserWindow {
    const w = new BrowserWindow({
      width: 10, height: 10, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: page === 'pet', hasShadow: false, thickFrame: false, show: false, title: 'Ourox',
      webPreferences: { preload: opts.preload, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false }
    })
    if (page === 'pet') w.setAlwaysOnTop(true, 'screen-saver')
    w.setIgnoreMouseEvents(true)
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    w.webContents.on('will-navigate', (e) => e.preventDefault())
    const dev = process.env['ELECTRON_RENDERER_URL']
    if (dev) void w.loadURL(`${dev}?pet=${page}`)
    else void w.loadFile(join(__dirname, '../renderer/index.html'), { search: `pet=${page}` })
    return w
  }

  // ---- as janelas do PC

  const context = (now: number) => ({ screen: display(), usedAt: (id: string) => used.get(id) ?? -1e12, now, safeApps: prefs.safeApps, ownPid: process.pid })
  function windows(): DesktopWindow[] {
    if (!w32) return []
    return w32.list()
      // do Ourox só conta a janela principal: as outras são o overlay, os avisos e o próprio pet
      .filter((w) => w.pid !== process.pid || (!w.topmost && w.hwnd !== handle(fx)))
      .map((w) => ({ id: String(w.hwnd), pid: w.pid, exe: w32!.exe(w.pid), title: w.title, rect: toDip(w.rect), maximized: w.maximized, topmost: w.topmost }))
  }
  function noteUse(now: number): void {
    if (!w32) return
    const f = w32.foreground()
    // a que está à frente está sempre em uso, também quando se está só a ler ou a ver
    if (f) used.set(String(f), now)
    if (f !== foreground && ice && ice.id === String(f)) thaw(true)
    // a que deixou de estar à frente também acabou de ser usada
    if (foreground && f !== foreground) used.set(String(foreground), now)
    foreground = f
    if (used.size > 400) for (const [id, t] of used) if (now - t > 60_000) used.delete(id)
  }

  /** O jogo tapa mesmo o ambiente de trabalho? Quando a app não reconhece a janela dele, só conta um ecrã inteiro. */
  function gameOnTop(full: Rect): boolean {
    if (!state.game || !state.front) return false
    if (state.sure || state.overlayOpen || !w32) return true
    const f = w32.foreground(), w = w32.list().find((x) => x.hwnd === f)
    return !!w && w.pid !== process.pid && !w.maximized && coversScreen(toDip(w.rect), full)
  }
  function scan(now: number): void {
    scanned = now
    const s = prefs, inGame = state.game && state.front, scr = display()
    busy = !inGame && !!w32 && w32.busy()
    noteUse(now)
    if (gameOnTop(scr.full)) {
      void opts.widgets().then((r) => { widgetRects = r }).catch(() => { widgetRects = [] })
      const platforms = widgetRects.filter((r) => r.w >= 60 && r.y - s.size * 1.1 > scr.full.y).map((r, i): Platform => ({ id: `widget${i}`, x: r.x, y: r.y, w: r.w }))
      const f = scr.full
      world = { area: { left: f.x, top: f.y, right: f.x + f.w, bottom: f.y + f.h - 2 }, platforms, targets: [], game: true, touch: state.overlayOpen }
    } else {
      const list = windows(), m = petMay(s), c = context(now)
      // com um jogo aberto, mesmo noutra janela, ninguém mexe em nada
      const free = m && !state.game && !busy && !state.overlayOpen && !ice
      world = {
        area: scr.area, platforms: ledges(list, scr, s.size), game: false,
        targets: free ? list.filter((w, i) => mayTouch(w, m, c) && visibleEnough(i, list)).map((w) => ({ id: w.id, ...w.rect })) : []
      }
      if (ice?.whole) followIce(now)
    }
  }

  const hands = {
    rect(id: string): Rect | null {
      const h = Number(id)
      if (!w32 || !Number.isFinite(h)) return null
      const raw = w32.rect(h)
      if (!raw) { moving = null; return null }
      // passou a ser usada a meio: larga-a
      if (brain?.busy && w32.foreground() === h && (foreground !== h || w32.idleMs() < 1000)) { used.set(id, Date.now()); foreground = h; moving = null; return null }
      const r = toDip(raw)
      if (moving?.id !== id) return r
      // há janelas que não se deixam mudar de sítio
      if (moving.steps > 20 && Math.abs(r.x - moving.from.x) + Math.abs(r.y - moving.from.y) < 2 && Math.abs(moving.rect.x - moving.from.x) + Math.abs(moving.rect.y - moving.from.y) > 10) { moving = null; homes.delete(id); return null }
      return moving.rect
    },
    move(id: string, x: number, y: number): boolean {
      const h = Number(id), cur = hands.rect(id)
      if (!w32 || !cur) return false
      if (moving?.id !== id) moving = { id, rect: cur, from: cur, steps: 0 }
      const s = scale(), to = { ...cur, x, y }
      const known = homes.get(id)
      homes.set(id, { home: known && near(known.left, cur) ? known.home : cur, left: to })
      moving.rect = to
      moving.steps++
      return w32.move(h, x * s, y * s)
    },
    swallow(id: string, mouth: { x: number; y: number }, dir: 1 | -1): void {
      if (!w32) return
      const h = Number(id), raw = w32.rect(h)
      if (!raw) return
      const r = toDip(raw), shot = w32.capture(h)
      let image: string | null = null
      if (shot) {
        const full = nativeImage.createFromBitmap(shot.data, { width: shot.width, height: shot.height })
        image = `data:image/jpeg;base64,${(shot.width > 1200 ? full.resize({ width: 1200 }) : full).toJPEG(82).toString('base64')}`
      }
      const b = around(r, mouth)
      stage(b, true)
      send(fx, { k: 'aspirar', image, rect: local(r, b), mouth: { x: mouth.x - b.x, y: mouth.y - b.y }, dir, ms: SWALLOW_MS })
      // a verdadeira sai quando a imagem já está por cima dela
      setTimeout(() => w32?.minimize(h), 60)
      fxTimer = setTimeout(clearStage, SWALLOW_MS + 150)
    },
    ice(id: string, level: number, mouth: { x: number; y: number } | null): void {
      const r = hands.rect(id)
      if (!r) return
      const whole = mouth === null
      if (!ice || ice.id !== id) {
        const b = mouth ? around(r, mouth) : r
        ice = { id, until: 0, whole: false, rect: r, bounds: b }
        stage(b, false)
      }
      if (whole && !ice.whole) {
        ice.whole = true
        ice.until = Date.now() + ICE_MS
        // inteiro, o gelo apanha o clique que o parte; recorta-se a janela em vez de a encolher, para o desenho não saltar
        const l = local(ice.rect, ice.bounds)
        fx?.setShape([{ x: Math.round(l.x), y: Math.round(l.y), width: Math.round(l.w), height: Math.round(l.h) }])
        fx?.setIgnoreMouseEvents(false)
      }
      const b = ice.bounds
      if (fx && w32) w32.placeAbove(handle(fx), Number(id))
      send(fx, { k: 'gelo', level, rect: local(r, b), mouth: mouth && { x: mouth.x - b.x, y: mouth.y - b.y } })
    }
  }
  const near = (a: Rect, b: Rect): boolean => Math.abs(a.x - b.x) < 6 && Math.abs(a.y - b.y) < 6

  // ---- a janela do gelo e da janela aspirada: só existe enquanto dura

  const handle = (w: BrowserWindow | null): number => {
    if (!w || w.isDestroyed()) return 0
    const b = w.getNativeWindowHandle()
    return b.length >= 8 ? Number(b.readBigUInt64LE()) : b.length >= 4 ? b.readUInt32LE() : 0
  }
  const local = (r: Rect, b: Rect): Rect => ({ x: r.x - b.x, y: r.y - b.y, w: r.w, h: r.h })
  /** a janela e a boca, com folga para o que voa entre as duas, sem nunca cobrir o ecrã todo */
  function around(r: Rect, m: { x: number; y: number }): Rect {
    const f = display().full, pad = 40
    const x = Math.max(f.x, Math.min(r.x, m.x) - pad), y = Math.max(f.y, Math.min(r.y, m.y) - pad)
    return { x, y, w: Math.min(f.x + f.w, Math.max(r.x + r.w, m.x) + pad) - x, h: Math.min(f.y + f.h - 1, Math.max(r.y + r.h, m.y) + pad) - y }
  }
  function stage(b: Rect, front: boolean): void {
    if (fxTimer) { clearTimeout(fxTimer); fxTimer = null }
    if (!fx || fx.isDestroyed()) fx = make('efeitos')
    fx.setIgnoreMouseEvents(true)
    fx.setShape([])
    fx.setAlwaysOnTop(front, 'screen-saver')
    fx.setBounds({ x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.w), height: Math.round(b.h) })
    if (!fx.isVisible()) fx.showInactive()
    if (front && win && !win.isDestroyed()) win.moveTop()
  }
  function clearStage(): void {
    if (fxTimer) { clearTimeout(fxTimer); fxTimer = null }
    ice = null
    if (!fx || fx.isDestroyed()) return
    send(fx, { k: 'limpar' })
    fx.setIgnoreMouseEvents(true)
    fx.hide()
  }
  function thaw(melt: boolean): void {
    if (!ice) return
    ice = null
    if (fx && !fx.isDestroyed()) { fx.setIgnoreMouseEvents(true); fx.setShape([]) }
    send(fx, { k: 'partir', melt })
    if (fxTimer) clearTimeout(fxTimer)
    fxTimer = setTimeout(clearStage, 700)
  }
  /** o gelo acompanha a janela, e derrete se ela sair */
  function followIce(now: number): void {
    if (!ice || !w32 || !fx || fx.isDestroyed()) return
    const raw = w32.rect(Number(ice.id))
    if (!raw) return clearStage()
    if (now > ice.until) return thaw(true)
    const r = toDip(raw)
    if (Math.abs(r.w - ice.rect.w) + Math.abs(r.h - ice.rect.h) > 4) return thaw(true)
    if (!near(r, ice.rect)) {
      const b = { ...ice.bounds, x: ice.bounds.x + r.x - ice.rect.x, y: ice.bounds.y + r.y - ice.rect.y }
      ice.rect = r
      ice.bounds = b
      fx.setBounds({ x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.w), height: Math.round(b.h) })
    }
    w32.placeAbove(handle(fx), Number(ice.id))
  }

  function restore(): void {
    if (!w32) return
    brain?.stop()
    moving = null
    const s = scale()
    for (const [id, { home, left }] of homes) {
      const raw = w32.rect(Number(id))
      // se a pessoa já a mudou de sítio, fica onde ela a pôs
      if (raw && near(toDip(raw), left)) w32.move(Number(id), home.x * s, home.y * s)
    }
    homes.clear()
    thaw(true)
  }

  // ---- a janela do pet

  function box(size: number): { w: number; h: number; ax: number; ay: number } {
    const k = size / 268
    return { w: Math.ceil(400 * k + 180), h: Math.ceil(455 * k + 110), ax: Math.round(200 * k + 90), ay: Math.ceil(455 * k + 90) }
  }
  function options(s: PetSettings): PetOptions {
    let calm = false
    try { calm = systemPreferences.getAnimationSettings().prefersReducedMotion } catch { /* sem essa informação, mexe-se */ }
    return { pet: s.pet ?? 'kitsu', size: s.size, quiet: s.quiet, may: petMay(s), every: PACE_SECONDS[s.pace], calm }
  }

  function tick(): void {
    timer = null
    const s = prefs
    if (!s.pet || !opts.alive()) return stop()
    const now = Date.now()
    if (now - scanned >= SCAN_MS) scan(now)
    if (!petShows(s, state, busy)) {
      if (brain?.busy) brain.stop()
      // escondido, ninguém via o gelo derreter
      if (ice) thaw(true)
      if (win && !win.isDestroyed() && win.isVisible()) win.hide()
      if (!busy) return // volta a acordar em refresh() ou update()
      timer = setTimeout(tick, 1000)
      return
    }
    if (!win || win.isDestroyed()) { win = make('pet'); over = body = paint = false }
    if (!brain) brain = new PetBrain(options(s), world, hands)
    const dt = Math.min(0.17, (now - last) / 1000 || 0.03), b = box(s.size), cur = screen.getCursorScreenPoint()
    last = now
    // a janela onde está sentado pode estar a ser arrastada: segue-a sem esperar pela leitura seguinte
    if (brain.on && w32 && !world.game) {
      const p = world.platforms.find((x) => x.id === brain!.on), raw = p && w32.rect(Number(p.id))
      if (p && raw) {
        const r = toDip(raw), dx = r.x - p.x
        p.x = r.x; p.y = r.y; p.w = r.w
        if (p.from !== undefined) p.from += dx
        if (p.to !== undefined) p.to += dx
      } else if (p) world.platforms = world.platforms.filter((x) => x !== p)
    }
    brain.setWorld(world)
    if (w32) feel(grip.look(cur, w32.mainDown(), w32.mouseDown(), now), cur)
    else if (grip.held) feel(grip.look(cur, false, false, now), cur)
    brain.pointer(cur.x, cur.y, over && !grip.held)
    // passos curtos: um atraso não faz o pet atravessar o chão
    for (let left = dt; left > 1e-4; left -= 0.04) brain.step(Math.min(left, 0.04))
    if (!brain.busy && moving) moving = null
    // interrompido a meio do sopro: o gelo que já havia não pode ficar
    if (ice && !ice.whole && brain.state !== 'sopra') thaw(true)
    const f = brain.frame(), ground = f.hang === null ? f.y : f.y + s.size
    // o pulo é desenhado dentro da janela, que só segue os pés
    const ox = Math.round(f.x - b.ax), oy = Math.round((f.hang === null ? brain.y : ground) - b.ay)
    win.setBounds({ x: ox, y: oy, width: b.w, height: b.h })
    if (!win.isVisible() && !win.webContents.isLoading()) { win.showInactive(); win.moveTop() }
    const inside = cur.x >= ox && cur.x < ox + b.w && cur.y >= oy && cur.y < oy + b.h
    const mine = !world.game || !!world.touch
    body = inside && mine && brain.touches(cur.x, cur.y)
    if (!inside || !mine) paint = false
    if (!grip.held) setOver(body || paint)
    grip.aim(over && mine && mouseIsOurs(now) ? { x: cur.x, y: cur.y } : null, now)
    send(win, { k: 'quadro', frame: f, wear: s.wear[s.pet], ox, oy, cursor: inside && mine ? { x: cur.x - ox, y: cur.y - oy } : null })
    nap(now + (inside ? 1 / 60 : brain.wait) * 1000, inside, { x: ox, y: oy, width: b.w, height: b.h })
  }
  /** espera pelo quadro seguinte, mas acorda logo que o rato chega ao pé do pet */
  function nap(until: number, inside: boolean, b: Electron.Rectangle): void {
    const left = until - Date.now()
    timer = setTimeout(() => {
      timer = null
      if (left > 25 && !inside) {
        const c = screen.getCursorScreenPoint()
        if (c.x < b.x || c.x >= b.x + b.width || c.y < b.y || c.y >= b.y + b.height) return nap(until, inside, b)
      }
      tick()
    }, Math.max(8, Math.min(left, 25)))
  }
  function wake(): void {
    if (timer) clearTimeout(timer)
    scanned = 0
    timer = setTimeout(tick, 0)
  }
  function stop(): void {
    if (timer) { clearTimeout(timer); timer = null }
    clearStage()
    if (win && !win.isDestroyed()) win.destroy()
    if (fx && !fx.isDestroyed()) fx.destroy()
    win = fx = null
    brain = null
    over = body = paint = false
    grip.reset()
  }
  function setOver(on: boolean): void {
    if (on === over) return
    over = on
    if (win && !win.isDestroyed()) win.setIgnoreMouseEvents(!on)
  }
  /** o rato está em cima do pet: é a janela dele que apanha o clique, ou está outra por cima? */
  function mouseIsOurs(now: number): boolean {
    if (!w32 || !win || w32.underMouse() === handle(win)) return true
    // um clique no overlay põe-no à frente do pet, que continua a ver-se através dele
    if (state.overlayOpen && !grip.held && now - raised > 200) { raised = now; win.moveTop() }
    return false
  }
  function feel(e: GripEvent | null, cur: { x: number; y: number }): void {
    if (!brain || !e) return
    if (e === 'arrasta') { brain.pointer(cur.x, cur.y, false); brain.grab() }
    else if (e === 'largou') brain.release()
    else brain.poke()
  }

  function menu(): void {
    const s = prefs
    if (!s.pet || !brain || !win || win.isDestroyed()) return
    const m = petMay(s), able = m && !state.game
    const items: MenuItemConstructorOptions[] = [
      { label: 'Dar uma bolacha', click: () => brain?.eat() },
      { label: 'Dar banho', click: () => brain?.bathe() },
      ...(m ? [{ label: MISCHIEF_TEXT[m].now, enabled: !!able && world.targets.length > 0, click: () => void brain?.mischief() }] : []),
      ...(petAsks(s) ? [{ label: `Deixar ${MISCHIEF_TEXT[petAsks(s)!].asks}…`, click: opts.openSettings }] : []),
      { type: 'separator' },
      { label: 'Repor janelas', enabled: homes.size > 0 || !!ice, click: restore },
      { label: 'Sossegado', type: 'checkbox', checked: s.quiet, click: () => opts.save({ quiet: !s.quiet }) },
      { label: 'Trocar de pet', submenu: PET_IDS.filter((id) => opts.isOpen(id)).map((id) => ({ label: PETS[id].name, type: 'radio' as const, checked: id === s.pet, click: () => opts.save({ pet: id }) })) },
      { type: 'separator' },
      { label: 'Opções do pet', click: opts.openSettings },
      { label: 'Tirar do ecrã', click: () => opts.save({ pet: null }) }
    ]
    Menu.buildFromTemplate(items).popup({ window: win })
  }

  void loadWin32().then((w) => { w32 = w; if (timer || prefs.pet) wake() })

  return {
    refresh() {
      const s = (prefs = opts.settings())
      if (!s.pet) return stop()
      brain?.setOptions(options(s))
      if (ice && petMay(s) !== 'congelar') thaw(true)
      wake()
    },
    update(s) {
      if ((Object.keys(s) as (keyof PetState)[]).every((k) => state[k] === s[k])) return
      Object.assign(state, s)
      if (state.game && ice) thaw(true)
      if (!prefs.pet) return
      wake()
      // o overlay abre por cima de tudo: o pet volta a ficar à frente dele
      if (s.overlayOpen) setTimeout(() => { if (win && !win.isDestroyed() && win.isVisible()) win.moveTop() }, 250)
    },
    celebrate: () => brain?.celebrate(),
    pointer(kind) {
      if (kind === 'gelo') return thaw(false)
      if (kind === 'menu') return menu()
      if (kind === 'largar') return feel(grip.released(!!w32?.mouseDown()), screen.getCursorScreenPoint())
      grip.pressed(Date.now())
    },
    over(on) { paint = on; if (!grip.held) setOver(body || paint) },
    apps() {
      const seen = new Map<string, string>()
      for (const w of windows()) if (w.exe && w.pid !== process.pid && !seen.has(w.exe)) seen.set(w.exe, w.title)
      return [...seen].map(([exe, title]) => ({ exe, title }))
    },
    mischief: () => brain?.mischief() ?? false,
    restore,
    destroy: stop
  }
}
