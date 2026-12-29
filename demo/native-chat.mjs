// Keep native ids and accessibility details on the loopback service. Nothing in
// the request chooses a program, a window, a UI element or a native session.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { key, promptFrom, providerName, sessionKey, workspaceKey } from '../src/journal.mjs'

// The native "Your messages" rail omits notices and messages from other agents.
// Keep the plugin's stable keys but count only messages the rail can navigate to.
const messages = `
  SELECT s.session_id AS sid, s.epoch, i.item_id AS mid,
    json_extract(r.record_json, '$.conversationName') AS title,
    json_extract(r.record_json, '$.provider') AS provider,
    json_extract(r.record_json, '$.providerHandleChain') AS handles,
    json_extract(i.outline_source_json, '$.preview.text') AS preview,
    json_extract(i.payload_json, '$.body.blocks') AS blocks
  FROM journal_chat_state s
    JOIN agent_session_records r ON r.session_id=s.session_id
    JOIN journal_items i ON i.session_id=s.session_id AND i.epoch=s.epoch
  WHERE s.workspace_id=?
    AND json_extract(r.record_json, '$.location.workspaceId')=s.workspace_id
    AND json_extract(r.record_json, '$.location.executionHostId')='local'
    AND i.kind='message' AND i.message_role='user' AND i.root=1 AND i.hidden=0 AND i.subagent_row=0
    AND json_type(i.payload_json, '$.body.from') IS NULL
    AND json_type(i.outline_source_json, '$.message.from') IS NULL
    AND json_type(i.outline_source_json, '$.message.orcaNotice') IS NULL
    AND json_type(i.outline_source_json, '$.message.automationRun') IS NULL
    AND coalesce(json_extract(i.outline_source_json, '$.message.stoppedBeforeStart'),0)=0
  ORDER BY s.last_activity_at DESC, s.session_id, i.ordinal`

function asArray(json) {
  try {
    const data = JSON.parse(json)
    if (Array.isArray(data)) return data
  } catch {
    // Older records may not contain a structured provider handle or body.
  }
  return []
}

function historyIds(row) {
  const ids = new Set([row.sid])
  for (const entry of asArray(row.handles)) {
    const h = entry?.handle
    ids.add(h?.threadId || h?.sessionId || h?.nativeId)
  }
  return [...ids].filter((v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{12,128}$/.test(v))
}

export function readChats(db, ws) {
  const wid = workspaceKey(ws)
  const cards = new Map()
  for (const row of db.prepare(messages).all(ws.id)) {
    const id = sessionKey(wid, row.sid)
    const blocks = asArray(row.blocks)
    const prompt = promptFrom(blocks)
    const source = blocks
      .filter((b) => b?.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join(' ')
    // Orca elides image reference tokens from its rail. Keep literal text
    // such as "[Image #1]" when there are no matching attachments.
    const images = blocks.filter((b) => ['image', 'image-ref'].includes(b?.type)).length
    const text = source
      .replace(/\[Image #(\d+)\]/g, (token, i) => (+i > 0 && +i <= images ? '' : token))
      .replace(/\s+/g, ' ')
      .trim()
    const preview = typeof row.preview === 'string' ? row.preview.replace(/\s+/g, ' ').trim() : ''
    if (!cards.has(id)) {
      const title = typeof row.title === 'string' ? row.title.trim() : ''
      cards.set(id, {
        id,
        sid: row.sid,
        historyIds: historyIds(row),
        title,
        name: title || prompt.replace(/\s+/g, ' ').slice(0, 54),
        model: providerName(row.provider),
        turns: []
      })
    }
    cards.get(id).turns.push({ id: key('t', id, row.epoch, row.mid), prompt, text, preview })
  }
  return [...cards.values()]
}

export function publicCards(cards) {
  return cards.map(({ id, name, model, turns }) => ({
    id,
    name,
    model,
    turns: turns.map(({ id, prompt }) => ({ id, prompt }))
  }))
}

// Fixed, non-interactive helper. Do not put titles, prompts or ids on the command
// line. The helper only reports a status, never window text or a transcript.
const script = `
  $ErrorActionPreference = 'Stop'
  [Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)
  $target = [Console]::In.ReadToEnd() | ConvertFrom-Json
  Add-Type -TypeDefinition ([System.IO.File]::ReadAllText($env:ZHIWANG_HELPER)) -ReferencedAssemblies Accessibility,System,System.Core,UIAutomationClient,UIAutomationTypes,WindowsBase
  [ZhiwangChat]::Navigate($target.pid, $target.workspace, $target.title, $target.index, $target.total, $target.text, $target.preview, $target.open, [string[]]$target.historyIds)
`

export function navigateDesktop(target) {
  if (process.platform !== 'win32' || !process.env.SystemRoot) return 'unavailable'
  const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  return new Promise((resolve) => {
    const child = spawn(shell, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      timeout: 19000,
      stdio: ['pipe', 'pipe', 'ignore'],
      env: { ...process.env, ZHIWANG_HELPER: fileURLToPath(new URL('./OrcaChat.cs', import.meta.url)) }
    })
    let output = ''
    child.stdout.setEncoding('utf8').on('data', (chunk) => (output += chunk))
    child.on('error', () => resolve('unavailable'))
    child.stdin.on('error', () => resolve('unavailable'))
    child.on('close', (code) => resolve(code === 0 ? output.trim() : 'unavailable'))
    child.stdin.end(JSON.stringify(target))
  })
}
