import type { RegistryReader } from './platform/types'

const RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run'
const APPROVED = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run'
const OLD_EXE = /\\achievement gambit\.exe"?(\s|$)/i
/** nome que o Electron dava à entrada quando a app tinha o nome antigo */
const OLD_ENTRY = 'electron.app.achievement-gambit'

interface LoginItems {
  /** tira uma entrada do arranque do Windows */
  remove(entry: string): void
  /** põe a app atual a abrir com o Windows */
  enable(): void
}

/**
 * "Iniciar com o Windows" de quem vem da versão com o nome antigo: a entrada apontava para um .exe que já
 * não existe. Troca-a pela nova; se estava desligada no Gestor de Tarefas, só a tira.
 */
export async function moveLoginItem(reg: RegistryReader, exe: string, flag: string, items: LoginItems): Promise<boolean> {
  let on = false
  const approved = await reg.values(APPROVED)
  for (const [entry, command] of Object.entries(await reg.values(RUN))) {
    if (!command.includes(flag)) continue
    // a versão portátil guarda o caminho do ficheiro que a pessoa abriu, que não mudou de sítio
    const same = entry === OLD_ENTRY && command.toLowerCase().includes(exe.toLowerCase())
    if (!OLD_EXE.test(command) && !same) continue
    items.remove(entry)
    // o primeiro byte é ímpar quando foi desligada no Gestor de Tarefas
    const state = parseInt((approved[entry] ?? '02').slice(0, 2), 16)
    if (state % 2 === 0) on = true
  }
  if (on) items.enable()
  return on
}
