import { createHash } from 'node:crypto'
import { win32 } from 'node:path'
import { driveRoots } from './drives'
import type { DetectedGame, Detector } from './types'

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'

/** Os 13 caracteres do fim do nome da família do pacote (PFN), calculados a partir do Publisher. */
export function publisherId(publisher: string): string {
  const h = createHash('sha256').update(Buffer.from(publisher, 'utf16le')).digest()
  let bits = ''
  for (let i = 0; i < 8; i++) bits += h[i].toString(2).padStart(8, '0')
  bits += '0'
  let out = ''
  for (let i = 0; i < 65; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5), 2)]
  return out
}

const xmlDecode = (s: string): string =>
  s.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/([A-Za-z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) out[m[1]] = xmlDecode(m[2])
  return out
}

export interface XboxGameConfig {
  pfn: string
  displayName: string | null
  executable: string | null
}

/** MicrosoftGame.config de um jogo da app Xbox (Content\MicrosoftGame.config). */
export function parseMicrosoftGameConfig(xml: string): XboxGameConfig | null {
  const identity = /<Identity\b[^>]*>/i.exec(xml)
  if (!identity) return null
  const id = attrs(identity[0])
  if (!id.Name || !id.Publisher) return null
  const shell = /<ShellVisuals\b[^>]*>/i.exec(xml)
  const display = shell ? attrs(shell[0]).DefaultDisplayName ?? null : null
  const exe = /<Executable\b[^>]*>/i.exec(xml)
  const exeName = exe ? attrs(exe[0]).Name ?? null : null
  return {
    pfn: `${id.Name}_${publisherId(id.Publisher)}`,
    // "ms-resource:…" é um texto traduzido que não dá para ler aqui
    displayName: display && !/^ms-resource:/i.test(display) ? display : null,
    executable:
      exeName && /^[^\\/:*?"<>|]+(\\[^\\/:*?"<>|]+)*\.exe$/i.test(exeName) && !exeName.split('\\').some((p) => /^\.+$/.test(p))
        ? exeName
        : null
  }
}

/** Ficheiro .GamingRoot na raiz do disco: "RGBX", um número e as pastas da app Xbox em UTF-16. */
export function parseGamingRoot(latin1: string): string[] {
  if (!latin1.startsWith('RGBX')) return []
  const text = Buffer.from(latin1.slice(8), 'latin1').toString('utf16le')
  return text
    .split('\u0000')
    .map((p) => p.trim().replace(/^[A-Za-z]:/, '').replace(/^[\\/]+/, '').replace(/[\\/]+$/, ''))
    .filter((p) => p.length > 0 && !p.includes('..'))
}

/** Jogos da app Xbox instalados em qualquer disco (pastas indicadas no .GamingRoot, ou XboxGames). */
export const detectXbox: Detector = async ({ fs, log }) => {
  const games: DetectedGame[] = []
  for (const root of await driveRoots(fs)) {
    let folders = ['XboxGames']
    const marker = win32.join(root, '.GamingRoot')
    try {
      if (fs.readBinary && (await fs.exists(marker))) {
        const listed = parseGamingRoot(await fs.readBinary(marker))
        if (listed.length) folders = listed
      }
    } catch (e) {
      log(`Xbox: .GamingRoot ilegível (${marker}): ${String(e)}`)
    }
    for (const folder of folders) {
      const base = win32.join(root, folder)
      let entries: string[]
      try {
        if (!(await fs.exists(base))) continue
        entries = await fs.list(base)
      } catch {
        continue
      }
      for (const entry of entries) {
        const content = win32.join(base, entry, 'Content')
        const config = win32.join(content, 'MicrosoftGame.config')
        try {
          if (!(await fs.exists(config))) continue
          const parsed = parseMicrosoftGameConfig(await fs.readText(config))
          if (!parsed) continue
          games.push({
            platform: 'xbox',
            platformGameId: parsed.pfn,
            name: parsed.displayName ?? entry,
            installDir: content,
            exePath: parsed.executable ? win32.join(content, parsed.executable) : null,
            installed: true
          })
        } catch (e) {
          log(`Xbox: jogo ignorado (${config}): ${String(e)}`)
        }
      }
    }
  }
  return games
}
