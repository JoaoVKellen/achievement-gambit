import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { nodeFileSystem } from '../../src/main/platform/nodeFileSystem'

it('exists, list e readText (remove BOM)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ag-'))
  writeFileSync(join(dir, 'a.txt'), '\ufeffolá')
  expect(await nodeFileSystem.exists(join(dir, 'a.txt'))).toBe(true)
  expect(await nodeFileSystem.exists(join(dir, 'x'))).toBe(false)
  expect(await nodeFileSystem.list(dir)).toEqual(['a.txt'])
  expect(await nodeFileSystem.readText(join(dir, 'a.txt'))).toBe('olá')
})
