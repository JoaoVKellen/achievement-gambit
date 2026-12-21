import { win32 } from 'node:path'
import type { Fetch } from '../accounts/types'
import { systemInfo, type SystemId } from '../../shared/emulation'

/** Capas das caixas dos jogos de consola (projeto libretro-thumbnails, nomes dos catálogos No-Intro e Redump). */
export const LIBRETRO_THUMBS = 'https://thumbnails.libretro.com'

/** Os carateres que a libretro troca por "_" nos nomes das imagens. */
export const libretroName = (name: string): string => name.replace(/[&*/:`<>?\\|"]/g, '_')

/**
 * Endereços a experimentar para a capa de um jogo: o nome do ficheiro (que costuma ser o do catálogo,
 * "Super Mario World (USA)"), e o nome limpo com as regiões mais comuns.
 */
export function libretroCandidates(system: SystemId, path: string, name: string): string[] {
  const dir = systemInfo(system).libretro
  if (!dir) return []
  const names: string[] = []
  // na PS3 o ficheiro é o EBOOT.BIN, e na Wii U o .rpx tem um nome interno: só conta o nome do jogo
  if (system !== 'ps3' && !/\.rpx$/i.test(path)) {
    const stem = win32.basename(path, win32.extname(path)).replace(/\s*\[[^\]]*\]/g, '').trim()
    if (stem) names.push(stem)
  }
  // "The Legend of Zelda - …" volta a "Legend of Zelda, The - …", como nos catálogos
  const m = /^(The|A|An) (.+?)((?: - |: ).*)?$/.exec(name)
  const catalog = m ? `${m[2]}, ${m[1]}${m[3] ?? ''}` : name
  for (const n of [catalog, name]) {
    for (const region of ['USA', 'Europe', 'World', 'USA, Europe']) names.push(`${n} (${region})`)
  }
  names.push(name)
  return [...new Set(names)].slice(0, 8).map((n) => `${LIBRETRO_THUMBS}/${encodeURIComponent(dir)}/Named_Boxarts/${encodeURIComponent(libretroName(n))}.png`)
}

/** A primeira capa que existe na libretro, ou null. Só pede o cabeçalho (HEAD) de cada imagem. */
export async function findLibretroCover(http: Fetch, system: SystemId, path: string, name: string): Promise<string | null> {
  for (const url of libretroCandidates(system, path, name)) {
    const res = await http(url, { method: 'HEAD' })
    if (res.ok) return url
    // o servidor em baixo: não vale a pena tentar os outros nomes agora
    if (res.status >= 500) throw new Error(`HTTP ${res.status}`)
  }
  return null
}
