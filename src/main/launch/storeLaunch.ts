import { win32 } from 'node:path'
import type { Platform } from '../../shared/api'
import type { FileSystem, RegistryReader } from '../platform/types'

/** Lojas de PC: um jogo delas pode ter um .exe escolhido à mão quando a app não o vê instalado. */
export const PC_STORES: Platform[] = ['steam', 'epic', 'gog', 'ubisoft', 'ea', 'xbox', 'battlenet', 'rockstar']

/** Ids da conta EA (offerId, "Origin.OFR.50.0001234"); os da instalação são contentIDs (só números). */
export const isEaOfferId = (id: string): boolean => /^origin\.ofr\./i.test(id) || /\bOFR\b/i.test(id)

const BNET_KEY = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Battle.net'
const BNET_DEFAULT = 'C:\\Program Files (x86)\\Battle.net\\Battle.net.exe'

/** Battle.net.exe: a pasta do desinstalador da Battle.net no registo, ou a de origem. */
export async function battleNetExe(fs: FileSystem, reg: RegistryReader | null): Promise<string | null> {
  const tries: string[] = []
  if (reg) {
    try {
      const v = await reg.values(BNET_KEY)
      const dir = (v.InstallLocation ?? '').trim().replace(/^"+|"+$/g, '').replace(/[\\/]+$/, '')
      if (dir) tries.push(win32.join(dir, 'Battle.net.exe'))
    } catch {
      // sem a entrada: tenta a pasta de origem
    }
  }
  tries.push(BNET_DEFAULT)
  for (const p of tries) if (await fs.exists(p).catch(() => false)) return p
  return null
}

/** O Id da aplicação no MicrosoftGame.config (<Executable … Id="Game">), para shell:AppsFolder\<PFN>!<Id>. */
export function parseXboxAppId(xml: string): string | null {
  const exe = /<Executable\b[^>]*>/i.exec(xml)
  const id = exe ? /\bId\s*=\s*"([A-Za-z][A-Za-z0-9.]{0,63})"/.exec(exe[0]) : null
  return id ? id[1] : null
}

export async function xboxAppId(fs: FileSystem, contentDir: string): Promise<string | null> {
  const config = win32.join(contentDir, 'MicrosoftGame.config')
  if (!(await fs.exists(config))) return null
  return parseXboxAppId(await fs.readText(config))
}
