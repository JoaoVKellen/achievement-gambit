import { describe, it, expect } from 'vitest'
import { mkdtempSync, readdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { BUILTIN_SOUNDS, MAX_SOUND_BYTES, SOUND_RATE, sniffSound, synthSound, wavBytes } from '../../src/shared/sounds'
import { builtinSoundUrl, cleanSoundName, clearSoundFile, loadSoundFileUrl, saveSoundFile, soundFor } from '../../src/main/notify/sound'

const b64 = (s: string | Uint8Array): string => Buffer.from(s as string, 'binary').toString('base64')
const MP3 = 'ID3\x04\x00\x00\x00\x00\x00\x00' + '\x00'.repeat(32)

describe('sons da app', () => {
  it.each(BUILTIN_SOUNDS)('%s: curto, audível, sem saturar, sem componente contínua e sem estalo no fim', (id) => {
    const s = synthSound(id)
    const secs = s.length / SOUND_RATE
    expect(secs).toBeGreaterThan(0.15)
    expect(secs).toBeLessThan(1)
    let peak = 0
    let sum = 0
    for (const v of s) {
      peak = Math.max(peak, Math.abs(v))
      sum += v
    }
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThanOrEqual(0.9)
    expect(Math.abs(sum / s.length)).toBeLessThan(0.01)
    // os últimos 10 ms estão em silêncio
    for (const v of s.subarray(s.length - Math.round(SOUND_RATE * 0.01))) expect(Math.abs(v)).toBeLessThan(0.01)
  })
  it('WAV mono de 16 bits com cabeçalho certo', () => {
    const s = synthSound('blip')
    const w = wavBytes(s)
    const v = new DataView(w.buffer)
    expect(String.fromCharCode(...w.subarray(0, 4))).toBe('RIFF')
    expect(String.fromCharCode(...w.subarray(8, 12))).toBe('WAVE')
    expect(v.getUint16(22, true)).toBe(1)
    expect(v.getUint32(24, true)).toBe(SOUND_RATE)
    expect(v.getUint16(34, true)).toBe(16)
    expect(v.getUint32(40, true)).toBe(s.length * 2)
    expect(w.length).toBe(44 + s.length * 2)
    expect(sniffSound(w)?.ext).toBe('wav')
    expect(builtinSoundUrl('bolha')).toMatch(/^data:audio\/wav;base64,UklGR/)
  })
  it('reconhece MP3, OGG e WAV pelos primeiros bytes', () => {
    const bytes = (s: string): Uint8Array => Uint8Array.from(Buffer.from(s, 'binary'))
    expect(sniffSound(bytes(MP3))?.mime).toBe('audio/mpeg')
    expect(sniffSound(bytes('\xff\xfb\x90\x64\x00'))?.ext).toBe('mp3')
    expect(sniffSound(bytes('OggS\x00\x02'))?.ext).toBe('ogg')
    expect(sniffSound(bytes('MZ\x90\x00 executável'))).toBeNull()
    expect(sniffSound(bytes('<html>'))).toBeNull()
  })
})

describe('ficheiro de som do utilizador', () => {
  const dir = (): string => join(mkdtempSync(join(tmpdir(), 'ag-som-')), 'sons')
  it('guarda MP3, substitui o anterior e apaga', () => {
    const d = dir()
    expect(saveSoundFile(d, b64(MP3))).toEqual({ ok: true })
    expect(readdirSync(d)).toEqual(['notificacao.mp3'])
    expect(loadSoundFileUrl(d)).toMatch(/^data:audio\/mpeg;base64,/)
    expect(saveSoundFile(d, b64('OggS\x00\x02' + '\x00'.repeat(20)))).toEqual({ ok: true })
    expect(readdirSync(d)).toEqual(['notificacao.ogg'])
    clearSoundFile(d)
    expect(readdirSync(d)).toEqual([])
    expect(loadSoundFileUrl(d)).toBeNull()
  })
  it('recusa outros ficheiros, vazios ou maiores do que 1 MB', () => {
    const d = dir()
    expect(saveSoundFile(d, b64('MZ executável do Windows'))).toEqual({ ok: false, error: 'formato' })
    expect(saveSoundFile(d, '')).toEqual({ ok: false, error: 'vazio' })
    expect(saveSoundFile(d, 42)).toEqual({ ok: false, error: 'vazio' })
    expect(saveSoundFile(d, b64(MP3 + '\x00'.repeat(MAX_SOUND_BYTES)))).toEqual({ ok: false, error: 'grande' })
  })
  it('um ficheiro trocado à mão por outra coisa não toca', () => {
    const d = dir()
    saveSoundFile(d, b64(MP3))
    writeFileSync(join(d, 'notificacao.mp3'), 'já não é som')
    expect(loadSoundFileUrl(d)).toBeNull()
  })
  it('nome a mostrar sem pastas nem caracteres de controlo', () => {
    expect(cleanSoundName('C:\\Users\\joao\\Música\\aviso.mp3')).toBe('aviso.mp3')
    expect(cleanSoundName('/home/x/som\u0007.wav')).toBe('som.wav')
    expect(cleanSoundName(undefined)).toBe('Som próprio')
    expect(cleanSoundName('a'.repeat(200))).toHaveLength(80)
  })
  it('o som a tocar: da app, o ficheiro próprio, ou nada', () => {
    const d = dir()
    expect(soundFor('sino', 50, d)).toEqual({ url: builtinSoundUrl('sino'), volume: 0.5 })
    expect(soundFor('nenhum', 50, d)).toBeNull()
    expect(soundFor('bolha', 0, d)).toBeNull()
    expect(soundFor('proprio', 80, d)).toBeNull()
    saveSoundFile(d, b64(MP3))
    expect(soundFor('proprio', 80, d)).toEqual({ url: loadSoundFileUrl(d), volume: 0.8 })
    expect(soundFor('proprio', 80, undefined)).toBeNull()
  })
})
