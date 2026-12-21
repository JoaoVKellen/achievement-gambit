import type { DetectedGame, Detector } from './types'

const UNINSTALL = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'

/** Identificador interno (o --uid do desinstalador) → código da Battle.net usado em battlenet://, como no Playnite. */
export const BNET_PRODUCTS: { uid: string; code: string; name: string; id?: string }[] = [
  { uid: 'wow', code: 'WoW', name: 'World of Warcraft' },
  // as outras versões do WoW instalam-se ao lado do Retail, cada uma com o seu --uid: são jogos à parte.
  // O Classic e o Classic Era abrem os dois pelo código WoWC (a Battle.net escolhe a versão), por isso o id leva a versão depois de '#'.
  { uid: 'wow_classic', code: 'WoWC', name: 'World of Warcraft Classic' },
  { uid: 'wow_classic_era', code: 'WoWC', name: 'World of Warcraft Classic Era', id: 'WoWC#era' },
  { uid: 'wow_anniversary', code: 'WoWC', name: 'World of Warcraft Classic Anniversary', id: 'WoWC#anniversary' },
  { uid: 'wow_classic_anniversary', code: 'WoWC', name: 'World of Warcraft Classic Anniversary', id: 'WoWC#anniversary' },
  { uid: 'wow_forever', code: 'WoWF', name: 'World of Warcraft: Forever' },
  { uid: 'wowf', code: 'WoWF', name: 'World of Warcraft: Forever' },
  { uid: 'diablo3', code: 'D3', name: 'Diablo III' },
  { uid: 's2', code: 'S2', name: 'StarCraft II' },
  { uid: 's1', code: 'S1', name: 'StarCraft' },
  { uid: 'hs_beta', code: 'WTCG', name: 'Hearthstone' },
  { uid: 'heroes', code: 'Hero', name: 'Heroes of the Storm' },
  { uid: 'prometheus', code: 'Pro', name: 'Overwatch 2' },
  { uid: 'viper', code: 'VIPR', name: 'Call of Duty: Black Ops 4' },
  { uid: 'odin', code: 'ODIN', name: 'Call of Duty: Modern Warfare' },
  { uid: 'w3', code: 'W3', name: 'Warcraft III: Reforged' },
  { uid: 'lazarus', code: 'LAZR', name: 'Call of Duty: Modern Warfare 2 Campaign Remastered' },
  { uid: 'zeus', code: 'ZEUS', name: 'Call of Duty: Black Ops Cold War' },
  { uid: 'wlby', code: 'WLBY', name: 'Crash Bandicoot 4' },
  { uid: 'osi', code: 'OSI', name: 'Diablo II: Resurrected' },
  { uid: 'rtro', code: 'RTRO', name: 'Blizzard Arcade Collection' },
  { uid: 'fore', code: 'FORE', name: 'Call of Duty: Vanguard' },
  { uid: 'anbs', code: 'ANBS', name: 'Diablo Immortal' },
  { uid: 'auks', code: 'AUKS', name: 'Call of Duty: Modern Warfare II' },
  { uid: 'fen', code: 'Fen', name: 'Diablo IV' },
  { uid: 'd1', code: 'D1', name: 'Diablo' },
  { uid: 'w1r', code: 'W1R', name: 'Warcraft: Remastered' },
  { uid: 'w2r', code: 'W2R', name: 'Warcraft II: Remastered' },
  { uid: 'gryphon', code: 'GRY', name: 'Warcraft Rumble' },
  { uid: 'aris', code: 'ARIS', name: 'Doom: The Dark Ages' },
  { uid: 'scorpio', code: 'SCOR', name: 'Sea of Thieves' },
  { uid: 'arkansas', code: 'ARK', name: 'The Outer Worlds 2' },
  { uid: 'libra', code: 'LBRA', name: "Tony Hawk's Pro Skater 3 + 4" },
  { uid: 'pinta', code: 'PNTA', name: 'Call of Duty: Modern Warfare III' },
  { uid: 'aqua', code: 'AQUA', name: 'Avowed' }
]

/** O uid pode trazer sufixos de região ou versão (por exemplo "wow_enus"): conta o prefixo mais comprido. */
export function bnetProduct(uid: string): { code: string; name: string; id: string } | null {
  const u = uid.toLowerCase()
  const hit = BNET_PRODUCTS.filter((p) => u.startsWith(p.uid)).sort((a, b) => b.uid.length - a.uid.length)[0]
  return hit ? { code: hit.code, name: hit.name, id: hit.id ?? hit.code } : null
}

/** Código para battlenet://: o id sem a versão (WoWC#era → WoWC). */
export const bnetLaunchCode = (platformGameId: string): string => platformGameId.split('#')[0]

/** Versões do WoW: o nome do desinstalador pode ser só "World of Warcraft" e juntava-as ao Retail. */
const VARIANT = (p: { code: string; id: string }): boolean => p.id !== 'WoW' && p.id.startsWith('WoW')

/** Jogos instalados pela Battle.net: entradas de desinstalação que chamam o desinstalador da Blizzard com --uid. */
export const detectBattleNet: Detector = async ({ reg, log }) => {
  const games: DetectedGame[] = []
  const seen = new Set<string>()
  for (const key of await reg.subkeys(UNINSTALL)) {
    try {
      const v = await reg.values(`${UNINSTALL}\\${key}`)
      const m = /Battle\.net.*--uid=([^\s"]+)/i.exec(v.UninstallString ?? '')
      if (!m) continue
      const product = bnetProduct(m[1])
      if (!product || seen.has(product.id)) continue
      seen.add(product.id)
      const installDir = (v.InstallLocation ?? '').trim().replace(/^"+|"+$/g, '').replace(/[\\/]+$/, '') || null
      games.push({
        platform: 'battlenet',
        platformGameId: product.id,
        name: VARIANT(product) ? product.name : v.DisplayName?.trim() || product.name,
        installDir,
        exePath: null,
        installed: true
      })
    } catch (e) {
      log(`Battle.net: entrada ignorada (${key}): ${String(e)}`)
    }
  }
  return games
}
