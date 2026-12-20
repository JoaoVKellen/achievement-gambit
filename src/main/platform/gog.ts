import type { DetectedGame, Detector } from './types'

const GAMES = 'HKLM\\SOFTWARE\\WOW6432Node\\GOG.com\\Games'

export const detectGog: Detector = async ({ reg, log }) => {
  const games: DetectedGame[] = []
  for (const id of await reg.subkeys(GAMES)) {
    try {
      const v = await reg.values(`${GAMES}\\${id}`)
      if (!v.gameName) throw new Error('gameName em falta')
      if (!v.exe) throw new Error('exe em falta')
      games.push({
        platform: 'gog',
        platformGameId: v.gameID || id,
        name: v.gameName,
        installDir: v.path || null,
        exePath: v.exe,
        installed: true
      })
    } catch (e) {
      log(`GOG: entrada ignorada (${id}): ${String(e)}`)
    }
  }
  return games
}
