import { chmod, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { posix } from 'node:path'

/** Um valor de Exec= entre aspas, como manda a especificação dos ficheiros .desktop. */
const quoteExec = (p: string): string => `"${p.replace(/[\\"`$]/g, '\\$&').replace(/\\/g, '\\\\').replace(/%/g, '%%')}"`

export function desktopEntry(appImage: string, icon: string): string {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Name=Ourox',
    'Comment=Todos os teus jogos numa só biblioteca',
    `Exec=${quoteExec(appImage)}`,
    // sem o ficheiro, o atalho deixa de aparecer
    `TryExec=${appImage.replace(/\\/g, '\\\\')}`,
    `Icon=${icon.replace(/\\/g, '\\\\')}`,
    'Categories=Game;',
    'Terminal=false',
    ''
  ].join('\n')
}

/**
 * Um AppImage solto não aparece na lista "Adicionar um jogo não Steam" nem no menu do ambiente de trabalho.
 * Ao abrir, a app deixa lá o seu atalho e acerta-o se o ficheiro mudar de sítio.
 */
export async function ensureShortcut(o: { appImage: string | undefined; home: string; icon: string }): Promise<boolean> {
  if (!o.appImage || !posix.isAbsolute(o.appImage) || /[\r\n]/.test(o.appImage)) return false
  const icon = posix.join(o.home, '.local', 'share', 'icons', 'ourox.png')
  const file = posix.join(o.home, '.local', 'share', 'applications', 'ourox.desktop')
  const text = desktopEntry(o.appImage, icon)
  if ((await readFile(file, 'utf8').catch(() => null)) === text) return false
  await mkdir(posix.dirname(icon), { recursive: true })
  await copyFile(o.icon, icon)
  await mkdir(posix.dirname(file), { recursive: true })
  await writeFile(file, text)
  await chmod(file, 0o755)
  return true
}
