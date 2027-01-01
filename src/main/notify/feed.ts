import { isConsole, isOwnTheme, type ToastShape } from '../../shared/appStyle'
import type { Db } from '../db/database'
import { mainGenre } from '../genres'
import * as repo from '../db/repo'
import { rarityTier } from '../xp/rules'
import { TOAST_POSITIONS, type GenreKey, type NotificationSettings, type RarityTier, type ToastPayload, type ToastPosition } from '../../shared/api'
import { SOUND_CHOICES, type SoundChoice } from '../../shared/sounds'

export interface NewUnlock {
  gameName: string
  name: string
  description: string | null
  iconUrl: string | null
  xp: number
  rarityTier: RarityTier
  rarityPct: number | null
  genre?: GenreKey
  imageUrl?: string
}

/** Desbloqueios mais antigos do que isto não dão pop-up (históricos vindos de uma recolha). */
export const MAX_AGE_SEC = 24 * 60 * 60
/** Mais do que isto de uma vez: mostra os primeiros e um resumo. */
export const MAX_SINGLE = 3

/**
 * Lê os desbloqueios novos desde a última leitura e marca-os como vistos.
 * Antes da primeira recolha completa (prime) não devolve nada: a biblioteca inteira
 * a entrar pela primeira vez não pode virar centenas de pop-ups.
 */
export function takeNewUnlocks(db: Db, nowSec: number, opts: { prime?: boolean } = {}): NewUnlock[] {
  const last = Number(repo.getSyncState(db, 'notif_feed_last') ?? '0') || 0
  const rows = db
    .prepare(
      `SELECT f.id AS feedId, g.name AS gameName, a.name, a.description, a.icon_url AS iconUrl, a.xp,
              a.rarity_pct AS rarityPct, u.unlocked_at AS unlockedAt, g.cover_url AS coverUrl,
              (SELECT p.platform_game_id FROM game_platforms p WHERE p.game_id = g.id AND p.platform = 'steam' LIMIT 1) AS appId
       FROM unlock_feed f
       JOIN achievements a ON a.id = f.achievement_id
       JOIN games g ON g.id = a.game_id
       JOIN unlocks u ON u.achievement_id = a.id
       WHERE f.id > ? ORDER BY f.id`
    )
    .all(last) as {
    feedId: number
    gameName: string
    name: string
    description: string | null
    iconUrl: string | null
    xp: number
    rarityPct: number | null
    unlockedAt: number
    coverUrl: string | null
    appId: string | null
  }[]
  const top = db.prepare('SELECT MAX(id) AS m FROM unlock_feed').get() as { m: number | null }
  const max = Math.max(last, top.m ?? 0)
  repo.setSyncState(db, 'notif_feed_last', String(max))
  db.prepare('DELETE FROM unlock_feed WHERE id <= ?').run(max)

  const primed = repo.getSyncState(db, 'notif_primed') === '1'
  if (opts.prime && !primed) repo.setSyncState(db, 'notif_primed', '1')
  if (!primed) return []
  const genreOf = mainGenre(db)
  return rows
    .filter((r) => r.unlockedAt >= nowSec - MAX_AGE_SEC)
    .map((r) => ({
      gameName: r.gameName,
      name: r.name,
      description: r.description,
      iconUrl: r.iconUrl,
      xp: r.xp,
      rarityTier: rarityTier(r.rarityPct),
      rarityPct: r.rarityPct,
      genre: genreOf(r.appId === null ? null : Number(r.appId)),
      imageUrl: r.appId !== null ? `https://cdn.cloudflare.steamstatic.com/steam/apps/${r.appId}/header.jpg` : r.coverUrl ?? undefined
    }))
}

/** Os pop-ups a mostrar: até 3 um a um; mais do que isso, os 2 primeiros e um resumo do resto. */
export function toastsFor(unlocks: NewUnlock[], dark: boolean): ToastPayload[] {
  const one = (u: NewUnlock): ToastPayload => ({ kind: 'unlock', ...u, dark })
  if (unlocks.length <= MAX_SINGLE) return unlocks.map(one)
  const rest = unlocks.slice(2)
  return [...unlocks.slice(0, 2).map(one), { kind: 'summary', count: rest.length, xp: rest.reduce((n, u) => n + u.xp, 0), dark }]
}

export const DEFAULT_SOUND: SoundChoice = 'bolha'
export const DEFAULT_VOLUME = 70

export function readNotificationSettings(db: Db): NotificationSettings {
  const pos = repo.getSyncState(db, 'notif_position')
  const sound = repo.getSyncState(db, 'notif_sound')
  const vol = Number(repo.getSyncState(db, 'notif_volume'))
  return {
    enabled: repo.getSyncState(db, 'notif_enabled') !== '0',
    position: TOAST_POSITIONS.includes(pos as ToastPosition) ? (pos as ToastPosition) : 'inferior-direito',
    sound: SOUND_CHOICES.includes(sound as SoundChoice) ? (sound as SoundChoice) : DEFAULT_SOUND,
    volume: repo.getSyncState(db, 'notif_volume') !== null && Number.isFinite(vol) ? Math.max(0, Math.min(100, Math.round(vol))) : DEFAULT_VOLUME
  }
}

export function saveNotificationSettings(db: Db, n: NotificationSettings): void {
  if (
    !n ||
    typeof n.enabled !== 'boolean' ||
    !TOAST_POSITIONS.includes(n.position) ||
    !SOUND_CHOICES.includes(n.sound) ||
    typeof n.volume !== 'number' ||
    !Number.isFinite(n.volume) ||
    n.volume < 0 ||
    n.volume > 100
  ) {
    throw new Error('Definições de notificação inválidas')
  }
  repo.setSyncState(db, 'notif_enabled', n.enabled ? '1' : '0')
  repo.setSyncState(db, 'notif_position', n.position)
  repo.setSyncState(db, 'notif_sound', n.sound)
  repo.setSyncState(db, 'notif_volume', String(Math.round(n.volume)))
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Onde fica o pop-up dentro da área útil do ecrã (sem a barra de tarefas). */
export function toastBounds(position: ToastPosition, work: Rect, size: { width: number; height: number }, margin = 16): Rect {
  const [v, h] = position.split('-') as ['superior' | 'inferior', 'esquerdo' | 'centro' | 'direito']
  const x =
    h === 'esquerdo' ? work.x + margin : h === 'direito' ? work.x + work.width - size.width - margin : work.x + Math.round((work.width - size.width) / 2)
  const y = v === 'superior' ? work.y + margin : work.y + work.height - size.height - margin
  return { x, y, width: size.width, height: size.height }
}

const STYLE_SIZE = { ilha: { width: 400, height: 96 }, cartucho: { width: 440, height: 124 }, minimo: { width: 320, height: 64 } }
/** os quatro temas de consola usam a mesma janela */
const CONSOLE_SIZE = { width: 460, height: 128 }
/** Janela de cada estilo de aviso: o Épico atravessa o ecrã, o Mínimo fica colado à borda, os outros no canto escolhido. */
export function styledBounds(style: ToastShape, position: ToastPosition, work: Rect): Rect {
  if (style === 'epico') return { x: work.x, y: work.y + Math.round(work.height * 0.28), width: work.width, height: 170 }
  const b = toastBounds(position, work, isConsole(style) || isOwnTheme(style) ? CONSOLE_SIZE : STYLE_SIZE[style])
  if (style !== 'minimo') return b
  if (position.endsWith('esquerdo')) return { ...b, x: work.x }
  if (position.endsWith('direito')) return { ...b, x: work.x + work.width - b.width }
  return b
}

/** Exemplo do botão "Enviar notificação de teste". */
export function testToast(dark: boolean): ToastPayload {
  return {
    kind: 'unlock',
    gameName: 'Ourox',
    name: 'Tudo a postos',
    description: 'É assim que vais ver cada conquista desbloqueada.',
    iconUrl: null,
    xp: 50,
    rarityTier: 'rara',
    rarityPct: 8.4,
    dark,
    test: true
  }
}
