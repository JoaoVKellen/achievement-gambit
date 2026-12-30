import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createSceneFiles } from '../src/main/sceneFiles'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'ourox-cenas-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('guarda e volta a ler um ficheiro de uma cena', () => {
  const files = createSceneFiles(join(dir, 'cenas'))
  expect(files.read('x-video')).toBeNull()
  files.write('x-video', new Uint8Array([1, 2, 3]))
  expect(files.read('x-video')).toEqual(new Uint8Array([1, 2, 3]))
})

it('um ficheiro vazio (escrita a meio) não conta, e uma pasta que não se pode criar não falha', () => {
  writeFileSync(join(dir, 'y-video'), '')
  expect(createSceneFiles(dir).read('y-video')).toBeNull()
  writeFileSync(join(dir, 'ocupado'), 'x')
  expect(() => createSceneFiles(join(dir, 'ocupado')).write('z-video', new Uint8Array([1]))).not.toThrow()
})
