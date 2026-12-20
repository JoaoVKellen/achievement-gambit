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
      writeFileSync(join(dir, name), data)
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
