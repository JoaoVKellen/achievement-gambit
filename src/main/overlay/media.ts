import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process'
import type { MediaCommand, MediaState } from '../../shared/api'

/**
 * Música do Windows (sessão de multimédia, a mesma dos botões de volume do Windows): lê o que
 * está a tocar em qualquer app (Spotify, browser, etc.) e manda tocar/pausa/seguinte/anterior.
 * Um PowerShell fica aberto enquanto o overlay está à vista: escreve uma linha JSON por segundo
 * e lê comandos pela entrada. O volume é o da app que toca, no misturador do Windows (não o do PC).
 * Sem conta nem chave.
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
$volume = $false
$volumeSource = @'
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
namespace Gambit {
  [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator { }
  [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IDevices { void EnumAudioEndpoints(int flow, int mask, out IDeviceList list); }
  [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IDeviceList { void GetCount(out int n); void Item(int i, out IDevice d); }
  [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IDevice { void Activate(ref Guid iid, int ctx, IntPtr p, [MarshalAs(UnmanagedType.IUnknown)] out object o); }
  [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IManager { void a(); void b(); void GetSessionEnumerator(out ISessions s); }
  [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface ISessions { void GetCount(out int n); void GetSession(int i, [MarshalAs(UnmanagedType.IUnknown)] out object s); }
  [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface ISession { void a(); void b(); void c(); void d(); void e(); void f(); void g(); void h(); void i(); void j(); void k(); [PreserveSig] int GetProcessId(out uint pid); }
  [ComImport, Guid("87CE5498-68D6-44E5-9215-6DA47EF883D8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  interface IVolume { void SetMasterVolume(float v, ref Guid ctx); void GetMasterVolume(out float v); void SetMute(int m, ref Guid ctx); void GetMute(out int m); }
  public static class AppVolume {
    static List<IVolume> Find(string name) {
      var found = new List<IVolume>();
      IDeviceList devices; int n;
      ((IDevices)new Enumerator()).EnumAudioEndpoints(0, 1, out devices);
      devices.GetCount(out n);
      for (int i = 0; i < n; i++) {
        try {
          IDevice d; object o; ISessions list; int count;
          Guid iid = typeof(IManager).GUID;
          devices.Item(i, out d);
          d.Activate(ref iid, 23, IntPtr.Zero, out o);
          ((IManager)o).GetSessionEnumerator(out list);
          list.GetCount(out count);
          for (int j = 0; j < count; j++) {
            try {
              object s; uint pid;
              list.GetSession(j, out s);
              if (((ISession)s).GetProcessId(out pid) < 0 || pid == 0) continue;
              using (var p = Process.GetProcessById((int)pid))
                if (string.Equals(p.ProcessName, name, StringComparison.OrdinalIgnoreCase)) found.Add((IVolume)s);
            } catch { }
          }
        } catch { }
      }
      return found;
    }
    public static int Get(string name) {
      int best = -1;
      foreach (var v in Find(name)) {
        float level; int mute;
        v.GetMasterVolume(out level); v.GetMute(out mute);
        best = Math.Max(best, mute != 0 ? 0 : (int)Math.Round(level * 100));
      }
      return best;
    }
    public static int Set(string name, int percent) {
      Guid ctx = Guid.Empty; int n = 0;
      foreach (var v in Find(name)) {
        v.SetMasterVolume(percent / 100f, ref ctx);
        if (percent > 0) v.SetMute(0, ref ctx);
        n++;
      }
      return n;
    }
  }
}
'@
function ProcessOf([string]$id) {
  $s = $id.ToLowerInvariant()
  if ($s.Contains('spotify')) { return 'Spotify' }
  if ($s.Contains('chrome')) { return 'chrome' }
  if ($s.Contains('msedge') -or $s.Contains('microsoftedge')) { return 'msedge' }
  if ($s.Contains('firefox') -or $s.Contains('308046b0af4a39cb')) { return 'firefox' }
  if ($s.Contains('zunemusic')) { return 'Microsoft.Media.Player' }
  return (($id -split '[\\!]')[-1] -replace '\.exe$', '')
}
# [Console]::In não serve: no .NET Framework o ReadLineAsync dele fica à espera e prendia o ciclo até ao primeiro comando
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput())
$pending = $stdin.ReadLineAsync()
$lastKey = ''
$first = $true
:main while ($true) {
  try {
    while ($pending.IsCompleted) {
      $cmd = $pending.Result
      if ($cmd -eq $null -or $cmd -eq 'quit') { break main }
      $pending = $stdin.ReadLineAsync()
      $s = $mgr.GetCurrentSession()
      if ($s -ne $null) {
        if ($cmd -eq 'toggle') { [void](Await ($s.TryTogglePlayPauseAsync()) ([bool])) }
        elseif ($cmd -eq 'next') { [void](Await ($s.TrySkipNextAsync()) ([bool])) }
        elseif ($cmd -eq 'previous') { [void](Await ($s.TrySkipPreviousAsync()) ([bool])) }
        elseif ($volume -and $cmd -match '^volume (\d{1,3})$') { [void][Gambit.AppVolume]::Set((ProcessOf $s.SourceAppUserModelId), [int]$Matches[1]) }
      }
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
      if ($volume) {
        try { $v = [Gambit.AppVolume]::Get((ProcessOf $s.SourceAppUserModelId)); if ($v -ge 0) { $o.volume = $v } } catch { }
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
  if ($first) {
    # compilar demora um pouco: a música aparece primeiro e o volume junta-se na linha seguinte
    $first = $false
    try { Add-Type -TypeDefinition $volumeSource; $volume = $true } catch { }
  } else {
    # espera 900 ms, ou menos se chegar um comando
    try { [void]$pending.Wait(900) } catch { Start-Sleep -Milliseconds 900 }
  }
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
    ...(typeof o.volume === 'number' && o.volume >= 0 && o.volume <= 100 ? { volume: Math.round(o.volume) } : {}),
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
/** linhas escritas antes de o PowerShell aplicar o volume ainda trazem o antigo */
const VOLUME_HOLD_MS = 1500

export function createMediaBridge(opts: { spawn?: Spawn; now?: () => number; platform?: string } = {}): MediaBridge {
  const now = opts.now ?? Date.now
  const isWin = (opts.platform ?? process.platform) === 'win32'
  const doSpawn: Spawn = opts.spawn ?? ((cmd, args) => spawn(cmd, args, { windowsHide: true }))
  let child: ChildProcessWithoutNullStreams | null = null
  let current: MediaState | null = null
  let lastAsk = 0
  let idle: ReturnType<typeof setInterval> | null = null
  let failures = 0
  let volumeSet: { value: number; until: number } | null = null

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
          if (line) {
            current = parseMediaLine(line, current)
            if (current?.volume !== undefined && volumeSet && now() < volumeSet.until) current = { ...current, volume: volumeSet.value }
            failures = 0
          }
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
      if (typeof cmd === 'object') {
        if (!child || current?.volume === undefined) return
        try { child.stdin.write(`volume ${cmd.volume}\n`) } catch { return /* o leitor fechou */ }
        volumeSet = { value: cmd.volume, until: now() + VOLUME_HOLD_MS }
        current = { ...current, volume: cmd.volume }
        return
      }
      if (child && (cmd === 'toggle' || cmd === 'next' || cmd === 'previous')) {
        try { child.stdin.write(cmd + '\n') } catch { /* o leitor fechou */ }
        if (cmd === 'toggle' && current) current = { ...current, playing: !current.playing }
      }
    },
    stop
  }
}
