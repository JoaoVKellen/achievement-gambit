/**
 * Em Linux o Electron escolhe entre X11 e Wayland antes de correr o nosso código, por isso a escolha tem de vir
 * na linha de comandos. O programa passa a ser um pequeno script que chama o verdadeiro sempre em X11.
 */
const { chmodSync, renameSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')

exports.default = async function (context) {
  if (context.electronPlatformName !== 'linux') return
  const name = context.packager.executableName
  const exe = join(context.appOutDir, name)
  renameSync(exe, `${exe}-app`)
  writeFileSync(exe, `#!/bin/sh\nexec "$(dirname "$(readlink -f "$0")")/${name}-app" --ozone-platform=x11 "$@"\n`)
  chmodSync(exe, 0o755)
}
