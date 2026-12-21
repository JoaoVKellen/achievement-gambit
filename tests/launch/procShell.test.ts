import { describe, it, expect } from 'vitest'
import { PersistentShell, type ShellChild } from '../../src/main/launch/procShell'
import { psListProcesses } from '../../src/main/launch/sessions'

/** Imitação de uma PowerShell: responde a cada linha com o que `answer` devolver e a marca do fim. */
function fakeShell(answer: (cmd: string) => string | null): { start: () => ShellChild; started: number; lines: string[]; kill(): void } {
  const st = { started: 0, lines: [] as string[], kill: () => undefined as void, start: (): ShellChild => { throw new Error() } }
  st.start = () => {
    st.started++
    let onData: (d: string) => void = () => undefined
    let onExit: () => void = () => undefined
    st.kill = () => onExit()
    return {
      stdin: {
        write(s: string) {
          st.lines.push(s)
          const m = /^(.*); Write-Output '(<<FIM-GAMBIT>>)'\n$/.exec(s)
          if (!m) return
          const out = answer(m[1])
          if (out === null) return
          // às vezes a resposta chega aos bocados
          setTimeout(() => onData(out.slice(0, 3)), 0)
          setTimeout(() => onData(out.slice(3) + '\r\n' + m[2] + '\r\n'), 1)
        }
      },
      stdout: { on: (_e: 'data', cb: (b: Buffer | string) => void) => void (onData = (d) => cb(d)) },
      on: (ev: 'exit' | 'error', cb: () => void) => void (ev === 'exit' && (onExit = cb)),
      kill: () => onExit()
    }
  }
  return st
}

describe('PowerShell aberta', () => {
  it('arranca uma vez e responde a vários pedidos, um de cada vez', async () => {
    let n = 0
    const f = fakeShell(() => `resposta ${++n}`)
    const sh = new PersistentShell(f.start)
    const [a, b] = await Promise.all([sh.run('Get-A'), sh.run('Get-B')])
    expect([a.trim(), b.trim()]).toEqual(['resposta 1', 'resposta 2'])
    expect(f.started).toBe(1)
    expect(f.lines[0]).toContain('OutputEncoding')
  })

  it('se não responde, fecha e arranca outra; à terceira falha desiste', async () => {
    let silent = true
    const f = fakeShell(() => (silent ? null : 'ok'))
    const sh = new PersistentShell(f.start, 20)
    await expect(sh.run('X')).rejects.toThrow('não respondeu')
    silent = false
    expect((await sh.run('X')).trim()).toBe('ok')
    expect(f.started).toBe(2)
    expect(sh.broken).toBe(false)
    silent = true
    for (let i = 0; i < 3; i++) await expect(sh.run('X')).rejects.toThrow()
    expect(sh.broken).toBe(true)
  })

  it('a concha antiga a fechar depois não estraga o pedido da concha nova', async () => {
    let started = 0
    const start = (): ShellChild => {
      const me = ++started
      let onData: (d: string) => void = () => undefined
      let onExit: () => void = () => undefined
      return {
        stdin: {
          write(s: string) {
            const m = /^(.*); Write-Output '(<<FIM-GAMBIT>>)'\n$/.exec(s)
            // a primeira concha nunca responde; a segunda responde devagar (depois de a primeira fechar)
            if (!m || me === 1) return
            setTimeout(() => onData(`ok\r\n${m[2]}\r\n`), 12)
          }
        },
        stdout: { on: (_e: 'data', cb: (b: Buffer | string) => void) => void (onData = (d) => cb(d)) },
        on: (ev: 'exit' | 'error', cb: () => void) => void (ev === 'exit' && (onExit = cb)),
        // como na vida real, o "exit" chega um pouco depois de matar o processo
        kill: () => void setTimeout(() => onExit(), 5)
      }
    }
    const sh = new PersistentShell(start, 20)
    await expect(sh.run('X')).rejects.toThrow('não respondeu')
    expect((await sh.run('Y')).trim()).toBe('ok')
    expect(started).toBe(2)
  })

  it('recusa pedidos com mudanças de linha', async () => {
    const sh = new PersistentShell(fakeShell(() => 'x').start)
    await expect(sh.run('a\nb')).rejects.toThrow()
  })

  it('a lista de processos usa a PowerShell aberta e volta ao método antigo se ela estiver estragada', async () => {
    const json = JSON.stringify([{ ProcessId: 4, Name: 'jogo.exe', ExecutablePath: 'D:\\J\\jogo.exe' }])
    let execs = 0
    const exec = async (): Promise<string> => {
      execs++
      return json
    }
    const ok = await psListProcesses(exec, { run: async () => json, broken: false })
    expect(ok.map((p) => p.name)).toEqual(['jogo.exe'])
    expect(execs).toBe(0)
    await psListProcesses(exec, { run: async () => { throw new Error('x') }, broken: false })
    await psListProcesses(exec, { run: async () => json, broken: true })
    expect(execs).toBe(2)
  })
})
