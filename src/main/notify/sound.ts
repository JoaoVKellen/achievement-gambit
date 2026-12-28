import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { join } from 'path'
import { BUILTIN_SOUNDS, MAX_SOUND_BYTES, sniffSound, synthSound, wavBytes, type BuiltinSound, type SoundChoice } from '../../shared/sounds'
import type { NotificationSoundData, SetSoundFileResult } from '../../shared/api'

/** O ficheiro de som do utilizador fica na pasta da app, com este nome e a extensão certa. */
const BASE = 'notificacao'
const EXTS = ['mp3', 'wav', 'ogg'] as const
const MIME: Record<(typeof EXTS)[number], string> = { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg' }

const cache = new Map<BuiltinSound, string>()

/** data:audio/wav dos sons da app, criados uma vez por arranque. */
export function builtinSoundUrl(id: BuiltinSound): string {
  let url = cache.get(id)
  if (!url) {
    url = `data:audio/wav;base64,${Buffer.from(wavBytes(synthSound(id))).toString('base64')}`
    cache.set(id, url)
  }
  return url
}

function existing(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter((f) => EXTS.some((e) => f === `${BASE}.${e}`))
}

/** Guarda o ficheiro escolhido (substitui o anterior). Só MP3, WAV ou OGG reconhecidos pelos primeiros bytes. */
export function saveSoundFile(dir: string, base64: unknown): SetSoundFileResult {
  if (typeof base64 !== 'string' || base64.length === 0) return { ok: false, error: 'vazio' }
  // 4 caracteres de base64 = 3 bytes: recusa antes de descodificar um ficheiro enorme
  if (base64.length > Math.ceil(MAX_SOUND_BYTES / 3) * 4 + 4) return { ok: false, error: 'grande' }
  const bytes = Buffer.from(base64, 'base64')
  if (bytes.length === 0) return { ok: false, error: 'vazio' }
  if (bytes.length > MAX_SOUND_BYTES) return { ok: false, error: 'grande' }
  const type = sniffSound(bytes)
  if (!type) return { ok: false, error: 'formato' }
  mkdirSync(dir, { recursive: true })
  for (const f of existing(dir)) unlinkSync(join(dir, f))
  writeFileSync(join(dir, `${BASE}.${type.ext}`), bytes)
  return { ok: true }
}

export function clearSoundFile(dir: string): void {
  for (const f of existing(dir)) unlinkSync(join(dir, f))
}

export function readSoundBytes(dir: string): Uint8Array | null {
  const f = existing(dir)[0]
  return f ? readFileSync(join(dir, f)) : null
}

export function loadSoundFileUrl(dir: string): string | null {
  const f = existing(dir)[0]
  if (!f) return null
  const ext = f.slice(BASE.length + 1) as (typeof EXTS)[number]
  const bytes = readFileSync(join(dir, f))
  if (bytes.length === 0 || bytes.length > MAX_SOUND_BYTES || !sniffSound(bytes)) return null
  return `data:${MIME[ext]};base64,${bytes.toString('base64')}`
}

/** Nome a mostrar do ficheiro escolhido: só o nome, sem pastas, curto. */
export function cleanSoundName(name: unknown): string {
  const base = typeof name === 'string' ? name.split(/[\\/]/).pop() ?? '' : ''
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim()
  return (clean || 'Som próprio').slice(0, 80)
}

/** O som a tocar para uma escolha; null quando é "Sem som" ou falta o ficheiro próprio. */
export function soundFor(choice: SoundChoice, volumePct: number, dir: string | undefined): NotificationSoundData | null {
  const volume = Math.max(0, Math.min(1, volumePct / 100))
  if (choice === 'nenhum' || volume === 0) return null
  if (choice === 'proprio') {
    const url = dir ? loadSoundFileUrl(dir) : null
    return url ? { url, volume } : null
  }
  return BUILTIN_SOUNDS.includes(choice) ? { url: builtinSoundUrl(choice), volume } : null
}
