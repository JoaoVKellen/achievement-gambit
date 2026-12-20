import { access, readdir, readFile } from 'node:fs/promises'
import type { FileSystem } from './types'

export const nodeFileSystem: FileSystem = {
  async exists(p) {
    try {
      await access(p)
      return true
    } catch {
      return false
    }
  },
  async readText(p) {
    const text = await readFile(p, 'utf8')
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  },
  async readBinary(p) {
    return readFile(p, 'latin1')
  },
  async list(dir) {
    return readdir(dir)
  },
  async listEntries(dir) {
    return (await readdir(dir, { withFileTypes: true })).map((e) => ({ name: e.name, dir: e.isDirectory() }))
  }
}
