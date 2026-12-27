import { describe, expect, it } from 'vitest'
import { listLinuxProcesses, protonExePath, type ProcFs } from '../../src/main/deck/processes'
import { processOwner, usableDirs } from '../../src/main/launch/sessions'

const COMMON = '/home/deck/.local/share/Steam/steamapps/common'
const HADES = `${COMMON}/Hades`
const env = `HOME=/home/deck\0STEAM_COMPAT_INSTALL_PATH=${HADES}\0`
const WINE = `${COMMON}/Proton 9.0/files/bin/wine64-preloader`

describe('jogos abertos em Linux', () => {
  it('o caminho do .exe do Proton: Z: é a raiz, outra letra vale a pasta do jogo', () => {
    expect(protonExePath('Z:\\home\\deck\\.local\\share\\Steam\\steamapps\\common\\Hades\\x64\\Hades.exe', '')).toBe(`${HADES}/x64/Hades.exe`)
    expect(protonExePath('S:\\common\\Hades\\x64\\Hades.exe', env)).toBe(`${HADES}/Hades.exe`)
    expect(protonExePath('S:\\common\\Hades\\x64\\Hades.exe', '')).toBeNull()
  })
  it('os serviços do Windows simulado não são o jogo', () => {
    expect(protonExePath('C:\\windows\\system32\\services.exe', env)).toBeNull()
    expect(protonExePath('/usr/bin/bash', env)).toBeNull()
  })
  it('reconhece jogos do Proton e nativos, e ignora o resto', async () => {
    const procs: Record<number, [string | null, string]> = {
      1: [null, ''],
      2: ['/usr/bin/bash', 'bash\0'],
      3: [WINE, 'C:\\windows\\system32\\explorer.exe\0'],
      4: [WINE, 'Z:\\home\\deck\\.local\\share\\Steam\\steamapps\\common\\Hades\\Hades.exe\0-x\0'],
      5: [`${COMMON}/Portal 2/portal2_linux`, './portal2_linux\0']
    }
    const fs: ProcFs = { pids: async () => Object.keys(procs).map(Number), exe: async (p) => procs[p][0], cmdline: async (p) => procs[p][1], environ: async () => env }
    const owner = processOwner(usableDirs([{ gameId: 10, dir: HADES }, { gameId: 20, dir: `${COMMON}/Portal 2` }]))
    const list = await listLinuxProcesses(fs)
    expect(list.map((p) => [p.pid, owner(p)])).toEqual([[2, null], [4, 10], [5, 20]])
  })
})
