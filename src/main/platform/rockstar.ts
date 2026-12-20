import { win32 } from 'node:path'
import type { DetectedGame, Detector } from './types'

const ROCKSTAR = 'HKLM\\SOFTWARE\\WOW6432Node\\Rockstar Games'

/** Jogos do Rockstar Games Launcher: pasta no registo e executável que arranca o jogo pelo launcher. */
export const ROCKSTAR_GAMES: { key: string; name: string; exe: string }[] = [
  { key: 'Grand Theft Auto V', name: 'Grand Theft Auto V', exe: 'PlayGTAV.exe' },
  { key: 'GTAV Enhanced', name: 'Grand Theft Auto V Enhanced', exe: 'PlayGTAV.exe' },
  { key: 'Red Dead Redemption 2', name: 'Red Dead Redemption 2', exe: 'RDR2.exe' },
  { key: 'Red Dead Redemption', name: 'Red Dead Redemption', exe: 'RDR.exe' },
  { key: 'L.A. Noire', name: 'L.A. Noire', exe: 'LANoire.exe' },
  { key: 'Max Payne 3', name: 'Max Payne 3', exe: 'MaxPayne3.exe' },
  { key: 'Bully Scholarship Edition', name: 'Bully: Scholarship Edition', exe: 'Bully.exe' },
  { key: 'Grand Theft Auto IV', name: 'Grand Theft Auto IV', exe: 'GTAIV.exe' },
  { key: 'Grand Theft Auto: San Andreas - Definitive Edition', name: 'Grand Theft Auto: San Andreas – The Definitive Edition', exe: 'Gameface\\Binaries\\Win64\\SanAndreas.exe' },
  { key: 'Grand Theft Auto: Vice City - Definitive Edition', name: 'Grand Theft Auto: Vice City – The Definitive Edition', exe: 'Gameface\\Binaries\\Win64\\ViceCity.exe' },
  { key: 'Grand Theft Auto III - Definitive Edition', name: 'Grand Theft Auto III – The Definitive Edition', exe: 'Gameface\\Binaries\\Win64\\LibertyCity.exe' }
]

export const detectRockstar: Detector = async ({ fs, reg, log }) => {
  const games: DetectedGame[] = []
  const keys = new Set((await reg.subkeys(ROCKSTAR)).map((k) => k.toLowerCase()))
  for (const g of ROCKSTAR_GAMES) {
    if (!keys.has(g.key.toLowerCase())) continue
    try {
      const v = await reg.values(`${ROCKSTAR}\\${g.key}`)
      const dir = (v.InstallFolder ?? v.InstallLocation ?? '').trim().replace(/^"+|"+$/g, '').replace(/[\\/]+$/, '')
      if (!dir) continue
      const exe = win32.join(dir, g.exe)
      if (!(await fs.exists(exe))) continue
      games.push({ platform: 'rockstar', platformGameId: g.key, name: g.name, installDir: dir, exePath: exe, installed: true })
    } catch (e) {
      log(`Rockstar: entrada ignorada (${g.key}): ${String(e)}`)
    }
  }
  return games
}
