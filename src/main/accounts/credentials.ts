import type { AccountId } from '../../shared/api'
import type { Cipher, SecretStore } from '../secrets'
import type { Credentials } from './types'

const file = (id: AccountId): string => `account-${id}.bin`

export function saveCredentials(id: AccountId, c: Credentials, store: SecretStore, cipher: Cipher): void {
  if (!cipher.isAvailable() || !store.isAvailable()) {
    throw new Error('A cifra do sistema não está disponível; a autorização não foi guardada.')
  }
  store.write(file(id), cipher.encrypt(JSON.stringify(c)))
}

export function loadCredentials(id: AccountId, store: SecretStore, cipher: Cipher): Credentials | null {
  if (!cipher.isAvailable()) return null
  const data = store.read(file(id))
  if (!data) return null
  try {
    const v = JSON.parse(cipher.decrypt(data)) as Credentials
    return typeof v.accessToken === 'string' && typeof v.userId === 'string' ? v : null
  } catch {
    return null
  }
}

export function clearCredentials(id: AccountId, store: SecretStore): void {
  store.remove(file(id))
}
