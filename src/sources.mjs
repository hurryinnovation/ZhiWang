import { execFile } from 'node:child_process'
import { dirname, join, isAbsolute } from 'node:path'
import { existsSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { counts, readCards, withJournal, key, sessionKey, workspaceKey, providerName } from './journal.mjs'

export const local = (w) => w.hostId == null || w.hostId === 'local'
export function callCli(args) {
  // Only fixed commands with ids resolved from Orca itself. No shell or caller-provided path.
  const bin = process.platform === 'win32' ? 'orca.exe' : 'orca'
  const root = dirname(process.execPath)
  const file = [
    process.env.ORCA_CLI_COMMAND,
    join(root, 'resources', 'bin', bin),
    join(root, '..', '..', 'bin', bin)
  ].find((p) => p && isAbsolute(p) && existsSync(p))
  if (!file) throw new Error('orca_cli_unavailable')
  return new Promise((resolve, reject) =>
    execFile(
      file,
      [...args, '--environment', 'local', '--json'],
      { encoding: 'utf8', windowsHide: true, timeout: 5000, maxBuffer: 8 * 1024 * 1024 },
      (err, stdout) => {
        try {
          if (err) throw err
          const x = JSON.parse(stdout)
          if (!x.ok) throw new Error('read_failed')
          resolve(x.result)
        } catch {
          reject(new Error('orca_cli_unavailable'))
        }
      }
    )
  )
}

export async function catalog(orca, journal = withJournal) {
  const [all, projects, focus] = await Promise.all([
    orca.host.call('workspace.list'),
    orca.host.call('project.list'),
    orca.host.call('workspace.readContext').catch(() => null)
  ])
  const workspaces = all.workspaces.filter(local),
    ps = projects.projects.filter(local)
  let latest
  try {
    latest = await journal((db) =>
      counts(
        db,
        workspaces.map((w) => w.id)
      )
    )
  } catch {
    /* CLI fallback on load */
  }
  const spaces = workspaces.map((w) => {
    const project = ps.find((p) => p.id === w.projectId)
    const name = w.name || w.project || project?.name || w.path.split(/[/\\]/).pop() || 'Orca'
    const parent = project?.name || w.project || ''
    return {
      id: workspaceKey(w),
      name,
      project: parent,
      branch: w.branch || '',
      label: parent && parent !== name ? parent + ' / ' + name : name,
      active: w.id === focus?.workspaceId,
      hidden: !!project?.hidden,
      summary: latest ? latest.get(w.id) || { cards: 0, turns: 0 } : null
    }
  })
  return {
    spaces,
    projects: ps.length,
    truncated: !!(all.truncated || projects.truncated),
    remote: all.workspaces.length - spaces.length
  }
}

export async function resolveSpace(orca, id) {
  const { workspaces } = await orca.host.call('workspace.list')
  const ws = workspaces.find((w) => local(w) && workspaceKey(w) === id)
  if (!ws) throw Object.assign(new Error('工作区已移除，请刷新项目列表'), { code: 'invalid_params' })
  return ws
}

// The CLI has a bounded window. Never present an assistant/tool row as a user prompt.
export function recentCard(ws, agent, result, title) {
  const id = sessionKey(workspaceKey(ws), agent.orcaSessionId)
  const seen = new Map(),
    turns = []
  for (const row of result.entries ?? []) {
    if (row.kind !== 'message' || row.role !== 'user') continue
    const prompt = row.text?.trim() || '〔附件消息〕'
    const n = seen.get(prompt) || 0
    seen.set(prompt, n + 1)
    turns.push({ id: key('r', id, row.itemId || row.id || [prompt, n]), prompt })
  }
  return {
    id,
    name: agent.title || title || turns[0]?.prompt.slice(0, 54) || 'Orca',
    model: providerName(agent.agent),
    source: agent.kind,
    live: true,
    limited: !!result.limited,
    turns
  }
}

export async function loadSources(orca, ws, journal = withJournal, cli = callCli) {
  let cards = [],
    mode = 'journal'
  const issues = []
  try {
    cards = await journal((db) => readCards(db, ws))
  } catch {
    mode = 'recent'
    issues.push('本机会话历史不可用，仅加载 Orca CLI 近期记录')
  }

  const { agents } = await orca.host.call('agents.list', { workspaceId: ws.id }).catch(() => ({ agents: [] }))
  const terminals = agents.filter((a) => a.terminalId)
  if (mode === 'journal' && !terminals.length) return { cards, mode, issues }
  let active
  try {
    active = await cli(['agent', 'list'])
  } catch {
    if (mode === 'recent') throw new Error('Orca 会话源暂时不可用，保留已保存数据')
    return { cards, mode, issues: ['终端会话暂时不可用'] }
  }
  const rows = active.agents.filter(
    (a) =>
      a.worktreeId === ws.id &&
      local(a) &&
      (a.kind === 'terminal' || (mode === 'recent' && a.kind === 'chat')) &&
      /^[a-zA-Z0-9][\w-]{0,127}$/.test(a.orcaSessionId || '')
  )
  const history = rows.some((a) => a.kind === 'terminal')
    ? await orca.host.call('agent.listSessions', { workspaceId: ws.id, limit: 100 }).catch(() => null)
    : null
  for (const a of rows) {
    try {
      const data = await cli(['agent', 'read', a.orcaSessionId, '--limit', '100'])
      const match = terminals.find((t) => t.terminalId === a.terminalId || t.terminalId === a.paneKey)
      const title = history?.sessions?.find((s) => s.sessionId === match?.sessionId)?.title
      const c = recentCard(ws, a, data, title)
      if (c.turns.length && !cards.some((x) => x.id === c.id)) cards.push(c)
      if (c.limited && !issues.includes('部分会话只含最近 100 条记录中的提示词'))
        issues.push('部分会话只含最近 100 条记录中的提示词')
    } catch {
      issues.push('有会话的近期记录暂不可读')
    }
  }
  return { cards, mode, issues: [...new Set(issues)] }
}

// The panel only submits opaque keys. Match the resolved host id to the CLI's
// local, non-archived worktree before building an activation command.
async function localTree(cli, workspaceId) {
  let result = await cli(['worktree', 'ps'])
  if (result.truncated && Number.isSafeInteger(result.totalCount) && result.totalCount > 0)
    result = await cli(['worktree', 'ps', '--limit', String(result.totalCount)])
  if (result.truncated || !Array.isArray(result.worktrees))
    throw new Error('Orca 工作树列表不完整，请稍后刷新')
  const tree = result.worktrees.find(
    (row) =>
      row.hostId === 'local' &&
      row.workspaceKind === 'git' &&
      row.isArchived === false &&
      row.worktreeId === workspaceId
  )
  if (!tree) throw new Error('找不到对应的本机工作树，请刷新项目列表')
  return tree
}

async function activateWorkspace(orca, ws, cli, timeout) {
  let isActive
  if (ws.kind === 'worktree') {
    let tree
    try {
      tree = await localTree(cli, ws.id)
    } catch (error) {
      // Some worker installations have the host API but no executable CLI.
      if (error.message !== 'orca_cli_unavailable') throw error
    }
    if (tree) {
      const request = await cli(['worktree', 'activate', '--worktree', 'id:' + tree.worktreeId])
      if (request?.activated !== true || request.worktreeId !== ws.id)
        throw new Error('Orca 未接受目标工作树的切换请求')
      isActive = async () => (await localTree(cli, ws.id)).isActive === true
    }
  }
  if (!isActive) {
    const result = await orca.host.call('workspace.open', { workspaceId: ws.id })
    if (result?.opened !== true) throw new Error('未能打开 Orca 工作区')
    isActive = async () => (await orca.host.call('workspace.readContext'))?.workspaceId === ws.id
  }
  // Both activation calls acknowledge dispatch before the visible selection changes.
  const until = Date.now() + timeout
  while (!(await isActive())) {
    if (Date.now() >= until) throw new Error('未确认 Orca 已切换到目标工作区，请重试')
    await wait(160)
  }
}

export async function openTarget(orca, ws, id, cli = callCli, timeout = 4000) {
  if (!local(ws) || !['worktree', 'folder'].includes(ws.kind) || !ws.id)
    throw new Error('无法打开此工作区')
  // Re-resolve terminal identity. Never allow a caller to focus an arbitrary terminal.
  let terminalId
  if (id) {
    try {
      const { agents } = await orca.host.call('agents.list', { workspaceId: ws.id })
      const terminals = agents.filter((a) => a.terminalId)
      if (terminals.length) {
        const rows = await cli(['agent', 'list'])
        const target = rows.agents.find(
          (a) =>
            local(a) &&
            a.kind === 'terminal' &&
            a.worktreeId === ws.id &&
            sessionKey(workspaceKey(ws), a.orcaSessionId) === id
        )
        if (target)
          terminalId = terminals.find(
            (t) => t.terminalId === target.terminalId || t.terminalId === target.paneKey
          )?.terminalId
      }
    } catch {
      /* A sleeping terminal can still be reached through its workspace. */
    }
  }
  await activateWorkspace(orca, ws, cli, timeout)
  const focused = terminalId ? await orca.host.call('terminal.focus', { terminalId }).catch(() => null) : null
  return { opened: true, terminal: !!focused?.focused }
}
