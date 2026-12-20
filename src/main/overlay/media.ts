import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { MediaCommand, MediaState } from '../../shared/api'

/**
 * Música do Windows (sessão de multimédia, a mesma dos botões de volume do Windows): lê o que
 * está a tocar em qualquer app (Spotify, browser, etc.) e manda tocar/pausa/seguinte/anterior.
 * Um PowerShell fica aberto enquanto o overlay está à vista: escreve uma linha JSON por segundo
 * e lê comandos pela entrada. Sem conta nem chave.
 */
export const MEDIA_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`' + String.raw`1' })[0]
function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); [void]$task.Wait(5000); $task.Result }
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$mgr = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$stdin = [Console]::In
$pending = $stdin.ReadLineAsync()
$lastKey = ''
while ($true) {
  try {
    if ($pending.IsCompleted) {
      $cmd = $pending.Result
      if ($cmd -eq $null -or $cmd -eq 'quit') { break }
      $s = $mgr.GetCurrentSession()
      if ($s -ne $null) {
        if ($cmd -eq 'toggle') { [void](Await ($s.TryTogglePlayPauseAsync()) ([bool])) }
        elseif ($cmd -eq 'next') { [void](Await ($s.TrySkipNextAsync()) ([bool])) }
        elseif ($cmd -eq 'previous') { [void](Await ($s.TrySkipPreviousAsync()) ([bool])) }
      }
      $pending = $stdin.ReadLineAsync()
    }
    $s = $mgr.GetCurrentSession()
    if ($s -eq $null) {
      [Console]::Out.WriteLine('{"none":true}')
    } else {
      $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $info = $s.GetPlaybackInfo()
      $tl = $s.GetTimelineProperties()
      $o = [ordered]@{
        app = $s.SourceAppUserModelId
        title = $p.Title
        artist = $p.Artist
        album = $p.AlbumTitle
        playing = ($info.PlaybackStatus -eq 'Playing')
        position = [int]$tl.Position.TotalSeconds
        duration = [int]$tl.EndTime.TotalSeconds
        updatedAt = [long]$tl.LastUpdatedTime.ToUnixTimeMilliseconds()
      }
      $key = "$($p.Title)|$($p.Artist)"
      if ($key -ne $lastKey -and $p.Thumbnail -ne $null) {
        try {
          $rs = Await ($p.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
          $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($rs)
          $ms = New-Object System.IO.MemoryStream
          $net.CopyTo($ms)
          if ($ms.Length -le 400000) { $o.cover = 'data:' + $rs.ContentType + ';base64,' + [Convert]::ToBase64String($ms.ToArray()) }
        } catch { }
        $lastKey = $key
      }
      [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress))
    }
    [Console]::Out.Flush()
  } catch {
    [Console]::Out.WriteLine('{"error":true}')
  }
  Start-Sleep -Milliseconds 900
}
`

/** Uma linha do PowerShell → estado da música (null quando nada toca ou a linha é estranha). */
export function parseMediaLine(line: string, prev: MediaState | null): MediaState | null {
  let o: Record<string, unknown>
  try {
    o = JSON.parse(line.replace(/^\uFEFF/, '')) as Record<string, unknown>
  } catch {
    return prev
  }
  if (!o || typeof o !== 'object' || o.none || o.error) return o?.error ? prev : null
  const str = (v: unknown): string => (typeof v === 'string' ? v : '')
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  const title = str(o.title)
  if (!title) return null
  const sameTrack = prev && prev.title === title && prev.artist === str(o.artist)
  const cover = typeof o.cover === 'string' && /^data:image\/(png|jpeg|jpg|webp|bmp);base64,/i.test(o.cover) ? o.cover : sameTrack ? prev.cover : null
  return {
    source: 'windows',
    app: appName(str(o.app)),
    title,
    artist: str(o.artist),
    album: str(o.album),
    playing: o.playing === true,
    position: num(o.position),
    duration: num(o.duration),
    updatedAt: num(o.updatedAt),
    cover
  }
}

/** "Spotify.exe", "SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify", "chrome" → nome legível */
export function appName(id: string): string {
  const s = id.toLowerCase()
  if (s.includes('spotify')) return 'Spotify'
  if (s.includes('chrome')) return 'Chrome'
  if (s.includes('msedge') || s.includes('edge')) return 'Edge'
  if (s.includes('firefox')) return 'Firefox'
  if (s.includes('zunemusic') || s.includes('media')) return 'Leitor Multimédia'
  if (s.includes('vlc')) return 'VLC'
  if (s.includes('music')) return 'Música'
  const base = id.split(/[\\!]/).pop() ?? ''
  return base.replace(/\.exe$/i, '') || 'Windows'
}

export interface MediaBridge {
  /** liga o leitor (se ainda não estiver ligado); desliga sozinho 15 s depois do último pedido */
  state(): MediaState | null
  control(cmd: MediaCommand): void
  stop(): void
}

type Spawn = (cmd: string, args: string[]) => ChildProcessWithoutNullStreams

const IDLE_MS = 15_000

export function createMediaBridge(opts: { spawn?: Spawn; now?: () => number; platform?: string } = {}): MediaBridge {
  const now = opts.now ?? Date.now
  const isWin = (opts.platform ?? process.platform) === 'win32'
  const doSpawn: Spawn = opts.spawn ?? ((cmd, args) => spawn(cmd, args, { windowsHide: true }))
  let child: ChildProcessWithoutNullStreams | null = null
  let current: MediaState | null = null
  let lastAsk = 0
  let idle: ReturnType<typeof setInterval> | null = null
  let failures = 0

  function start(): void {
    if (child || !isWin || failures >= 3) return
    try {
      const encoded = Buffer.from(MEDIA_SCRIPT, 'utf16le').toString('base64')
      const c = doSpawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded])
      child = c
      let buf = ''
      c.stdout.setEncoding('utf8')
      c.stdout.on('data', (chunk: string) => {
        buf += chunk
        let i: number
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim()
          buf = buf.slice(i + 1)
          if (line) { current = parseMediaLine(line, current); failures = 0 }
        }
        if (buf.length > 2_000_000) buf = ''
      })
      c.on('exit', (code) => {
        if (child === c) child = null
        if (code !== 0 && code !== null) failures++
      })
      c.on('error', () => { if (child === c) child = null; failures++ })
      idle ??= setInterval(() => { if (child && now() - lastAsk > IDLE_MS) stop() }, 5_000)
    } catch {
      child = null
      failures++
    }
  }

  function stop(): void {
    const c = child
    child = null
    current = null
    if (idle) { clearInterval(idle); idle = null }
    if (c) {
      try { c.stdin.write('quit\n') } catch { /* já fechou */ }
      setTimeout(() => { try { c.kill() } catch { /* já fechou */ } }, 1500)
    }
  }

  return {
    state() {
      lastAsk = now()
      start()
      return current
    },
    control(cmd) {
      lastAsk = now()
      start()
      if (child && (cmd === 'toggle' || cmd === 'next' || cmd === 'previous')) {
        try { child.stdin.write(cmd + '\n') } catch { /* o leitor fechou */ }
        if (cmd === 'toggle' && current) current = { ...current, playing: !current.playing }
      }
    },
    stop
  }
}
