import { dropNativeInsideStores } from '../platform/native'
import type { Db } from '../db/database'
import * as repo from '../db/repo'
import type { Detector, DetectedGame, FileSystem, RegistryReader } from '../platform/types'
import { mergeDetected, PLATFORM_ORDER } from './merge'

export interface RefreshDeps {
  fs: FileSystem
  reg: RegistryReader
  log: (msg: string) => void
}

export async function refreshLibrary(
  db: Db,
  detectors: Detector[],
  deps: RefreshDeps
): Promise<{ added: number; total: number }> {
  const detected: DetectedGame[] = []
  for (const detect of detectors) {
    try {
      detected.push(...(await detect(deps)))
    } catch (e) {
      deps.log(`Detetor falhou: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  const merged = mergeDetected(dropNativeInsideStores(detected))
  // executáveis escolhidos à mão: a deteção não os troca, e o jogo está instalado enquanto o ficheiro existir
  const manual = repo.manualExeGames(db)
  const manualIds = new Set(manual.map((m) => m.id))
  const present = new Map<number, boolean>()
  for (const m of manual) present.set(m.id, await deps.fs.exists(m.exePath).catch(() => false))

  let added = 0
  const run = db.transaction(() => {
    const touched = new Set<number>()
    for (const m of merged) {
      let id: number | null = null
      for (const l of m.links) {
        id = repo.findGameIdByLink(db, l.platform, l.platformGameId)
        if (id !== null) break
      }
      if (id === null) id = repo.findGameIdByName(db, m.name)
      if (id === null) {
        const preferred =
          PLATFORM_ORDER.find((p) => m.links.some((l) => l.platform === p && l.installed)) ??
          m.links[0].platform
        id = repo.upsertGame(db, {
          name: m.name,
          coverUrl: null,
          preferredPlatform: preferred,
          exePath: null,
          installed: false
        })
        added++
      }
      for (const l of m.links) {
        repo.addPlatformLink(db, id, {
          platform: l.platform,
          platformGameId: l.platformGameId,
          installDir: l.installDir
        })
      }
      repo.setInstalled(db, id, m.links.some((l) => l.installed) || present.get(id) === true)
      const exe = m.links.find((l) => l.exePath)?.exePath ?? null
      if (exe && !manualIds.has(id)) repo.setExePath(db, id, exe)
      touched.add(id)
    }
    for (const g of repo.listGames(db)) {
      if (touched.has(g.id)) continue
      if (manualIds.has(g.id)) repo.setInstalled(db, g.id, present.get(g.id) === true)
      else if (g.installed) repo.setInstalled(db, g.id, false)
    }
  })
  run()
  return { added, total: repo.listGames(db).length }
}
