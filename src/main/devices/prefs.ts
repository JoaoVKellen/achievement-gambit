import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Origin } from '../db/repo'
import { backlogHidden, saveBacklogHidden } from '../backlog'
import { DEFAULT_SOUND } from '../notify/feed'
import { cleanBio } from '../profilePage'
import { PROFILE_STATUSES, TOAST_POSITIONS } from '../../shared/api'
import { DEFAULT_APP_STYLE, optsOf, parseAppStyle, type AppStyle } from '../../shared/appStyle'
import { MEDIA_SLOTS, type MediaSlot } from '../../shared/devices/protocol'
import { DEFAULT_PROFILE_CUSTOM, OPT_IN_SECTIONS, parseProfileCustom, type ProfileCustom, type SectionKey } from '../../shared/profileCustom'
import { swapBlockGames } from '../../shared/profileBlocks'
import { SOUND_CHOICES } from '../../shared/sounds'
import { DEFAULT_DARK_TONE, DEFAULT_LIGHT_TONE } from '../../shared/tones'
import { createMatcher, gameRef, type GameRef } from './merge'

/**
 * O perfil e a aparência entre aparelhos. Ao contrário do histórico, aqui não se junta: vale a última escolha, campo a campo.
 *
 * A tabela device_prefs guarda, de cada campo, o valor que vale em todos (value), quando e onde se escolheu, e o que ficou
 * escrito neste aparelho (seen). Se o que cá está deixou de ser igual a seen, foi o jogador que mudou.
 */

/** os ficheiros do perfil e o som dos avisos deste aparelho */
export interface MediaFiles {
  /** sha256 em hexadecimal, '' se não houver; null se o ficheiro está lá mas não se deixou ler */
  hash(slot: MediaSlot): string | null
  read(slot: MediaSlot): Uint8Array | null
  write(slot: MediaSlot, bytes: Uint8Array | null): void
  /** guarda à parte o ficheiro que cá estava antes de ligar */
  keep(slot: MediaSlot): void
  restore(slot: MediaSlot): void
}

/** valor ('' = o de origem), quando se escolheu (1 = antes de ligar, não se sabe) e em que aparelho */
export type SharedPref = [value: string, at: number, origin: string]
export type SharedPrefs = Record<string, SharedPref>
export interface PrefsContext { db: Db; media?: MediaFiles; me: string; nowMs: number }

interface Field {
  key: string
  /** aparência e avisos: pode ficar separada em cada aparelho */
  look?: true
  slot?: MediaSlot
  read(): string
  put(raw: string): void
  /** para campos que falam de jogos: o número de cada jogo só vale neste aparelho */
  share?(raw: string): string
  local?(shared: string): string
}
interface Row { key: string; value: string; at: number; origin: string; seen: string; own: string | null }

const LOOK_KEY = 'devices_look'
export const looksShared = (db: Db): boolean => repo.getSyncState(db, LOOK_KEY) !== '0'

/** Quem escolheu: na dúvida (os dois já tinham escolhido antes de ligar) vale o PC, por isso ordena antes. */
export const originOf = (kind: 'pc' | 'deck', id: string): string => `${kind === 'pc' ? 0 : 1}${id}`

function parse<T>(raw: string, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

type ShowcasePiece = { kind: 'game' | 'achievement'; id: number }
type SharedPiece = { game: GameRef; origin?: Origin; code?: string }

function fieldsOf({ db, media }: PrefsContext): Field[] {
  const get = (k: string): string => repo.getSyncState(db, k) ?? ''
  const set = (k: string, v: string): void => repo.setSyncState(db, k, v)
  const state = (key: string, name: string, ok: (v: string) => boolean = () => true, start = ''): Field => ({
    key,
    read: () => (get(name) === start ? '' : get(name)),
    put: (v) => { if (v === '' || ok(v)) set(name, v || start) }
  })
  const look = (f: Field): Field => ({ ...f, look: true })
  const oneOf = (list: readonly string[]) => (v: string): boolean => list.includes(v)

  // só se percorre a biblioteca se algum campo falar de jogos
  let games: Map<number, repo.GameWithPlatforms> | null = null
  const ref = (id: number): GameRef | null => {
    games ??= new Map(repo.listGames(db).map((g) => [g.id, g]))
    const g = games.get(id)
    return g ? gameRef(g) : null
  }
  let match: ReturnType<typeof createMatcher> | null = null
  const idOf = (r: GameRef): number | null => (match ??= createMatcher(db))(r)
  const refs = (raw: string): string => JSON.stringify(parse<number[]>(raw, []).map(ref).filter((r) => r !== null))
  const ids = (shared: string): number[] => parse<GameRef[]>(shared, []).map(idOf).filter((n): n is number => n !== null)

  const swapGames = (raw: string, swap: (v: unknown) => unknown): string => {
    const c = parse<Record<string, unknown> | null>(raw, null)
    return c ? JSON.stringify({ ...c, platinum: swap(c.platinum), game: swap(c.game) }) : raw
  }
  const custom = <K extends Exclude<keyof ProfileCustom, 'hidden' | 'optIn'>>(k: K): Field => ({
    key: `perfil:${k}`,
    read: () => {
      const v = parseProfileCustom(get('profile_custom'))[k]
      return same(v, DEFAULT_PROFILE_CUSTOM[k]) ? '' : JSON.stringify(v)
    },
    put: (raw) => saveCustom({ [k]: parse<unknown>(raw, DEFAULT_PROFILE_CUSTOM[k]) }),
    ...(k === 'shelf' && { share: refs, local: (s: string) => (s ? JSON.stringify(ids(s)) : '') }),
    // o id de um jogo só vale neste aparelho
    ...(k === 'cardFree' && {
      share: (raw: string) => swapGames(raw, (id) => (typeof id === 'number' ? ref(id) : null)),
      local: (s: string) => swapGames(s, (r) => (r ? idOf(r as GameRef) : null))
    }),
    ...(k === 'blocks' && {
      share: (raw: string) => (raw ? JSON.stringify(swapBlockGames(parse<unknown>(raw, null), (id) => (typeof id === 'number' ? ref(id) : null))) : ''),
      local: (s: string) => (s ? JSON.stringify(swapBlockGames(parse<unknown>(s, null), (r) => (r ? idOf(r as GameRef) : null))) : '')
    })
  })
  const saveCustom = (patch: Record<string, unknown>): void =>
    set('profile_custom', JSON.stringify(parseProfileCustom(JSON.stringify({ ...parseProfileCustom(get('profile_custom')), ...patch }))))
  const styleNow = (): AppStyle => parseAppStyle(parse(get('appearance_custom'), {}))
  const style = (k: keyof AppStyle): Field => look({
    key: `app:${k}`,
    read: () => {
      const s = styleNow()
      // a fotografia só existe neste aparelho: para os outros é como se o fundo não tivesse mudado
      if (k === 'backdrop' && s.backdrop === 'foto') return rowsOf(db).get('app:backdrop')?.seen ?? ''
      return same(s[k], k === 'opts' ? optsOf({ palette: s.palette, opts: [] }) : DEFAULT_APP_STYLE[k]) ? '' : JSON.stringify(s[k])
    },
    put: (raw) => set('appearance_custom', JSON.stringify(parseAppStyle({ ...styleNow(), [k]: parse<unknown>(raw, k === 'opts' ? [] : DEFAULT_APP_STYLE[k]) })))
  })

  return [
    { ...state('bio', 'profile_bio'), put: (v) => set('profile_bio', cleanBio(v)) },
    state('estado', 'profile_status', oneOf(PROFILE_STATUSES), 'auto'),
    {
      key: 'titulo',
      read: () => (get('title_chosen') === '1' ? JSON.stringify([repo.getProfile(db).title, get('title_custom') === '1']) : ''),
      put: (raw) => {
        const [title, own] = parse<[string | null, boolean]>(raw, [null, false])
        repo.saveProfile(db, { title: typeof title === 'string' ? title : null })
        set('title_chosen', raw ? '1' : '')
        set('title_custom', own ? '1' : '')
      }
    },
    state('efeito', 'title_effect', undefined, 'liso'),
    state('emblema', 'profile_emblem'),
    state('etiquetas', 'profile_tags', (v) => Array.isArray(parse(v, null)), '[]'),
    state('banner', 'profile_banner'),
    {
      ...state('favorito', 'profile_favorite'),
      share: (raw) => { const r = raw ? ref(Number(raw)) : null; return r ? JSON.stringify(r) : '' },
      local: (s) => { const r = parse<GameRef | null>(s, null); const id = r ? idOf(r) : null; return id === null ? '' : String(id) }
    },
    {
      ...state('vitrine', 'profile_showcase'),
      share: (raw) => {
        if (!raw) return ''
        return JSON.stringify(parse<ShowcasePiece[]>(raw, []).flatMap((x): SharedPiece[] => {
          const a = x.kind === 'achievement'
            ? (db.prepare('SELECT game_id AS game, origin, api_name AS code FROM achievements WHERE id = ?').get(x.id) as { game: number; origin: Origin; code: string } | undefined)
            : { game: x.id }
          const game = a ? ref(a.game) : null
          return a && game ? [{ ...a, game }] : []
        }))
      },
      local: (s) => {
        if (!s) return ''
        return JSON.stringify(parse<SharedPiece[]>(s, []).flatMap((x): ShowcasePiece[] => {
          const game = idOf(x.game)
          if (game === null) return []
          if (!x.code) return [{ kind: 'game', id: game }]
          const a = db.prepare('SELECT id FROM achievements WHERE game_id = ? AND origin = ? AND api_name = ?').get(game, x.origin, x.code) as { id: number } | undefined
          return a ? [{ kind: 'achievement', id: a.id }] : []
        }))
      }
    },
    {
      key: 'escondidos',
      read: () => { const l = [...backlogHidden(db)].sort((a, b) => a - b); return l.length > 0 ? JSON.stringify(l) : '' },
      put: (raw) => saveBacklogHidden(db, new Set(parse<number[]>(raw, []))),
      share: (raw) => (raw ? refs(raw) : ''),
      local: (s) => { const l = ids(s).sort((a, b) => a - b); return l.length > 0 ? JSON.stringify(l) : '' }
    },
    ...(Object.keys(DEFAULT_PROFILE_CUSTOM) as (keyof ProfileCustom)[]).flatMap((k) => (k === 'hidden' || k === 'optIn' ? [] : [custom(k)])),
    {
      key: 'perfil:seccoes',
      read: () => { const { hidden } = parseProfileCustom(get('profile_custom')); return same([...hidden].sort(), [...DEFAULT_PROFILE_CUSTOM.hidden].sort()) ? '' : JSON.stringify([...hidden].sort()) },
      put: (raw) => { const hidden = parse<SectionKey[]>(raw, DEFAULT_PROFILE_CUSTOM.hidden); saveCustom({ hidden, optIn: OPT_IN_SECTIONS.filter((k) => !hidden.includes(k)) }) }
    },
    // a definição antiga "claro" ainda conta, como em readAppearance
    { ...look(state('modo', 'appearance_mode', oneOf(['escuro', 'claro']), 'escuro')), read: () => ((get('appearance_mode') || get('theme')) === 'claro' ? 'claro' : '') },
    look(state('cores', 'appearance_colors', oneOf(['jogo', 'app', 'fundo']), 'jogo')),
    look(state('aspeto', 'appearance_look', oneOf(['vidro', 'solido']), 'vidro')),
    look(state('disposicao', 'appearance_layout', oneOf(['blocos', 'continuo']), 'blocos')),
    look(state('escuro', 'appearance_dark_tone', undefined, DEFAULT_DARK_TONE)),
    look(state('claro', 'appearance_light_tone', undefined, DEFAULT_LIGHT_TONE)),
    look(state('lojas', 'appearance_platform_labels', oneOf(['nome', 'ambos', 'icone']), 'nome')),
    ...(Object.keys(DEFAULT_APP_STYLE) as (keyof AppStyle)[]).map(style),
    look(state('temas', 'my_themes', (v) => Array.isArray(parse(v, null)))),
    look(state('avisos', 'notif_enabled', oneOf(['0', '1']), '1')),
    look(state('avisos:lugar', 'notif_position', oneOf(TOAST_POSITIONS), 'inferior-direito')),
    look(state('avisos:som', 'notif_sound', oneOf(SOUND_CHOICES), DEFAULT_SOUND)),
    look(state('avisos:nome', 'notif_sound_name')),
    ...(media ? MEDIA_SLOTS.map((slot): Field => ({
      key: `ficheiro:${slot}`,
      slot,
      ...(slot === 'som' && { look: true as const }),
      // por ler agora: fica como estava, que não é o mesmo que o jogador a ter tirado
      read: () => media.hash(slot) ?? rowsOf(db).get(`ficheiro:${slot}`)?.seen ?? '',
      put: (raw) => { if (raw === '') media.write(slot, null) }
    })) : [])
  ]
}

const rowsOf = (db: Db): Map<string, Row> => new Map((db.prepare('SELECT key, value, at, origin, seen, own FROM device_prefs').all() as Row[]).map((r) => [r.key, r]))
const save = (db: Db, r: Row): void =>
  void db.prepare('INSERT OR REPLACE INTO device_prefs (key, value, at, origin, seen, own) VALUES (@key, @value, @at, @origin, @seen, @own)').run(r)

/** Marca o que o jogador mudou neste aparelho desde a última vez. */
function notice(c: PrefsContext): { field: Field; row: Row }[] {
  const rows = rowsOf(c.db)
  const withLook = looksShared(c.db)
  return fieldsOf(c).filter((f) => withLook || !f.look).map((field) => {
    const seen = field.read()
    const old = rows.get(field.key)
    if (old && old.seen === seen) return { field, row: old }
    const row: Row = {
      key: field.key, value: field.share && seen ? field.share(seen) : seen, seen, own: null, origin: c.me,
      // nunca para trás, mesmo que o relógio de um aparelho esteja errado
      at: old ? Math.max(c.nowMs, old.at + 1) : seen === '' ? 0 : 1
    }
    save(c.db, row)
    return { field, row }
  })
}

/** O que vale agora, para enviar. O que nunca se mexeu não segue. */
export function exportPrefs(c: PrefsContext): SharedPrefs {
  return c.db.transaction(() => Object.fromEntries(notice(c).filter(({ row }) => row.at > 0).map(({ row }): [string, SharedPref] => [row.key, [row.value, row.at, row.origin]])))()
}

const isPref = (p: unknown): p is SharedPref => Array.isArray(p) && typeof p[0] === 'string' && Number.isSafeInteger(p[1]) && p[1] > 0 && typeof p[2] === 'string'

export interface PrefsChange { changed: boolean; look: boolean }

/** Fica com as escolhas mais recentes dos outros e escreve-as neste aparelho. Os ficheiros ficam por buscar (wantedMedia). */
export function mergePrefs(c: PrefsContext, from: (SharedPrefs | undefined)[]): PrefsChange {
  const out: PrefsChange = { changed: false, look: false }
  c.db.transaction(() => {
    for (const { field, row } of notice(c)) {
      let best = row
      for (const p of from) {
        const theirs = p?.[field.key]
        if (!isPref(theirs)) continue
        const [value, at, origin] = theirs
        if (at < best.at || (at === best.at && origin >= best.origin)) continue
        best = { ...best, value, at, origin }
      }
      if (best !== row && best.own === null) {
        best.own = row.seen
        if (field.slot && row.seen) c.media?.keep(field.slot)
      }
      // também volta a tentar o que da outra vez não deu (um jogo que ainda não estava cá)
      const raw = field.local ? field.local(best.value) : best.value
      if (raw !== best.seen) {
        field.put(raw)
        const seen = field.read()
        if (seen !== best.seen) {
          out.changed = true
          if (field.look) out.look = true
        }
        best = { ...best, seen }
      }
      if (best !== row) save(c.db, best)
    }
  })()
  return out
}

const mediaRows = (c: PrefsContext): { slot: MediaSlot; row: Row }[] => {
  const rows = rowsOf(c.db)
  const withLook = looksShared(c.db)
  return MEDIA_SLOTS.filter((s) => withLook || s !== 'som').flatMap((slot) => { const row = rows.get(`ficheiro:${slot}`); return row ? [{ slot, row }] : [] })
}
/** Ficheiros escolhidos noutro aparelho que ainda não estão neste. */
export const wantedMedia = (c: PrefsContext): { slot: MediaSlot; hash: string }[] =>
  c.media ? mediaRows(c).filter(({ row }) => row.value !== '' && row.value !== row.seen).map(({ slot, row }) => ({ slot, hash: row.value })) : []
/** Ficheiros que valem em todos e que este aparelho tem para dar. */
export const heldMedia = (c: PrefsContext): { slot: MediaSlot; hash: string }[] =>
  c.media ? mediaRows(c).filter(({ row }) => row.value !== '' && row.value === row.seen).map(({ slot, row }) => ({ slot, hash: row.value })) : []

/** Chegou um ficheiro pedido. Se entretanto o jogador escolheu outro aqui, fica o dele. */
export function placeMedia(c: PrefsContext, slot: MediaSlot, hash: string, bytes: Uint8Array): boolean {
  const row = rowsOf(c.db).get(`ficheiro:${slot}`)
  if (!c.media || !row || row.value !== hash || c.media.hash(slot) !== row.seen) return false
  c.media.write(slot, bytes)
  save(c.db, { ...row, seen: c.media.hash(slot) ?? hash })
  return true
}

/** Separa a aparência deste aparelho, ou volta a juntá-la: nesse caso fica a dos outros. */
export function shareLooks(c: PrefsContext, on: boolean): void {
  if (on === looksShared(c.db)) return
  c.db.transaction(() => {
    repo.setSyncState(c.db, LOOK_KEY, on ? '1' : '0')
    if (!on) return
    const rows = rowsOf(c.db)
    // sem data e em último lugar, para não passar por cima do que os outros escolheram
    for (const f of fieldsOf(c)) {
      if (!f.look) continue
      const seen = f.read()
      const old = rows.get(f.key)
      save(c.db, { key: f.key, value: f.share && seen ? f.share(seen) : seen, seen, at: seen === '' ? 0 : 1, origin: `9${c.me}`, own: old?.own ?? null })
    }
  })()
}

/** Volta às escolhas que este aparelho tinha antes de ligar; as que se fizeram aqui depois ficam. */
export function undoPrefs(c: PrefsContext): PrefsChange {
  const out: PrefsChange = { changed: false, look: false }
  c.db.transaction(() => {
    const rows = rowsOf(c.db)
    for (const f of fieldsOf(c)) {
      const row = rows.get(f.key)
      const now = f.read()
      if (!row || row.own === null || row.own === now || now !== row.seen) continue
      if (f.slot && row.own) c.media?.restore(f.slot)
      else f.put(row.own)
      out.changed = true
      if (f.look) out.look = true
    }
    c.db.prepare('DELETE FROM device_prefs').run()
    repo.setSyncState(c.db, LOOK_KEY, '1')
  })()
  return out
}
