import { spawn } from 'node:child_process'
import { win32 } from 'node:path'
import type { PlatformLink } from '../db/repo'

export interface LaunchTarget {
  kind: 'uri' | 'exe'
  value: string
}

export interface Opener {
  openExternal(u: string): Promise<void>
  spawnDetached(exe: string, cwd: string): void
}

function epicApp(id: string): string {
  return `com.epicgames.launcher://apps/${encodeURIComponent(id)}`
}

export function playTarget(link: PlatformLink, exePath: string | null): LaunchTarget {
  const id = link.platformGameId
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
    case 'native':
      if (!exePath) throw new Error('Jogo nativo sem caminho do executável')
      return { kind: 'exe', value: exePath }
  }
}

export function installTarget(link: PlatformLink): string | null {
  const id = link.platformGameId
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
    case 'native':
      return null
  }
}

export async function launch(target: LaunchTarget, opener: Opener): Promise<void> {
  if (target.kind === 'uri') {
    await opener.openExternal(target.value)
  } else {
    opener.spawnDetached(target.value, win32.dirname(target.value))
  }
}

export const electronOpener: Opener = {
  async openExternal(u: string): Promise<void> {
    const { shell } = await import('electron')
    await shell.openExternal(u)
  },
  spawnDetached(exe: string, cwd: string): void {
    spawn(exe, [], { cwd, detached: true, stdio: 'ignore' }).unref()
  }
}
