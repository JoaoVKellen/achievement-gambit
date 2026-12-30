import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { chmod, copyFile, mkdir, open, rename, rm } from 'node:fs/promises'
import { dirname } from 'node:path'

export function hashFile(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const h = createHash('sha256')
    createReadStream(path).on('error', reject).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('hex')))
  })
}

/** Obriga o disco a gravar mesmo: sem isto, uma falha de luz podia deixar um ficheiro com o nome certo e vazio. */
async function flush(path: string): Promise<void> {
  const f = await open(path, 'r+')
  try { await f.sync() } finally { await f.close() }
}

/** O antivírus ou a loja podem ter o ficheiro preso uns instantes. */
export async function moveFile(from: string, to: string, tries = 5): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      return await rename(from, to)
    } catch (e) {
      if (i >= tries || !['EPERM', 'EBUSY', 'EACCES'].includes((e as NodeJS.ErrnoException).code ?? '')) throw e
      await new Promise((r) => setTimeout(r, 100 * i))
    }
  }
}

/** Copia e confirma, lendo do disco, que ficou igual ao que se esperava. */
export async function copyChecked(from: string, to: string, hash: string): Promise<void> {
  await mkdir(dirname(to), { recursive: true })
  await rm(to, { force: true })
  await copyFile(from, to)
  // a cópia herda "só de leitura", e nesse caso não se deixava gravar
  await chmod(to, 0o644)
  await flush(to)
  if ((await hashFile(to)) !== hash) {
    await rm(to, { force: true })
    throw new Error(`A cópia de ${from} não ficou igual`)
  }
}

/** Escreve um ficheiro inteiro ou nada. */
export async function writeWhole(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const tmp = `${path}.${randomBytes(4).toString('hex')}.tmp`
  const f = await open(tmp, 'w')
  try {
    await f.writeFile(text)
    await f.sync()
  } finally {
    await f.close()
  }
  await moveFile(tmp, path)
}
