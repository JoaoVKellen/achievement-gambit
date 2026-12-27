import { describe, it, expect } from 'vitest'
import { codeFromLink, formatCode, newCode, normalizeCode, openBytes, pairingFrom, randomKey, sealBytes } from '../../src/shared/mobile/crypto'

const text = (b: Uint8Array): string => new TextDecoder().decode(b)
const bytes = (s: string): Uint8Array<ArrayBuffer> => new TextEncoder().encode(s) as Uint8Array<ArrayBuffer>

describe('código de ligação', () => {
  it('tem 24 caracteres sem letras que se confundem, e nunca se repete', () => {
    const codes = Array.from({ length: 200 }, newCode)
    for (const c of codes) expect(c).toMatch(/^[0-9A-HJKMNP-TV-Z]{24}$/)
    expect(new Set(codes).size).toBe(200)
  })
  it('mostra-se em grupos de quatro', () => {
    expect(formatCode('K7QM2XRA94TDHW3PE1V86NCB')).toBe('K7QM-2XRA-94TD-HW3P-E1V8-6NCB')
  })
  it('aceita minúsculas, espaços, traços e as letras O, I e L no lugar de 0 e 1', () => {
    expect(normalizeCode(' k7qm-2xra 94td\nhw3p-elv8-6ncb ')).toBe('K7QM2XRA94TDHW3PE1V86NCB')
    expect(normalizeCode('OIL1-0000-0000-0000-0000-0000')).toBe('011100000000000000000000')
  })
  it('recusa códigos incompletos ou com caracteres estranhos', () => {
    expect(normalizeCode('K7QM')).toBeNull()
    expect(normalizeCode('K7QM2XRA94TDHW3PE1V86NC!')).toBeNull()
  })
  it('lê o código do endereço que está no QR', () => {
    expect(codeFromLink('https://perfis.example/#ligar=K7QM2XRA94TDHW3PE1V86NCB')).toBe('K7QM2XRA94TDHW3PE1V86NCB')
    expect(codeFromLink('https://outro.example/')).toBeNull()
  })
  it('o identificador que o servidor vê não é o código, e é sempre o mesmo para o mesmo código', async () => {
    const code = newCode()
    const a = await pairingFrom(code)
    expect(a.id).toMatch(/^[0-9a-f]{32}$/)
    expect((await pairingFrom(code)).id).toBe(a.id)
    expect((await pairingFrom(newCode())).id).not.toBe(a.id)
  })
})

describe('cifra', () => {
  it('só abre com a mesma chave e o mesmo contexto', async () => {
    const key = randomKey()
    const sealed = await sealBytes(key, bytes('olá'), 'conta-1')
    expect(text(sealed)).not.toContain('olá')
    expect(text(await openBytes(key, sealed, 'conta-1'))).toBe('olá')
    await expect(openBytes(randomKey(), sealed, 'conta-1')).rejects.toThrow()
    await expect(openBytes(key, sealed, 'conta-2')).rejects.toThrow()
  })
})
