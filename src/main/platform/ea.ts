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
      const xml = await fs.readText(xmlPath)
      const m = /<contentID>\s*([^<\s][^<]*?)\s*<\/contentID>/i.exec(xml)
      if (!m) throw new Error('contentID em falta')
      if (!v.DisplayName) throw new Error('DisplayName em falta')
      games.push({
        platform: 'ea',
        platformGameId: m[1],
        name: v.DisplayName,
        installDir,
        exePath: await launcherExe(fs, installDir, xml),
        installed: true
      })
    } catch (e) {
      log(`EA: entrada ignorada (${key}): ${String(e)}`)
    }
  }
  return games
}

/**
 * O executável que a EA app corre, tirado do installerdata.xml:
 * <launcher><filePath>[HKEY_…\Install Dir]Peggle.exe</filePath><trial>0</trial></launcher>.
 * O que está entre [] é a pasta de instalação; fica o primeiro que não é demo e que existe.
 */
export async function launcherExe(
  fs: { exists(p: string): Promise<boolean> },
  installDir: string,
  xml: string
): Promise<string | null> {
  for (const block of xml.match(/<launcher\b[\s\S]*?<\/launcher>/gi) ?? []) {
    if (/<trial>\s*1\s*<\/trial>/i.test(block)) continue
    const f = /<filePath>\s*([^<]+?)\s*<\/filePath>/i.exec(block)
    if (!f) continue
    const rel = f[1].replace(/^\[[^\]]*\]/, '').trim().replace(/^[\\/]+/, '')
    if (!rel || !/\.exe$/i.test(rel) || /^[a-z]:/i.test(rel) || rel.split(/[\\/]/).includes('..')) continue
    const exe = win32.join(installDir, rel)
    if (await fs.exists(exe).catch(() => false)) return exe
  }
  return null
}
