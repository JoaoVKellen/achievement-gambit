import type { ActivityPhase, ActivityView, Platform } from '../shared/api'

/** Campos do appmanifest_<appid>.acf da Steam que dizem como vai a instalação. */
export interface SteamManifestState {
  flags: number
  bytesToDownload: number
  bytesDownloaded: number
  bytesToStage: number
  bytesStaged: number
}

const FLAG_FULLY_INSTALLED = 4
/** UpdateRequired, UpdateRunning, UpdatePaused, UpdateStarted, Preallocating, Downloading, Staging, Committing */
const FLAGS_BUSY = 2 | 256 | 512 | 1024 | 524288 | 1048576 | 2097152 | 4194304

export function steamInstallProgress(m: SteamManifestState | null): {
  phase: Extract<ActivityPhase, 'a-abrir' | 'a-instalar' | 'instalado'>
  percent: number | null
  done: number | null
  total: number | null
} {
  // sem manifesto: a Steam ainda está à espera de confirmares a instalação
  if (!m) return { phase: 'a-abrir', percent: null, done: null, total: null }
  if ((m.flags & FLAG_FULLY_INSTALLED) !== 0 && (m.flags & FLAGS_BUSY) === 0) {
    return { phase: 'instalado', percent: 100, done: null, total: null }
  }
  const [done, total] =
    m.bytesToDownload > 0 ? [m.bytesDownloaded, m.bytesToDownload] : m.bytesToStage > 0 ? [m.bytesStaged, m.bytesToStage] : [0, 0]
  if (total <= 0) return { phase: 'a-instalar', percent: null, done: null, total: null }
  return { phase: 'a-instalar', percent: Math.max(0, Math.min(99, Math.floor((done / total) * 100))), done, total }
}

export interface ActivityDeps {
  /** milissegundos */
  now(): number
  /** estado do appmanifest da Steam (null se ainda não existe) */
  readSteamManifest(appId: string): Promise<SteamManifestState | null>
  /** volta a ler os jogos instalados neste PC (detetores das lojas) */
  refreshInstalled(): Promise<void>
  isInstalled(gameId: number): boolean
  /** estado do vigia de sessões: à espera que o jogo abra, a correr, ou sem vigia */
  playStatus(gameId: number): 'waiting' | 'running' | null
  /** a biblioteca mudou (um jogo acabou de instalar) */
  onInstalled(): void
}

export interface ActivityStart {
  gameId: number
  gameName: string
  steamAppId: number | null
  coverUrl: string | null
  platform: Platform
  platformGameId: string
  kind: 'install' | 'play'
}

interface Entry extends ActivityView {
  platformGameId: string
  startedAt: number
  /** quando sai do ecrã (fases finais) */
  endAt: number | null
  sawWaiting: boolean
}

/** Tempo que as fases finais ficam no ecrã. */
export const DONE_SHOW_MS = 8000
const PLAYING_SHOW_MS = 5000
/** "O jogo não abriu" fica até ser fechado (no máximo 10 min): costuma pedir uma ação na loja */
const NO_SIGNAL_SHOW_MS = 10 * 60 * 1000
/** Sem vigia de sessões (jogo sem pasta conhecida): só um "A iniciar…" curto. */
const PLAY_NO_WATCH_MS = 12000
/** Instalações das outras lojas: a cada 30 s volta a ver se o jogo já aparece instalado. */
export const REFRESH_EVERY_MS = 30_000
const INSTALL_MAX_MS = 4 * 60 * 60 * 1000

/**
 * Pop-up discreto de Instalar e Jogar: segue o que o launcher oficial está a fazer em segundo plano.
 * Progresso real só na Steam (appmanifest); nas outras lojas fica "A instalar…" até o jogo aparecer instalado.
 */
export class ActivityTracker {
  private items: Entry[] = []
  private seq = 0
  private busy = false
  private lastRefresh = 0

  constructor(private deps: ActivityDeps) {}

  start(a: ActivityStart): void {
    const now = this.deps.now()
    // um pop-up por jogo: um novo pedido substitui o anterior
    this.items = this.items.filter((i) => i.gameId !== a.gameId)
    if (a.kind === 'install' && a.platform !== 'steam') this.lastRefresh = now
    this.items.push({
      ...a,
      id: ++this.seq,
      phase: a.kind === 'play' ? 'a-iniciar' : a.platform === 'steam' ? 'a-abrir' : 'a-instalar',
      percent: null,
      bytesDone: null,
      bytesTotal: null,
      startedAt: now,
      endAt: null,
      sawWaiting: false
    })
  }

  list(): ActivityView[] {
    return this.items.map(({ id, gameId, gameName, steamAppId, coverUrl, platform, kind, phase, percent, bytesDone, bytesTotal }) => ({
      id, gameId, gameName, steamAppId, coverUrl, platform, kind, phase, percent, bytesDone, bytesTotal
    }))
  }

  dismiss(id: number): void {
    this.items = this.items.filter((i) => i.id !== id)
  }

  hasActive(): boolean {
    return this.items.length > 0
  }

  /** Nunca lança. Devolve true se algo mudou. */
  async tick(): Promise<boolean> {
    if (this.busy || this.items.length === 0) return false
    this.busy = true
    let changed = false
    try {
      const now = this.deps.now()
      const before = JSON.stringify(this.list())
      let refreshedNow = false
      for (const it of [...this.items]) {
        try {
          if (it.endAt !== null) {
            if (now >= it.endAt) this.dismiss(it.id)
            // o jogo acabou por abrir (resolveste na loja): o aviso dá lugar ao "Bom jogo!"
            else if (it.phase === 'sem-sinal' && this.deps.playStatus(it.gameId) === 'running') {
              it.phase = 'a-jogar'
              it.endAt = now + PLAYING_SHOW_MS
            }
            continue
          }
          if (it.kind === 'play') {
            const s = this.deps.playStatus(it.gameId)
            if (s === 'running') {
              it.phase = 'a-jogar'
              it.endAt = now + PLAYING_SHOW_MS
            } else if (s === 'waiting') {
              it.sawWaiting = true
            } else if (it.sawWaiting) {
              // o vigia desistiu: o jogo não abriu a tempo
              it.phase = 'sem-sinal'
              it.endAt = now + NO_SIGNAL_SHOW_MS
            } else if (now - it.startedAt > PLAY_NO_WATCH_MS) {
              this.dismiss(it.id)
            }
            continue
          }
          if (now - it.startedAt > INSTALL_MAX_MS) {
            this.dismiss(it.id)
            continue
          }
          if (it.platform === 'steam') {
            const p = steamInstallProgress(await this.deps.readSteamManifest(it.platformGameId))
            it.phase = p.phase
            it.percent = p.percent
            it.bytesDone = p.done
            it.bytesTotal = p.total
            if (p.phase === 'instalado') {
              it.endAt = now + DONE_SHOW_MS
              await this.deps.refreshInstalled()
              this.deps.onInstalled()
            }
          } else {
            if (!refreshedNow && now - this.lastRefresh >= REFRESH_EVERY_MS) {
              refreshedNow = true
              this.lastRefresh = now
              await this.deps.refreshInstalled()
            }
            if (this.deps.isInstalled(it.gameId)) {
              it.phase = 'instalado'
              it.endAt = now + DONE_SHOW_MS
              this.deps.onInstalled()
            }
          }
        } catch {
          // um jogo com erro não pára os outros
        }
      }
      changed = JSON.stringify(this.list()) !== before
    } catch {
      // tick nunca lança
    } finally {
      this.busy = false
    }
    return changed
  }
}
