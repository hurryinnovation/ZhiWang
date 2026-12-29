// Optional demo bridge. The browser never supplies a path, CLI argument or native session id.
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { setTimeout as wait } from 'node:timers/promises'
import { readCards, withJournal, workspaceKey } from '../src/journal.mjs'
import { callCli } from '../src/sources.mjs'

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
    const ws = { id: row.worktreeId, hostId: 'local' }
    const key = workspaceKey(ws)
    const fields = [row.repo, row.displayName, row.branch].map(label).filter(Boolean)
    const name = [...new Set(fields)].join(' / ') || '本地工作树'
    trees.set(key, { ws, key, name, active: row.isActive === true })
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
    const cards = await journal((db) => readCards(db, ws))
    return cards.map(({ id, name, model, turns }) => ({ id, name, model, turns }))
  } catch {
    throw new RequestError(503, '无法只读访问 Orca 本机会话，请检查桌面应用和 Node.js 版本')
  }
}

async function activate(cli, tree, timeout) {
  const result = await cli(['worktree', 'activate', '--worktree', 'id:' + tree.ws.id])
  if (!result?.activated || result.worktreeId !== tree.ws.id) {
    throw new RequestError(502, 'Orca 未接受该工作树的切换请求')
  }
  // "activated" acknowledges dispatch only. Check the host's selected workspace.
  const until = Date.now() + timeout
  while (true) {
    if ((await list(cli)).get(tree.key)?.active) return { active: true, key: tree.key }
    if (Date.now() >= until) throw new RequestError(504, '未确认 Orca 界面已切换到目标工作树，请重试')
    await wait(160)
  }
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

export async function startServer({ cli = callCli, journal = withJournal, port = 0, timeout = 4000 } = {}) {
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
      if (req.url === '/cards') return json(200, { cards })
      if (!cards.find((card) => card.id === data.cardId)?.turns.some((t) => t.id === data.turnId)) {
        throw new RequestError(404, '该轮次已不属于目标工作树，请重新导入')
      }
      if (activating) throw new RequestError(409, '正在切换，请稍后重试')
      activating = true
      try {
        json(200, await activate(cli, tree, timeout))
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

if (import.meta.main) console.log((await startServer()).url)
