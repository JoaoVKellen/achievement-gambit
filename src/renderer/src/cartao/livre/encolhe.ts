/** lado maior de uma imagem própria no cartão: dá para encher o cartão num ecrã de muita resolução */
const SIDE = 1300

const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => {
  const r = new FileReader()
  r.onload = () => ok(r.result as string)
  r.onerror = () => no(new Error('Não consegui ler esse ficheiro.'))
  r.readAsDataURL(b)
})

/** Uma imagem pronta a guardar (data: URL), com `max` bytes no máximo. O que se mexe (GIF ou WebP) ou já cabe fica como está. */
export async function shrink(file: File, max: number): Promise<string> {
  const limit = `${String(max / 1024 / 1024).replace('.', ',')} MB`
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error('Só PNG, JPG, WebP ou GIF.')
  const picture = await createImageBitmap(file).catch(() => null)
  if (!picture) throw new Error('Não consegui abrir essa imagem.')
  const k = Math.min(1, SIDE / Math.max(picture.width, picture.height))
  if (file.size <= max && (k === 1 || file.type === 'image/gif' || file.type === 'image/webp')) return asUrl(file)
  const head = new TextDecoder('latin1').decode(await file.slice(0, 64).arrayBuffer())
  if (file.type === 'image/gif' || head.includes('ANIM')) throw new Error(`Uma imagem que se mexe pode ter até ${limit}. Experimenta uma mais curta ou mais pequena.`)
  const cv = document.createElement('canvas')
  cv.width = Math.max(1, Math.round(picture.width * k))
  cv.height = Math.max(1, Math.round(picture.height * k))
  cv.getContext('2d')?.drawImage(picture, 0, 0, cv.width, cv.height)
  for (const q of [0.88, 0.75, 0.6]) {
    const out = await new Promise<Blob | null>((done) => cv.toBlob(done, 'image/webp', q))
    if (out && out.size <= max) return asUrl(out)
  }
  throw new Error(`Essa imagem tem mais de ${limit}.`)
}
