import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { chmodSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const pack = createRequire(import.meta.url)('../../scripts/linux-x11.cjs').default as (c: unknown) => Promise<void>

describe.skipIf(process.platform !== 'linux')('arranque em Linux', () => {
  it('corre o programa sempre em X11, com os argumentos inteiros, também através de um atalho', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ourox com espaço '))
    const exe = join(dir, 'ourox')
    writeFileSync(exe, '#!/bin/sh\nprintf "%s\\n" "$@"\n')
    chmodSync(exe, 0o755)
    await pack({ electronPlatformName: 'linux', appOutDir: dir, packager: { executableName: 'ourox' } })
    const link = join(dir, 'atalho')
    symlinkSync(exe, link)
    for (const path of [exe, link]) {
      expect(execFileSync(path, ['um dois', '--tres'], { encoding: 'utf8' })).toBe('--ozone-platform=x11\num dois\n--tres\n')
    }
  })
})
