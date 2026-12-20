import type { Platform } from '../db/repo'

export type { Platform }

export interface DetectedGame {
  platform: Platform
  platformGameId: string
  name: string
  installDir: string | null
  exePath: string | null
  installed: boolean
  steamAppId?: number
}

export interface FileSystem {
  exists(p: string): Promise<boolean>
  readText(p: string): Promise<string>
  /** ficheiro binário lido byte a byte (latin1), para as regras de save */
  readBinary?(p: string): Promise<string>
  list(dir: string): Promise<string[]>
  /** conteúdo de uma pasta a dizer o que é pasta (procura de jogos sem loja) */
  listEntries?(dir: string): Promise<{ name: string; dir: boolean }[]>
}

export interface RegistryReader {
  subkeys(path: string): Promise<string[]>
  values(path: string): Promise<Record<string, string>>
}

export type Detector = (deps: {
  fs: FileSystem
  reg: RegistryReader
  log: (msg: string) => void
}) => Promise<DetectedGame[]>
