import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface SecretStore {
  isAvailable(): boolean
  write(name: string, data: Buffer): void
  read(name: string): Buffer | null
  remove(name: string): void
}

export interface Cipher {
  isAvailable(): boolean
  encrypt(s: string): Buffer
  decrypt(b: Buffer): string
}

const STEAM_KEY_FILE = 'steam-key.bin'

export function isValidSteamKeyFormat(key: string): boolean {
  return /^[0-9a-fA-F]{32}$/.test(key)
}

export function saveSteamKey(key: string, store: SecretStore, cipher: Cipher): void {
  const trimmed = key.trim()
  if (!isValidSteamKeyFormat(trimmed)) {
    throw new Error('Chave Steam inválida: tem de ter 32 caracteres hexadecimais.')
  }
  if (!cipher.isAvailable() || !store.isAvailable()) {
    throw new Error('A cifra do sistema não está disponível; a chave não foi guardada.')
  }
  store.write(STEAM_KEY_FILE, cipher.encrypt(trimmed))
}

export function loadSteamKey(store: SecretStore, cipher: Cipher): string | null {
  if (!cipher.isAvailable()) return null
  const data = store.read(STEAM_KEY_FILE)
  if (!data) return null
  try {
    return cipher.decrypt(data)
  } catch {
    return null
  }
}

export function clearSteamKey(store: SecretStore): void {
  store.remove(STEAM_KEY_FILE)
}

/** Chave das fontes de preços (GG.deals): cifrada como a da Steam, nunca no código. */
const PRICE_KEY_FILES = { ggdeals: 'ggdeals-key.bin' } as const
export type PriceKeySource = keyof typeof PRICE_KEY_FILES

/** O IsThereAnyDeal saiu do separador Comprar (0.9.2): a chave que lá estava guardada é apagada. */
export function forgetItadKey(store: SecretStore): void {
  store.remove('itad-key.bin')
}

export function isValidPriceKeyFormat(key: string): boolean {
  return /^[A-Za-z0-9_-]{16,128}$/.test(key)
}

export function savePriceKey(source: PriceKeySource, key: string, store: SecretStore, cipher: Cipher): void {
  const trimmed = key.trim()
  if (!isValidPriceKeyFormat(trimmed)) throw new Error('Chave inválida')
  if (!cipher.isAvailable() || !store.isAvailable()) throw new Error('A cifra do sistema não está disponível; a chave não foi guardada.')
  store.write(PRICE_KEY_FILES[source], cipher.encrypt(trimmed))
}

export function loadPriceKey(source: PriceKeySource, store: SecretStore, cipher: Cipher): string | null {
  if (!cipher.isAvailable()) return null
  const data = store.read(PRICE_KEY_FILES[source])
  if (!data) return null
  try {
    return cipher.decrypt(data)
  } catch {
    return null
  }
}

export function clearPriceKey(source: PriceKeySource, store: SecretStore): void {
  store.remove(PRICE_KEY_FILES[source])
}

/** Chave da SteamGridDB (imagens dos jogos sem capa): cifrada como as outras, nunca no código. */
const IMAGE_KEY_FILE = 'steamgriddb-key.bin'

export function saveImageKey(key: string, store: SecretStore, cipher: Cipher): void {
  const trimmed = key.trim()
  if (!isValidPriceKeyFormat(trimmed)) throw new Error('Chave inválida')
  if (!cipher.isAvailable() || !store.isAvailable()) throw new Error('A cifra do sistema não está disponível; a chave não foi guardada.')
  store.write(IMAGE_KEY_FILE, cipher.encrypt(trimmed))
}

export function loadImageKey(store: SecretStore, cipher: Cipher): string | null {
  if (!cipher.isAvailable()) return null
  const data = store.read(IMAGE_KEY_FILE)
  if (!data) return null
  try {
    return cipher.decrypt(data)
  } catch {
    return null
  }
}

export function clearImageKey(store: SecretStore): void {
  store.remove(IMAGE_KEY_FILE)
}

/** Conta do RetroAchievements (utilizador e chave da Web API): cifrada como as outras, nunca no código. */
const RETRO_FILE = 'retroachievements.bin'

export function saveRetroCredentials(c: { user: string; key: string }, store: SecretStore, cipher: Cipher): void {
  if (!cipher.isAvailable() || !store.isAvailable()) throw new Error('A cifra do sistema não está disponível; a chave não foi guardada.')
  store.write(RETRO_FILE, cipher.encrypt(JSON.stringify({ user: c.user, key: c.key })))
}

export function loadRetroCredentials(store: SecretStore, cipher: Cipher): { user: string; key: string } | null {
  if (!cipher.isAvailable()) return null
  const data = store.read(RETRO_FILE)
  if (!data) return null
  try {
    const o = JSON.parse(cipher.decrypt(data)) as { user?: unknown; key?: unknown }
    return typeof o.user === 'string' && typeof o.key === 'string' ? { user: o.user, key: o.key } : null
  } catch {
    return null
  }
}

export function clearRetroCredentials(store: SecretStore): void {
  store.remove(RETRO_FILE)
}

/** Cifra real via safeStorage. Electron é importado só quando é usado. */
export const electronCipher: Cipher = {
  isAvailable() {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('electron') as typeof import('electron')).safeStorage.isEncryptionAvailable()
  },
  encrypt(s) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('electron') as typeof import('electron')).safeStorage.encryptString(s)
  },
  decrypt(b) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('electron') as typeof import('electron')).safeStorage.decryptString(b)
  }
}

/** Guarda ficheiros em `dir` (app.getPath('userData')). */
export function fileSecretStore(dir: string): SecretStore {
  return {
    isAvailable: () => true,
    write(name, data) {
      mkdirSync(dir, { recursive: true })
      // só o próprio utilizador lê (em Linux; no Windows não muda nada)
      writeFileSync(join(dir, name), data, { mode: 0o600 })
    },
    read(name) {
      try {
        return readFileSync(join(dir, name))
      } catch {
        return null
      }
    },
    remove(name) {
      rmSync(join(dir, name), { force: true })
    }
  }
}
