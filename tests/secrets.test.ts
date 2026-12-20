import { describe, expect, it } from 'vitest'
import {
  isValidSteamKeyFormat,
  loadSteamKey,
  saveSteamKey,
  type Cipher,
  type SecretStore
} from '../src/main/secrets'

const KEY = 'ABCDEF0123456789abcdef0123456789'

function memStore(): SecretStore & { data: Map<string, Buffer> } {
  const data = new Map<string, Buffer>()
  return {
    data,
    isAvailable: () => true,
    write: (n, b) => void data.set(n, b),
    read: (n) => data.get(n) ?? null,
    remove: (n) => void data.delete(n)
  }
}
const cipher = (available = true): Cipher => ({
  isAvailable: () => available,
  encrypt: (s) => Buffer.from(Buffer.from(s, 'utf8').reverse()),
  decrypt: (b) => Buffer.from(b).reverse().toString('utf8')
})

describe('isValidSteamKeyFormat', () => {
  it('aceita 32 hex', () => expect(isValidSteamKeyFormat(KEY)).toBe(true))
  it('rejeita 31 caracteres', () => expect(isValidSteamKeyFormat(KEY.slice(1))).toBe(false))
  it('rejeita espaços e não-hex', () => {
    expect(isValidSteamKeyFormat(' ' + KEY)).toBe(false)
    expect(isValidSteamKeyFormat(KEY + ' ')).toBe(false)
    expect(isValidSteamKeyFormat('Z' + KEY.slice(1))).toBe(false)
  })
})

describe('chave Steam', () => {
  it('grava cifrada e lê de volta', () => {
    const s = memStore()
    saveSteamKey(KEY, s, cipher())
    const raw = [...s.data.values()][0]
    expect(raw.toString('utf8')).not.toContain(KEY)
    expect(raw.equals(Buffer.from(KEY))).toBe(false)
    expect(loadSteamKey(s, cipher())).toBe(KEY)
  })
  it('faz trim antes de validar', () => {
    const s = memStore()
    saveSteamKey('  ' + KEY + '\n', s, cipher())
    expect(loadSteamKey(s, cipher())).toBe(KEY)
  })
  it('rejeita formato inválido sem gravar', () => {
    const s = memStore()
    expect(() => saveSteamKey('abc', s, cipher())).toThrow()
    expect(s.data.size).toBe(0)
  })
  it('sem cifra disponível, lança e não grava nada', () => {
    const s = memStore()
    expect(() => saveSteamKey(KEY, s, cipher(false))).toThrow(/cifra/i)
    expect(s.data.size).toBe(0)
  })
  it('load devolve null sem chave, ou sem cifra, ou se decifrar falha', () => {
    const s = memStore()
    expect(loadSteamKey(s, cipher())).toBeNull()
    saveSteamKey(KEY, s, cipher())
    expect(loadSteamKey(s, cipher(false))).toBeNull()
    const bad: Cipher = { ...cipher(), decrypt: () => { throw new Error('x') } }
    expect(loadSteamKey(s, bad)).toBeNull()
  })
})
