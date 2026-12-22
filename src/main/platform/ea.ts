import { win32 } from 'node:path'
import type { DetectedGame, Detector } from './types'

const UNINSTALL = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'

export const detectEa: Detector = async ({ fs, reg, log }) => {
  const games: DetectedGame[] = []
  for (const key of await reg.subkeys(UNINSTALL)) {
    try {
      const v = await reg.values(`${UNINSTALL}\\${key}`)
      // jogos da EA, PopCap, Respawn…: o que os distingue é a pasta __Installer do EA app/Origin, não o editor
      if (!v.InstallLocation) continue
      // o registo traz por vezes aspas e/ou barra final
      const installDir = v.InstallLocation.trim().replace(/^"+|"+$/g, '').trim().replace(/[\\/]+$/, '')
      if (!installDir) continue
      const xmlPath = win32.join(installDir, '__Installer', 'installerdata.xml')
      if (!(await fs.exists(xmlPath))) continue
      const m = /<contentID>\s*([^<\s][^<]*?)\s*<\/contentID>/i.exec(await fs.readText(xmlPath))
      if (!m) throw new Error('contentID em falta')
      if (!v.DisplayName) throw new Error('DisplayName em falta')
      games.push({
        platform: 'ea',
        platformGameId: m[1],
        name: v.DisplayName,
        installDir,
        exePath: null,
        installed: true
      })
    } catch (e) {
      log(`EA: entrada ignorada (${key}): ${String(e)}`)
    }
  }
  return games
}
