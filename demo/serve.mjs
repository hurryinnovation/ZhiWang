// Optional demo bridge. The browser never supplies a path, CLI argument or native session id.
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { withJournal } from '../src/journal.mjs'
import { callCli } from '../src/sources.mjs'
import { publicCards } from '../src/native-chat.mjs'
import { createDesktop } from './desktop.mjs'
import { list, cardsFor, openTurn, RequestError } from '../src/navigation.mjs'

const routes = new Map([
  ['/worktrees', []],
  ['/cards', ['key']],
  ['/activate', ['key', 'cardId', 'turnId']]
])

// On the active tree all four preflight reads are independent. Scope their
// results to this click, and discard them before any UI or CLI action.
async function jump(options, tree, cards, data) {
  const { cli, navigate } = options
  if (!tree.active || !cards.some((c) => c.id === data.cardId && c.turns.some((t) => t.id === data.turnId)))
    return openTurn(options, tree, cards, data)

  const commands = [
    ['worktree', 'ps'],
    ['window', 'list'],
    ['agent', 'list', '--worktree', tree.selector],
    ['status']
  ]
  const results = await Promise.all(commands.map((args) => cli(args)))
  // activate() checks the main window both before deciding to switch and
  // alongside the first tree check. Further polling must always be live.
  const current = new Map(
    commands.map((args, i) => [
      JSON.stringify(args),
      { value: results[i], uses: args[0] === 'window' ? 2 : 1 }
    ])
  )
  return openTurn(
    {
      ...options,
      cli(args) {
        const read = current.get(JSON.stringify(args))
        if (read && read.uses-- > 0) return read.value
        current.clear()
        return cli(args)
      },
      navigate(target) {
        current.clear()
        return navigate(target)
      }
    },
    tree,
    cards,
    data
  )
}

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
  navigate,
  port = 0,
  timeout = 4000
} = {}) {
  const desktop = navigate ? null : createDesktop()
  navigate ??= desktop.navigate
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
      if (req.url === '/cards') {
        if (cards.length) desktop?.warm()
        return json(200, { cards: publicCards(cards) })
      }
      if (activating) throw new RequestError(409, '正在切换，请稍后重试')
      activating = true
      try {
        json(200, await jump({ cli, journal, navigate, timeout }, tree, cards, data))
      } finally {
        activating = false
      }
    } catch (error) {
      if (error instanceof RequestError) json(error.status, { error: error.message })
      else json(503, { error: '无法连接本机 Orca，请在 Orca 终端中启动演示并重试' })
    }
  })
  server.once('close', () => desktop?.stop())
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
