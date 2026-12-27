/**
 * Steam Deck (SteamOS). No Modo de Jogo o ecrã é desenhado pelo gamescope: não há ambiente de trabalho,
 * atalhos globais nem janelas "sempre por cima", e cada app corre dentro da Steam.
 */

type Env = Record<string, string | undefined>

export const isLinux = (platform: string = process.platform): boolean => platform === 'linux'

/** A app foi aberta no Modo de Jogo (sessão do gamescope), e não no ambiente de trabalho. */
export function isGameMode(env: Env = process.env, platform: string = process.platform): boolean {
  if (!isLinux(platform)) return false
  return !!env['GAMESCOPE_WAYLAND_DISPLAY'] || (env['XDG_CURRENT_DESKTOP'] ?? '').toLowerCase() === 'gamescope'
}

/**
 * Ambiente para abrir a janela do overlay: sem a biblioteca do overlay da Steam (LD_PRELOAD), que a
 * tomaria por um jogo, e no ecrã X principal do gamescope, o único onde ele aceita overlays.
 */
export function overlayEnv(env: Env, display: string): Env {
  const out: Env = { ...env, DISPLAY: display }
  delete out['LD_PRELOAD']
  return out
}

/** Ambiente para chamar programas do sistema: sem os caminhos que o AppImage põe só para a app. */
export function systemEnv(env: Env): Env {
  const out: Env = { ...env }
  for (const k of ['LD_PRELOAD', 'LD_LIBRARY_PATH', 'APPDIR', 'APPIMAGE', 'ARGV0', 'OWD']) delete out[k]
  return out
}
