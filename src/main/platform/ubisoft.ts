import { win32 } from 'node:path'
import type { DetectedGame, Detector } from './types'

const INSTALLS = 'HKLM\\SOFTWARE\\WOW6432Node\\Ubisoft\\Launcher\\Installs'

export const detectUbisoft: Detector = async ({ reg, log }) => {
  const games: DetectedGame[] = []
  for (const id of await reg.subkeys(INSTALLS)) {
    try {
      const raw = (await reg.values(`${INSTALLS}\\${id}`)).InstallDir
      const dir = (raw ?? '').replace(/\//g, '\\').replace(/\\+$/, '')
      const name = win32.basename(dir)
      if (!dir || !name) throw new Error('InstallDir vazio')
      games.push({
        platform: 'ubisoft',
        platformGameId: id,
        name,
        installDir: dir,
        exePath: null,
        installed: true
      })
    } catch (e) {
      log(`Ubisoft: entrada ignorada (${id}): ${String(e)}`)
    }
  }
  return games
}
