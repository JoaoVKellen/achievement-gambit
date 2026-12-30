import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** Os ficheiros das cenas do cartão que já desceram do servidor (vídeos de cerca de 1 MB). */
export interface SceneFileStore {
  read(name: string): Uint8Array<ArrayBuffer> | null
  write(name: string, bytes: Uint8Array): void
}

export function createSceneFiles(dir: string): SceneFileStore {
  return {
    read(name) {
      try {
        const b = readFileSync(join(dir, name))
        return b.length > 0 ? new Uint8Array(b) : null
      } catch {
        return null
      }
    },
    write(name, bytes) {
      try {
        mkdirSync(dir, { recursive: true })
        // escreve ao lado e troca no fim, para nunca ficar meio ficheiro com o nome certo
        writeFileSync(join(dir, `${name}.novo`), bytes)
        renameSync(join(dir, `${name}.novo`), join(dir, name))
      } catch {
        // sem lugar no disco: a cena volta a descer da próxima vez
      }
    }
  }
}
