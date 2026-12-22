import { win32 } from 'node:path'
import type { DetectedGame, Detector } from './types'

// a ProgramData fica no disco do Windows (nem sempre o C:)
const MANIFESTS = win32.join(process.env['PROGRAMDATA'] || 'C:\\ProgramData', 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests')

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

export const detectEpic: Detector = async ({ fs, log }) => {
  let files: string[]
  try {
    if (!(await fs.exists(MANIFESTS))) {
      log(`Epic: sem pasta de manifestos (${MANIFESTS})`)
      return []
    }
    files = await fs.list(MANIFESTS)
  } catch (e) {
    log(`Epic: pasta de manifestos ilegível (${MANIFESTS}): ${String(e)}`)
    return []
  }

  const games: DetectedGame[] = []
  for (const file of files) {
    if (!/\.item$/i.test(file)) continue
    const manifest = win32.join(MANIFESTS, file)
    try {
      const data: unknown = JSON.parse(await fs.readText(manifest))
      if (typeof data !== 'object' || data === null) throw new Error('JSON inesperado')
      const o = data as Record<string, unknown>
      const name = str(o.DisplayName)
      const appName = str(o.AppName)
      const ns = str(o.CatalogNamespace)
      const itemId = str(o.CatalogItemId)
      const dir = str(o.InstallLocation)
      if (!name || !appName || !ns || !itemId || !dir) throw new Error('campos em falta')
      const exe = str(o.LaunchExecutable)
      games.push({
        platform: 'epic',
        platformGameId: `${ns}:${itemId}:${appName}`,
        name,
        installDir: dir,
        exePath: exe ? win32.join(dir, exe) : null,
        installed: o.bIsIncompleteInstall !== true
      })
    } catch (e) {
      log(`Epic: manifesto ignorado (${manifest}): ${String(e)}`)
    }
  }
  log(`Epic: ${games.length} jogo(s) instalado(s) em ${MANIFESTS} (${files.length} ficheiro(s))`)
  return games
}
