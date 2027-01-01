import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readSoundBytes, clearSoundFile, saveSoundFile } from '../notify/sound'
import { readMedia, saveMedia } from '../profileMedia'
import type { MediaSlot } from '../../shared/devices/protocol'
import type { MediaFiles } from './prefs'

/** As imagens do perfil e o som dos avisos, nas pastas de sempre; os que cá estavam antes de ligar ficam em keepDir. */
export function mediaFiles(mediaDir: string, soundDir: string, keepDir: string): MediaFiles {
  // pergunta-se de 5 em 5 minutos: só se volta a ler um ficheiro que mudou
  const hashes = new Map<MediaSlot, { mark: string; hash: string }>()
  const read = (slot: MediaSlot): Uint8Array | null => (slot === 'som' ? readSoundBytes(soundDir) : readMedia(mediaDir, slot))
  const write = (slot: MediaSlot, bytes: Uint8Array | null): void => {
    const base64 = bytes && Buffer.from(bytes).toString('base64')
    hashes.delete(slot)
    if (slot !== 'som') saveMedia(mediaDir, slot, base64)
    else if (base64 === null) clearSoundFile(soundDir)
    else {
      const r = saveSoundFile(soundDir, base64)
      if (!r.ok) throw new Error(`Som inválido (${r.error})`)
    }
  }
  const stamp = (slot: MediaSlot): string => {
    const [dir, base] = slot === 'som' ? [soundDir, 'notificacao'] : [mediaDir, slot]
    const file = existsSync(dir) ? readdirSync(dir).find((f) => f.startsWith(`${base}.`)) : undefined
    if (!file) return ''
    const s = statSync(join(dir, file))
    return `${file}:${s.size}:${s.mtimeMs}`
  }
  return {
    read,
    write,
    hash: (slot) => {
      let mark: string
      try {
        mark = stamp(slot)
      } catch {
        return null
      }
      const old = hashes.get(slot)
      if (old?.mark === mark) return old.hash
      const bytes = mark ? read(slot) : null
      if (mark && !bytes) return null
      const hash = bytes ? createHash('sha256').update(bytes).digest('hex') : ''
      hashes.set(slot, { mark, hash })
      return hash
    },
    keep: (slot) => {
      const bytes = read(slot)
      if (!bytes) return
      mkdirSync(keepDir, { recursive: true })
      writeFileSync(join(keepDir, slot), bytes)
    },
    restore: (slot) => {
      const file = join(keepDir, slot)
      if (existsSync(file)) write(slot, readFileSync(file))
    }
  }
}
