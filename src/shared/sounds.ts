/**
 * Sons das notificações, todos criados aqui por síntese (originais do Gambit, sem ficheiros de terceiros).
 * Cada som é uma lista de notas curtas, num timbre retro, transformada em WAV mono de 16 bits.
 */

export const BUILTIN_SOUNDS = ['bolha', 'blip', 'arcada', 'sino'] as const
export type BuiltinSound = (typeof BUILTIN_SOUNDS)[number]
export const SOUND_CHOICES = [...BUILTIN_SOUNDS, 'proprio', 'nenhum'] as const
export type SoundChoice = (typeof SOUND_CHOICES)[number]

export const SOUND_LABELS: Record<SoundChoice, string> = {
  bolha: 'Bolha',
  blip: 'Blip 8 bits',
  arcada: 'Arcada',
  sino: 'Sino',
  proprio: 'Ficheiro meu',
  nenhum: 'Sem som'
}

export const SOUND_RATE = 22050
/** ficheiro de som próprio: até 1 MB (um som de notificação tem poucos KB) */
export const MAX_SOUND_BYTES = 1024 * 1024

type Wave = 'redondo' | 'quadrado' | 'triangulo' | 'sino'

interface Note {
  /** início, em segundos */
  at: number
  /** frequência em Hz */
  hz: number
  /** duração até ao silêncio, em segundos */
  len: number
  wave: Wave
  gain: number
  /** a nota começa abaixo e sobe até à frequência certa (efeito "bolha"), em segundos */
  glide?: number
  /** decaimento exponencial: quanto maior, mais curto */
  decay: number
}

const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12)

/** As notas de cada som (MIDI: 60 = Dó central). */
function score(id: BuiltinSound): Note[] {
  switch (id) {
    case 'bolha':
      // "blup-blip" suave, como uma mensagem a chegar num chat retro: Mi5 curto e Lá5 a subir de baixo
      return [
        { at: 0, hz: hz(76), len: 0.11, wave: 'redondo', gain: 0.55, glide: 0.03, decay: 14 },
        { at: 0.085, hz: hz(81), len: 0.42, wave: 'redondo', gain: 0.75, glide: 0.035, decay: 7 }
      ]
    case 'blip':
      // dois bipes de onda quadrada, à consola de 8 bits: Dó6 e Sol6
      return [
        { at: 0, hz: hz(84), len: 0.07, wave: 'quadrado', gain: 0.55, decay: 6 },
        { at: 0.075, hz: hz(91), len: 0.16, wave: 'quadrado', gain: 0.55, decay: 12 }
      ]
    case 'arcada':
      // arpejo de Dó maior em onda triangular, a última nota fica a soar
      return [
        { at: 0, hz: hz(72), len: 0.07, wave: 'triangulo', gain: 0.6, decay: 8 },
        { at: 0.06, hz: hz(76), len: 0.07, wave: 'triangulo', gain: 0.6, decay: 8 },
        { at: 0.12, hz: hz(79), len: 0.07, wave: 'triangulo', gain: 0.6, decay: 8 },
        { at: 0.18, hz: hz(84), len: 0.34, wave: 'triangulo', gain: 0.7, decay: 9 }
      ]
    case 'sino':
      // um toque de sino curto e limpo (Dó6), com um eco mais baixo
      return [
        { at: 0, hz: hz(84), len: 0.75, wave: 'sino', gain: 0.6, decay: 6 },
        { at: 0.12, hz: hz(79), len: 0.6, wave: 'sino', gain: 0.25, decay: 7 }
      ]
  }
}

function osc(wave: Wave, phase: number, tSec: number): number {
  const p = phase - Math.floor(phase)
  switch (wave) {
    case 'redondo':
      // seno com um pouco de 2.º e 3.º harmónicos: arredondado, como os sons de chat antigos
      return 0.78 * Math.sin(2 * Math.PI * p) + 0.18 * Math.sin(4 * Math.PI * p) + 0.04 * Math.sin(6 * Math.PI * p)
    case 'quadrado':
      // ciclo de 25%, típico dos chips de som antigos, sem componente contínua (média zero)
      return p < 0.25 ? 1 : -1 / 3
    case 'triangulo':
      return p < 0.5 ? 4 * p - 1 : 3 - 4 * p
    case 'sino': {
      // parciais inarmónicos de um sino pequeno; os mais altos morrem mais depressa
      const a = Math.sin(2 * Math.PI * p)
      const b = 0.35 * Math.exp(-tSec * 9) * Math.sin(2 * Math.PI * ((phase * 2.76) % 1))
      const c = 0.15 * Math.exp(-tSec * 16) * Math.sin(2 * Math.PI * ((phase * 5.4) % 1))
      return (a + b + c) / 1.5
    }
  }
}

/** Amostras do som (−1 a 1), à taxa SOUND_RATE. */
export function synthSound(id: BuiltinSound, rate = SOUND_RATE): Float32Array {
  const notes = score(id)
  const total = Math.max(...notes.map((n) => n.at + n.len)) + 0.02
  const out = new Float32Array(Math.ceil(total * rate))
  const attack = 0.004
  for (const n of notes) {
    const start = Math.round(n.at * rate)
    const count = Math.round(n.len * rate)
    let phase = 0
    for (let i = 0; i < count && start + i < out.length; i++) {
      const t = i / rate
      // a frequência sobe de 80% até 100% durante o glide
      const f = n.glide && t < n.glide ? n.hz * (0.8 + 0.2 * (t / n.glide)) : n.hz
      phase += f / rate
      // ataque curto, decaimento exponencial e 15 ms de saída para não estalar
      const env =
        Math.min(1, t / attack) * Math.exp(-t * n.decay) * Math.min(1, (n.len - t) / 0.015)
      out[start + i] += n.gain * env * osc(n.wave, phase, t)
    }
  }
  if (notes.some((n) => n.wave === 'quadrado')) {
    // volume em 16 degraus, como nos chips de 8 bits
    for (let i = 0; i < out.length; i++) out[i] = Math.round(out[i] * 16) / 16
  }
  let peak = 0
  for (const v of out) peak = Math.max(peak, Math.abs(v))
  if (peak > 0.9) for (let i = 0; i < out.length; i++) out[i] *= 0.9 / peak
  return out
}

/** WAV PCM mono de 16 bits. */
export function wavBytes(samples: Float32Array, rate = SOUND_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2)
  const v = new DataView(bytes.buffer)
  const text = (at: number, s: string): void => {
    for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i))
  }
  text(0, 'RIFF')
  v.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true) // PCM
  v.setUint16(22, 1, true) // mono
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  text(36, 'data')
  v.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    v.setInt16(44 + i * 2, Math.round(s * 32767), true)
  }
  return bytes
}

/** Tipo de um ficheiro de som pelos primeiros bytes (não confia na extensão). */
export function sniffSound(b: Uint8Array): { ext: 'mp3' | 'wav' | 'ogg'; mime: string } | null {
  const ascii = (from: number, to: number): string => String.fromCharCode(...b.subarray(from, to))
  if (b.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE') return { ext: 'wav', mime: 'audio/wav' }
  if (b.length > 4 && ascii(0, 4) === 'OggS') return { ext: 'ogg', mime: 'audio/ogg' }
  if (b.length > 3 && ascii(0, 3) === 'ID3') return { ext: 'mp3', mime: 'audio/mpeg' }
  // MP3 sem etiqueta ID3: começa logo numa trama (11 bits a 1)
  if (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return { ext: 'mp3', mime: 'audio/mpeg' }
  return null
}
