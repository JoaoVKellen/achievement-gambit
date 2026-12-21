import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Fetch } from '../accounts/types'
import type { GameDetailsView, GameMovie, RequirementLine } from '../../shared/api'

/** Detalhes da loja guardados 7 dias; "sem página" guardado 1 dia. */
export const DETAILS_TTL_SEC = 7 * 24 * 60 * 60
export const MISSING_TTL_SEC = 24 * 60 * 60

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–', laquo: '«', raquo: '»',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', trade: '™', reg: '®', copy: '©', deg: '°', middot: '·', bull: '•',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', agrave: 'à', acirc: 'â', ecirc: 'ê', ocirc: 'ô',
  atilde: 'ã', otilde: 'õ', ccedil: 'ç', uuml: 'ü', ntilde: 'ñ',
  Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Agrave: 'À', Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô',
  Atilde: 'Ã', Otilde: 'Õ', Ccedil: 'Ç'
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+|#39);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m
  })
}

/** Texto simples a partir de HTML da Steam. */
export function plainText(html: string): string {
  return decodeEntities(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Requisitos da Steam ("<strong>Mínimos:</strong><br><ul class="bb_ul"><li><strong>SO:</strong> Windows 10<br></li>…")
 * em linhas "rótulo: valor".
 */
export function parseRequirements(html: unknown): RequirementLine[] {
  if (typeof html !== 'string' || html.trim() === '') return []
  const items = /<li[\s>]/i.test(html) ? html.split(/<li[^>]*>/i).slice(1) : html.split(/<br\s*\/?>/i)
  const out: RequirementLine[] = []
  for (const raw of items) {
    const strong = /^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/i.exec(raw.replace(/<\/li>[\s\S]*$/i, ''))
    if (strong) {
      const label = plainText(strong[1]).replace(/:\s*$/, '')
      const value = plainText(strong[2]).replace(/^:\s*/, '')
      if (!value) continue // cabeçalho "Mínimos:" sozinho
      out.push({ label: label || null, value })
    } else {
      const text = plainText(raw)
      if (text && !/^(mínimos|minimum|recomendados|recommended):?$/i.test(text)) out.push({ label: null, value: text })
    }
  }
  return out
}

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v : null)
const strArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [])
/** Só endereços https das CDNs da Steam (as imagens e vídeos passam pela CSP da janela). */
function steamUrl(v: unknown): string | null {
  const s = str(v)
  if (!s) return null
  try {
    const u = new URL(s)
    return u.protocol === 'https:' && (u.hostname.endsWith('.steamstatic.com') || u.hostname.endsWith('.akamaihd.net')) ? s : null
  } catch {
    return null
  }
}

function parseMovie(m: unknown): GameMovie | null {
  if (!isObj(m)) return null
  const mp4 = isObj(m.mp4) ? steamUrl(m.mp4.max) ?? steamUrl(m.mp4['480']) : null
  const webm = isObj(m.webm) ? steamUrl(m.webm.max) ?? steamUrl(m.webm['480']) : null
  const hls = steamUrl(m.hls_h264)
  const thumb = steamUrl(m.thumbnail)
  if (!thumb || (!mp4 && !webm && !hls)) return null
  return { id: typeof m.id === 'number' ? m.id : 0, name: str(m.name) ?? 'Vídeo', thumb, file: mp4 ?? webm, hls }
}

/** Resposta de store.steampowered.com/api/appdetails para um appid, ou null se a loja não tem página. */
export function parseAppDetails(json: unknown, appId: number, fetchedAt: number): GameDetailsView | null {
  if (!isObj(json)) return null
  const entry = json[String(appId)]
  if (!isObj(entry) || entry.success !== true || !isObj(entry.data)) return null
  const d = entry.data
  const req = isObj(d.pc_requirements) ? d.pc_requirements : {}
  const release = isObj(d.release_date) ? str(d.release_date.date) : null
  const meta = isObj(d.metacritic) && typeof d.metacritic.score === 'number' ? { score: d.metacritic.score, url: str(d.metacritic.url) } : null
  return {
    appId,
    name: str(d.name),
    shortDescription: str(d.short_description) ? plainText(d.short_description as string) : null,
    aboutHtml: str(d.about_the_game) ?? str(d.detailed_description),
    developers: strArr(d.developers),
    publishers: strArr(d.publishers),
    releaseDate: release,
    comingSoon: isObj(d.release_date) && d.release_date.coming_soon === true,
    genres: Array.isArray(d.genres) ? d.genres.map((g) => (isObj(g) ? str(g.description) : null)).filter((g): g is string => g !== null) : [],
    metacritic: meta,
    screenshots: Array.isArray(d.screenshots)
      ? d.screenshots
          .map((s) => (isObj(s) ? { thumb: steamUrl(s.path_thumbnail), full: steamUrl(s.path_full) } : null))
          .filter((s): s is { thumb: string; full: string } => s !== null && s.thumb !== null && s.full !== null)
      : [],
    movies: Array.isArray(d.movies) ? d.movies.map(parseMovie).filter((m): m is GameMovie => m !== null) : [],
    requirements: { minimum: parseRequirements(req.minimum), recommended: parseRequirements(req.recommended) },
    storeUrl: `https://store.steampowered.com/app/${appId}/`,
    fetchedAt
  }
}

/** appid da Steam do jogo: o da ligação Steam, ou o da lista encontrada pelo plano de recurso. */
export function detailsAppId(db: Db, gameId: number): number | null {
  const own = repo.steamAppIdOf(db, gameId)
  if (own !== null && Number.isInteger(own) && own > 0) return own
  const fb = Number(repo.getSyncState(db, `fallback_appid_${gameId}`))
  return Number.isInteger(fb) && fb > 0 ? fb : null
}

function readCache(db: Db, appId: number): { fetchedAt: number; json: string | null } | null {
  const r = db.prepare('SELECT fetched_at AS fetchedAt, json FROM game_details WHERE app_id = ?').get(appId) as
    | { fetchedAt: number; json: string | null }
    | undefined
  return r ?? null
}

function writeCache(db: Db, appId: number, nowSec: number, view: GameDetailsView | null): void {
  db.prepare(
    `INSERT INTO game_details (app_id, fetched_at, json) VALUES (?, ?, ?)
     ON CONFLICT(app_id) DO UPDATE SET fetched_at = excluded.fetched_at, json = excluded.json`
  ).run(appId, nowSec, view ? JSON.stringify(view) : null)
}

/**
 * Detalhes da página da loja (Acerca de, galeria, requisitos), em português quando a Steam os tem.
 * Usa a cache enquanto é recente; sem rede, devolve a cache antiga.
 */
export async function gameDetails(db: Db, gameId: number, deps: { http: Fetch; nowSec: number }): Promise<GameDetailsView | null> {
  const appId = detailsAppId(db, gameId)
  return appId === null ? null : detailsForApp(db, appId, deps)
}

/** Detalhes da página da Steam de um appid (o mesmo cache da página do jogo; serve também a Loja). */
export async function detailsForApp(db: Db, appId: number, deps: { http: Fetch; nowSec: number }): Promise<GameDetailsView | null> {
  const cached = readCache(db, appId)
  const fresh = cached && deps.nowSec - cached.fetchedAt < (cached.json ? DETAILS_TTL_SEC : MISSING_TTL_SEC)
  const fromCache = (): GameDetailsView | null => {
    try {
      return cached?.json ? (JSON.parse(cached.json) as GameDetailsView) : null
    } catch {
      return null
    }
  }
  if (fresh) return fromCache()
  try {
    const res = await deps.http(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=portuguese`)
    if (!res.ok) return fromCache()
    const view = parseAppDetails(await res.json(), appId, deps.nowSec)
    writeCache(db, appId, deps.nowSec, view)
    return view
  } catch {
    return fromCache()
  }
}
