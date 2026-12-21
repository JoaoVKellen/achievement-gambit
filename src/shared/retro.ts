/**
 * RetroAchievements (0.18.0): conquistas dos jogos de emulação, pela API oficial do site
 * (retroachievements.org/API). O desbloqueio em tempo real é do emulador; a app só lê a conta.
 */
import type { SystemId } from './emulation'

/** Consolas do RetroAchievements (ConsoleID) que a emulação da app conhece. */
export const RA_CONSOLES: Record<number, SystemId> = {
  1: 'md',
  2: 'n64',
  3: 'snes',
  4: 'gb',
  5: 'gba',
  6: 'gbc',
  7: 'nes',
  12: 'ps1',
  16: 'gc',
  18: 'nds',
  19: 'wii',
  21: 'ps2',
  41: 'psp'
}

export const RA_MEDIA = 'https://media.retroachievements.org'
export const RA_SITE = 'https://retroachievements.org'

/** Ligação a um jogo do RetroAchievements que ainda não tem ficheiro: "<sistema>|ra:<id>". */
export const RA_LINK_PREFIX = 'ra:'
export const isRaPath = (path: string): boolean => path.startsWith(RA_LINK_PREFIX)

/**
 * Nome do jogo como na Biblioteca: sem as marcas do site (~Hack~, ~Homebrew~, [Subset - …])
 * e com o artigo à frente ("Legend of Zelda, The: …" → "The Legend of Zelda: …").
 */
export function cleanRaTitle(title: string): string {
  let t = title.replace(/~[^~]*~\s*/g, '').replace(/\s*\[Subset[^\]]*\]\s*$/i, '').trim()
  // "Nome, The" ou "Nome, The: Subtítulo" (também A / An)
  const m = /^(.*?), (The|A|An)(\s*[:\-–].*)?$/.exec(t)
  if (m) t = `${m[2]} ${m[1]}${m[3] ?? ''}`
  return t.replace(/\s+/g, ' ').trim()
}

/** jogo marcado como hack, homebrew, subconjunto ou teste: não se junta a jogos da Biblioteca pelo nome */
export const isRaExtra = (title: string): boolean => /~[^~]*~|\[Subset/i.test(title)

export type RetroStatus = 'desligado' | 'ligado' | 'expirada' | 'erro'

/** Definições › Emulação › RetroAchievements */
export interface RetroView {
  status: RetroStatus
  user: string | null
  /** jogos com progresso na conta */
  games: number | null
  /** desses, quantos já estão ligados a um ficheiro na Biblioteca */
  withFile: number | null
  /** segundos desde epoch da última leitura */
  lastSync: number | null
}

export type ConnectRetroResult = { ok: true; user: string } | { ok: false; error: 'formato' | 'recusada' | 'sem-rede' | 'cifra' }
