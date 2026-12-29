// Optional demo bridge. The browser never supplies a path, CLI argument or native session id.
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { withJournal, workspaceKey } from '../src/journal.mjs'
import { callCli } from '../src/sources.mjs'
import { navigateDesktop, publicCards, readChats } from './native-chat.mjs'

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function label(value) {
  if (typeof value !== 'string') return ''
  const text = value.trim().replace(/^refs\/heads\//, '')
  return /^(?:[a-z]:|[\\/]|file:)/i.test(text) ? text.split(/[\\/]/).pop() : text
}

async function list(cli) {
  let result = await cli(['worktree', 'ps'])
  if (result.truncated && Number.isSafeInteger(result.totalCount)) {
    result = await cli(['worktree', 'ps', '--limit', String(result.totalCount)])
  }
  if (result.truncated) throw new RequestError(503, '工作树列表不完整，请稍后刷新')
  const trees = new Map()
  for (const row of result.worktrees) {
    if (row.hostId !== 'local' || row.workspaceKind !== 'git' || row.isArchived !== false) continue
    if (typeof row.worktreeId !== 'string' || !row.worktreeId.includes('::')) continue
    if (row.address?.environment !== 'local' || row.address.worktree !== 'id:' + row.worktreeId) continue
    const ws = { id: row.worktreeId, hostId: 'local' }
    const key = workspaceKey(ws)
    const fields = [row.repo, row.displayName, row.branch].map(label).filter(Boolean)
    const name = [...new Set(fields)].join(' / ') || '本地工作树'
    trees.set(key, { ws, key, name, selector: row.address.worktree, active: row.isActive === true })
  }
  const seen = new Set()
  const duplicates = new Set()
  for (const { name } of trees.values()) {
    if (seen.has(name)) duplicates.add(name)
    seen.add(name)
  }
  for (const tree of trees.values()) {
    if (duplicates.has(tree.name)) tree.name += ' · ' + tree.key.slice(-6)
  }
  return trees
}

async function cardsFor(ws, journal) {
  try {
    return await journal((db) => readChats(db, ws))
  } catch {
    throw new RequestError(503, '无法只读访问 Orca 本机会话，请检查桌面应用和 Node.js 版本')
  }
}

async function mainWindow(cli, tree) {
  const { windows } = await cli(['window', 'list'])
  const main = windows.find((win) => win.kind === 'main' && win.live === true)
  const current = main?.view?.activeWorkspace
  if (current?.hostId === 'local' && current.workspaceKey === tree.ws.id) return main
}

async function activate(cli, tree, timeout) {
  if (!tree.active || !(await mainWindow(cli, tree))) {
    const result = await cli(['worktree', 'activate', '--worktree', tree.selector])
    if (result?.activated !== true || result.worktreeId !== tree.ws.id) {
      throw new RequestError(502, 'Orca 未接受该工作树的切换请求')
    }
  }
  const until = Date.now() + timeout
  let focusRequested = false
  while (true) {
    const [trees, main] = await Promise.all([list(cli), mainWindow(cli, tree)])
    if (trees.get(tree.key)?.active && main) {
      if (main.focused === true) return
      if (!focusRequested) {
        focusRequested = true
        await cli(['window', 'focus', 'main'])
        continue
      }
    }
    if (Date.now() >= until) {
      if (main && !main.focused) throw new RequestError(504, failures.window)
      throw new RequestError(504, '未确认 Orca 主窗口已切换到目标工作树，请重试')
    }
    await wait(160)
  }
}

async function chatState(cli, tree, card) {
  const { agents, truncated } = await cli(['agent', 'list', '--worktree', tree.selector])
  if (truncated) throw new RequestError(503, 'Orca 聊天列表不完整，请稍后重试')
  const chats = agents.filter((a) => a.kind === 'chat' && a.hostId === 'local' && a.worktreeId === tree.ws.id)
  const matches = chats.filter((a) => a.orcaSessionId === card.sid)
  const title = matches[0]?.title?.trim() || card.title
  if (
    !title ||
    matches.length > 1 ||
    chats.some((a) => a.orcaSessionId !== card.sid && a.title?.trim() === title)
  ) {
    throw new RequestError(409, '无法唯一确认聊天标签，请在 Orca 中区分同名会话再重试')
  }
  return { title, open: matches.length === 1 }
}

const failures = {
  unavailable: '本机无法使用 Windows 辅助功能，请检查 Orca 主窗口',
  window: '未能确认 Orca 主窗口在前台，请打开主窗口再重试',
  changed: 'Orca 的活动工作树已改变，已停止定位',
  ambiguous: '有多个可能的聊天标签，已停止定位',
  closed: '未找到可核对的「在工作树中恢复」按钮，请在「智能体」中检查当前工作区的会话历史',
  history: '无法核对原会话，请在「智能体」中选择本机和当前工作区，并清除历史搜索条件',
  restoring: '已请求在工作树中恢复，尚未确认聊天已打开，请稍后重试',
  tab: '工作树已切换，未确认目标聊天已在主窗口打开',
  rail: '已打开聊天，未找到「你的消息」，请加宽聊天区域后重试',
  turn: '已打开聊天，未确认目标轮次，请检查「你的消息」或重新导入'
}

function confirmDesktop(outcome, expected) {
  if (outcome === expected) return
  if (outcome === 'located') throw new RequestError(409, failures.tab)
  throw new RequestError(409, Object.hasOwn(failures, outcome) ? failures[outcome] : failures.unavailable)
}

async function waitForChat(cli, tree, card, timeout) {
  // Only the original Orca session in the target worktree counts as restored.
  const until = Date.now() + timeout
  for (;;) {
    const [main, chat] = await Promise.all([mainWindow(cli, tree), chatState(cli, tree, card)])
    if (!main) throw new RequestError(409, failures.changed)
    if (!main.focused) throw new RequestError(409, failures.window)
    if (chat.open) return chat
    if (Date.now() >= until) throw new RequestError(504, failures.restoring)
    await wait(160)
  }
}

async function openTurn({ cli, journal, navigate, timeout }, tree, cards, data) {
  const card = cards.find((c) => c.id === data.cardId)
  const index = card?.turns.findIndex((t) => t.id === data.turnId) ?? -1
  if (index < 0) throw new RequestError(404, '该轮次已不属于目标工作树，请重新导入')
  await activate(cli, tree, timeout)
  const [initial, { app }] = await Promise.all([chatState(cli, tree, card), cli(['status'])])
  if (!app?.running || !Number.isSafeInteger(app.pid) || app.pid <= 0)
    throw new RequestError(503, failures.window)
  const target = {
    pid: app.pid,
    workspace: tree.ws.id,
    index: index + 1,
    total: card.turns.length,
    text: card.turns[index].text,
    preview: card.turns[index].preview
  }
  let chat = initial
  if (!chat.open) {
    const historyIds = card.historyIds.filter(
      (id) => !cards.some((c) => c !== card && c.historyIds.includes(id))
    )
    if (!historyIds.length) throw new RequestError(409, failures.ambiguous)
    confirmDesktop(await navigate({ ...target, ...chat, historyIds }), 'requested')
    chat = await waitForChat(cli, tree, card, timeout)
  }
  confirmDesktop(await navigate({ ...target, ...chat, historyIds: [] }), 'located')
  // No success on an old tab, a session cleared mid-click, or a different window.
  const [trees, main, current, latest] = await Promise.all([
    list(cli),
    mainWindow(cli, tree),
    chatState(cli, tree, card),
    cardsFor(tree.ws, journal)
  ])
  const last = latest.find((c) => c.id === card.id)
  if (!trees.get(tree.key)?.active || !main) throw new RequestError(409, failures.changed)
  if (!main.focused) throw new RequestError(409, failures.window)
  if (!current.open || current.title !== chat.title) throw new RequestError(409, failures.tab)
  if (last?.turns[index]?.id !== data.turnId || last.turns[index].text !== card.turns[index].text) {
    throw new RequestError(409, '轮次已变化，请重新导入')
  }
  return { active: true, chat: true, located: true, key: tree.key, cardId: card.id, turnId: data.turnId }
}

const routes = new Map([
  ['/worktrees', []],
  ['/cards', ['key']],
  ['/activate', ['key', 'cardId', 'turnId']]
])

async function parse(req, fields) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 1024) throw new RequestError(413, '请求过长')
    chunks.push(chunk)
  }
  let data
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new RequestError(400, '请求不是有效的 JSON')
  }
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).length !== fields.length ||
    fields.some((name) => typeof data[name] !== 'string' || !data[name])
  ) {
    throw new RequestError(400, '请求参数无效')
  }
  return data
}

function authorized(req, origin, secret) {
  if (!['origin', 'content-type', 'x-zhiwang-key'].every((name) => req.headersDistinct[name]?.length === 1)) {
    return false
  }
  const key = req.headers['x-zhiwang-key'] || ''
  return (
    req.headers.origin === origin &&
    req.headers['content-type'] === 'application/json' &&
    /^[a-f0-9]{64}$/.test(key) &&
    timingSafeEqual(Buffer.from(key), secret)
  )
}

async function sendDemo(res) {
  const html = await readFile(new URL('./Threadboard.html', import.meta.url), 'utf8')
  const hashes = Array.from(
    html.matchAll(/<script>([\s\S]*?)<\/script>/gi),
    ([, source]) =>
      "'sha256-" + createHash('sha256').update(source.replace(/\r\n?/g, '\n')).digest('base64') + "'"
  )
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'none'",
      "style-src 'unsafe-inline'",
      "connect-src 'self'",
      'img-src data:',
      'script-src ' + hashes.join(' ')
    ].join('; ')
  )
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
  res.end(html)
}

export async function startServer({
  cli = callCli,
  journal = withJournal,
  navigate = navigateDesktop,
  port = 0,
  timeout = 4000
} = {}) {
  const secret = Buffer.from(randomBytes(32).toString('hex'))
  let host,
    activating = false
  const server = createServer({ requestTimeout: 10000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    function json(status, data) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    try {
      if (req.headersDistinct.host?.length !== 1 || req.headers.host !== host) {
        throw new RequestError(403, '请使用终端显示的本机地址')
      }
      if (req.method === 'GET' && req.url === '/') return await sendDemo(res)
      const fields = routes.get(req.url)
      if (!fields || req.method !== 'POST') throw new RequestError(404, '无此接口')
      if (!authorized(req, 'http://' + host, secret)) {
        throw new RequestError(403, '请使用当前终端显示的完整演示链接')
      }
      const data = await parse(req, fields)
      const trees = await list(cli)
      if (req.url === '/worktrees') {
        const worktrees = [...trees.values()].map(({ key, name, active }) => ({ key, name, active }))
        return json(200, { worktrees })
      }
      const tree = trees.get(data.key)
      if (!tree) throw new RequestError(404, '本机工作树已不可用，请刷新列表')
      const cards = await cardsFor(tree.ws, journal)
      if (req.url === '/cards') return json(200, { cards: publicCards(cards) })
      if (activating) throw new RequestError(409, '正在切换，请稍后重试')
      activating = true
      try {
        json(200, await openTurn({ cli, journal, navigate, timeout }, tree, cards, data))
      } finally {
        activating = false
      }
    } catch (error) {
      if (error instanceof RequestError) json(error.status, { error: error.message })
      else json(503, { error: '无法连接本机 Orca，请在 Orca 终端中启动演示并重试' })
    }
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', () => {
      server.off('error', reject)
      host = '127.0.0.1:' + server.address().port
      resolve()
    })
  })
  return { server, url: 'http://' + host + '/#key=' + secret }
}

if (import.meta.main) {
  const { url } = await startServer()
  console.log(url)
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    console.log('请保留此窗口，按 Ctrl + C 结束演示。请勿分享上方的临时链接。')
    // This is an explicit, local launch. The HTTP API cannot open arbitrary URLs.
    const shell = join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    execFile(
      shell,
      ['-NoProfile', '-NonInteractive', '-Command', 'Start-Process -FilePath $env:ZHIWANG_DEMO_URL'],
      {
        windowsHide: true,
        env: { ...process.env, ZHIWANG_DEMO_URL: url }
      },
      (err) => {
        if (err) console.error('浏览器未能自动打开，请复制上方完整链接。')
      }
    )
  }
}
