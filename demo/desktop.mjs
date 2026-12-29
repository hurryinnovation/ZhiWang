import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

// Compile once per short-lived helper. Input is data, never PowerShell
// source. Each invocation resolves the current Orca window and controls anew.
const script = `
  $ErrorActionPreference = 'Stop'
  [Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
  Add-Type -TypeDefinition ([IO.File]::ReadAllText($env:ZHIWANG_HELPER)) -ReferencedAssemblies Accessibility,System,System.Core,UIAutomationClient,UIAutomationTypes,WindowsBase
  while ($null -ne ($line = [Console]::ReadLine())) {
    try {
      $target = ConvertFrom-Json -InputObject $line
      $status = [ZhiwangChat]::Navigate($target.pid, $target.workspace, $target.title, $target.index, $target.total, $target.text, $target.preview, $target.open, [string[]]$target.historyIds)
    } catch {
      $status = 'unavailable'
      $Error.Clear()
    } finally {
      $target = $null
      $line = $null
    }
    [Console]::WriteLine($status)
  }
`

function launch() {
  if (process.platform !== 'win32' || !process.env.SystemRoot) return null
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return spawn(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
    env: { ...process.env, ZHIWANG_HELPER: fileURLToPath(new URL('./OrcaChat.cs', import.meta.url)) }
  })
}

export function createDesktop({ start = launch, idleMs = 60000, timeoutMs = 19000 } = {}) {
  let child, timer, pending
  function stop() {
    clearTimeout(timer)
    const old = child
    child = null
    old?.kill()
    pending?.('unavailable')
    pending = null
  }
  function expire(ms) {
    clearTimeout(timer)
    timer = setTimeout(stop, ms)
    timer.unref()
  }
  function warm() {
    if (pending) return
    if (!child) {
      let proc
      try {
        proc = start()
      } catch {
        return
      }
      if (!proc) return
      child = proc
      const failed = () => {
        if (child === proc) stop()
      }
      proc.once('error', failed)
      proc.once('close', failed)
      proc.stdin.on('error', failed)
      proc.stdout.on('error', failed)
      const lines = createInterface({ input: proc.stdout })
      lines.on('error', failed)
      lines.on('line', (line) => {
        if (child !== proc) return
        if (!pending || !/^[a-z]+$/.test(line)) return stop()
        pending(line)
        pending = null
        expire(idleMs)
      })
    }
    expire(idleMs)
  }
  function navigate(target) {
    // The server serializes activations. Never replay an ambiguous restore.
    if (pending) return 'unavailable'
    warm()
    if (!child) return 'unavailable'
    const line = JSON.stringify(target) + '\n'
    return new Promise((resolve) => {
      pending = resolve
      expire(timeoutMs)
      try {
        child.stdin.write(line)
      } catch {
        stop()
      }
    })
  }
  return { warm, navigate, stop }
}
