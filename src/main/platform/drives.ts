import type { FileSystem } from './types'

const LETTERS = 'CDEFGHIJKLMNOPQRSTUVWXYZ'.split('')

/** Discos com letra que existem neste PC (C:\, D:\, …). */
export async function driveRoots(fs: Pick<FileSystem, 'exists'>): Promise<string[]> {
  const found: string[] = []
  for (const l of LETTERS) {
    const root = `${l}:\\`
    try {
      if (await fs.exists(root)) found.push(root)
    } catch {
      // disco que não responde (rede desligada): ignora
    }
  }
  return found
}
