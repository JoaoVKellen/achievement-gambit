import { spawn } from 'node:child_process'
import { win32 } from 'node:path'
import type { PlatformLink } from '../db/repo'

export interface LaunchTarget {
  kind: 'uri' | 'exe'
  value: string
}

export interface Opener {
  openExternal(u: string): Promise<void>
  spawnDetached(exe: string, cwd: string): void | Promise<void>
}

function epicApp(encodedId: string): string {
  return `com.epicgames.launcher://apps/${encodedId}`
}

export function playTarget(link: PlatformLink, exePath: string | null): LaunchTarget {
  const id = encodeURIComponent(link.platformGameId)
  switch (link.platform) {
    case 'steam':
      return { kind: 'uri', value: `steam://rungameid/${id}` }
    case 'epic':
      return { kind: 'uri', value: `${epicApp(id)}?action=launch&silent=true` }
    case 'ubisoft':
      return { kind: 'uri', value: `uplay://launch/${id}/0` }
    case 'gog':
      return exePath
        ? { kind: 'exe', value: exePath }
        : { kind: 'uri', value: `goggalaxy://openGameView/${id}` }
    case 'ea':
      return { kind: 'uri', value: `origin2://game/launch?offerIds=${id}` }
    case 'xbox':
      // abre a página do jogo na Microsoft Store, onde está o botão Jogar
      return { kind: 'uri', value: `ms-windows-store://pdp/?PFN=${id}` }
    case 'battlenet':
      return { kind: 'uri', value: `battlenet://${id}` }
    case 'rockstar':
      // o executável do jogo arranca-o pelo Rockstar Games Launcher
      if (!exePath) throw new Error('Jogo Rockstar sem executável')
      return { kind: 'exe', value: exePath }
    case 'psn':
    case 'nintendo':
      // jogo de consola: não arranca no PC (a app abre a loja da consola, ver consoleStoreUrl)
      throw new Error('Jogo de consola')
    case 'native':
      if (!exePath) throw new Error('Jogo nativo sem caminho do executável')
      return { kind: 'exe', value: exePath }
  }
}

/** Jogos de consola: "Ver na loja" abre a loja da consola, procurando pelo nome do jogo. */
export function consoleStoreUrl(platform: PlatformLink['platform'], name: string): string | null {
  const q = encodeURIComponent(name)
  if (platform === 'psn') return `https://store.playstation.com/pt-pt/search/${q}`
  // Nintendo eShop da Europa, em português (a pesquisa do site da Nintendo)
  if (platform === 'nintendo') return `https://www.nintendo.com/pt-pt/Pesquisa/Pesquisa-299117.html?q=${q}`
  return null
}

export function installTarget(link: PlatformLink): string | null {
  const id = encodeURIComponent(link.platformGameId)
  switch (link.platform) {
    case 'steam':
      return `steam://install/${id}`
    case 'epic':
      return `${epicApp(id)}?action=install`
    case 'ubisoft':
      return `uplay://install/${id}`
    case 'gog':
      return `goggalaxy://openGameView/${id}`
    case 'ea':
      return `origin2://game/launch?offerIds=${id}`
    case 'xbox':
      return `ms-windows-store://pdp/?PFN=${id}`
    case 'battlenet':
      return `battlenet://${id}`
    case 'rockstar':
      return null
    case 'psn':
    case 'nintendo':
      return null
    case 'native':
      return null
  }
}

export async function launch(target: LaunchTarget, opener: Opener): Promise<void> {
  if (target.kind === 'uri') {
    await opener.openExternal(target.value)
  } else {
    await opener.spawnDetached(target.value, win32.dirname(target.value))
  }
}

export const electronOpener: Opener = {
  async openExternal(u: string): Promise<void> {
    const { shell } = await import('electron')
    await shell.openExternal(u)
  },
  spawnDetached(exe: string, cwd: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(exe, [], { cwd, detached: true, stdio: 'ignore' })
      child.once('error', reject)
      child.once('spawn', () => {
        child.unref()
        resolve()
      })
    })
  }
}
