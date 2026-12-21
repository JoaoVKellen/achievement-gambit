import { spawn } from 'node:child_process'

/** O pedaço de um processo filho que a concha usa (nos testes entra uma imitação). */
export interface ShellChild {
  stdin: { write(s: string): unknown } | null
  stdout: { on(ev: 'data', cb: (b: Buffer | string) => void): unknown; setEncoding?(e: 'utf8'): unknown } | null
  on(ev: 'exit' | 'error', cb: (...a: unknown[]) => void): unknown
  kill(): unknown
}

const MARK = '<<FIM-GAMBIT>>'

/**
 * Uma PowerShell que fica aberta e recebe os pedidos pelo stdin. Abrir uma PowerShell nova a cada
 * 30 s (lista de processos) custava ~0,5 s de CPU de cada vez; assim só se paga o arranque uma vez.
 * Um pedido de cada vez; se a concha morre ou não responde, é fechada e a seguinte arranca de novo.
 */
export class PersistentShell {
  private child: ShellChild | null = null
  private buf = ''
  private waiting: { resolve(s: string): void; reject(e: Error): void; timer: ReturnType<typeof setTimeout> } | null = null
  private queue: Promise<unknown> = Promise.resolve()
  /** falhas seguidas; à terceira a concha desiste e quem a usa volta ao método antigo */
  failures = 0

  constructor(
    private start: () => ShellChild = spawnPowerShell,
    private timeoutMs = 15_000
  ) {}

  get broken(): boolean {
    return this.failures >= 3
  }

  run(command: string): Promise<string> {
    const next = this.queue.then(() => this.runNow(command))
    this.queue = next.catch(() => undefined)
    return next
  }

  private ensure(): ShellChild {
    if (this.child) return this.child
    const c = this.start()
    this.buf = ''
    c.stdout?.setEncoding?.('utf8')
    // uma concha antiga (fechada por não responder) já não mexe no pedido da concha nova
    c.stdout?.on('data', (d) => {
      if (this.child === c) this.onData(typeof d === 'string' ? d : d.toString('utf8'))
    })
    const dead = (): void => {
      if (this.child !== c) return
      this.child = null
      this.fail(new Error('A PowerShell fechou'))
    }
    c.on('exit', dead)
    c.on('error', dead)
    c.stdin?.write('[Console]::OutputEncoding=[Text.Encoding]::UTF8\n')
    this.child = c
    return c
  }

  private onData(text: string): void {
    this.buf += text
    const i = this.buf.indexOf(MARK)
    if (i < 0 || !this.waiting) return
    const out = this.buf.slice(0, i)
    this.buf = this.buf.slice(i + MARK.length).replace(/^\r?\n/, '')
    const w = this.waiting
    this.waiting = null
    clearTimeout(w.timer)
    this.failures = 0
    w.resolve(out)
  }

  private fail(e: Error): void {
    const w = this.waiting
    if (!w) return
    this.waiting = null
    clearTimeout(w.timer)
    this.failures++
    w.reject(e)
  }

  private runNow(command: string): Promise<string> {
    if (/[\r\n]/.test(command)) return Promise.reject(new Error('Um pedido por linha'))
    return new Promise<string>((resolve, reject) => {
      let c: ShellChild
      try {
        c = this.ensure()
      } catch (e) {
        this.failures++
        reject(e instanceof Error ? e : new Error(String(e)))
        return
      }
      const timer = setTimeout(() => {
        this.fail(new Error('A PowerShell não respondeu'))
        this.close()
      }, this.timeoutMs)
      this.waiting = { resolve, reject, timer }
      this.buf = ''
      c.stdin?.write(`${command}; Write-Output '${MARK}'\n`)
    })
  }

  close(): void {
    const c = this.child
    this.child = null
    try {
      c?.kill()
    } catch {
      // já fechou
    }
  }
}

function spawnPowerShell(): ShellChild {
  return spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-NoLogo', '-Command', '-'], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
}
