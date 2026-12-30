/** letras que cabem na nota "Onde fiquei" */
export const NOTE_MAX = 140

/** Uma só linha, sem espaços a mais nem carateres de controlo, e com o tamanho certo. */
export function cleanNote(v: unknown): string {
  if (typeof v !== 'string') return ''
  return [...v.replace(/[\p{Cc}\s]+/gu, ' ').trim()].slice(0, NOTE_MAX).join('').trim()
}
