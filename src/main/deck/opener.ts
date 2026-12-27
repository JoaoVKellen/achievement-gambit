import { spawn } from 'node:child_process'
import type { Opener } from '../launch/launcher'
import { systemEnv } from './env'
import { HEROIC_FLATPAK } from './heroic'

type Run = (cmd: string, args: string[]) => Promise<void>

const run: Run = (cmd, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore', env: systemEnv(process.env) as NodeJS.ProcessEnv })
    child.once('error', reject)
    child.once('spawn', () => {
      child.unref()
      resolve()
    })
  })

/**
 * Em Linux os endereços steam:// e heroic:// vão direitos ao programa certo: no Modo de Jogo não há um ambiente
 * de trabalho que saiba a quem os entregar. Se o comando não existir, segue o caminho normal.
 */
export function createLinuxOpener(base: Opener, heroicFlatpak: () => Promise<boolean>, exec: Run = run): Opener {
  return {
    ...base,
    async openExternal(u) {
      if (/^steam:\/\//i.test(u)) {
        try {
          return await exec('steam', [u])
        } catch {
          // sem o comando "steam"
        }
      }
      if (/^heroic:\/\//i.test(u)) {
        try {
          return await ((await heroicFlatpak()) ? exec('flatpak', ['run', HEROIC_FLATPAK, u]) : exec('heroic', [u]))
        } catch {
          // Heroic em AppImage: só o ambiente de trabalho sabe onde está
        }
      }
      await base.openExternal(u)
    }
  }
}
