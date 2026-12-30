import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { callCli, catalog, resolveSpace, local, openTarget, loadSources } from './sources.mjs'
import { withJournal } from './journal.mjs'
import { createDesktop } from './desktop.mjs'
import { list, cardsFor, openTurn, RequestError } from './navigation.mjs'
import './model.js'

const desktop = createDesktop()

export function deactivate() {
  desktop.stop()
}

const documentKey = (id) => 'canvas.v1.' + id
const viewKey = (id, surface) => 'camera.v1.' + surface + '.' + id
const taskKey = (id) => 'tasks.v1.' + id
const validTasks = (rows) =>
  Array.isArray(rows) &&
  rows.every(
    (row) =>
      typeof row?.text === 'string' &&
      row.text.trim() &&
      row.text.length <= 120 &&
      typeof row.done === 'boolean'
  )
const invalid = () => {
  throw Object.assign(new Error('无效的画布数据'), { code: 'invalid_params' })
}
const validId = (id) => typeof id === 'string' && /^w[a-f0-9]{28}$/.test(id)
const validCamera = (x) => x && [x.x, x.y, x.z].every(Number.isFinite) && x.z > 0 && x.z <= 3

// Serializes mutations per workspace. Competing frames must reload before overwriting a newer edit.
export function createStore(orca) {
  const writes = new Map()
  const reviews = new Set()
  const receipts = new Map()
  const read = async (id) => {
    if (!validId(id)) invalid()
    const current = await orca.storage.get(documentKey(id))
    if (current == null) return { rev: 0, content: null }
    if (!Number.isSafeInteger(current.rev) || typeof current.content !== 'string') invalid()
    return current
  }
  const enqueue = (id, operation) => {
    const task = (writes.get(id) || Promise.resolve()).catch(() => {}).then(operation)
    writes.set(id, task)
    const done = () => {
      if (writes.get(id) === task) writes.delete(id)
    }
    task.then(done, done)
    return task
  }
  const commit = async (id, rev, content, writer) => {
    await orca.storage.set(documentKey(id), { rev, content })
    orca.panels.post('board.changed', { id, rev, writer })
    return { rev }
  }
  const save = ({ id, rev, content, writer, cancelReview }) => {
    if (!validId(id) || !Number.isSafeInteger(rev) || typeof content !== 'string') invalid()
    const board = JSON.parse(content)
    if (
      board.schema !== 1 ||
      board.id !== id ||
      !Array.isArray(board.cards) ||
      !Array.isArray(board.units) ||
      !Array.isArray(board.e)
    )
      invalid()
    return enqueue(id, async () => {
      const current = await read(id)
      if (current.rev !== rev) return { conflict: true, rev: current.rev }
      const saved = await commit(id, rev + 1, content, writer)
      for (const review of reviews) {
        if (review.id === id && review.writer === writer && review.rev === rev)
          review.rev = cancelReview ? null : saved.rev
      }
      return saved
    })
  }
  // Switching to a chat can unload the originating editor. Keep the read
  // with the verified desktop operation, using the same queue as board.save.
  async function open(request, navigate) {
    const { id, card, turnId, review } = request
    if (!review || !turnId) return navigate(request)
    if (!validId(id) || !Number.isSafeInteger(review.rev) || !review.writer) invalid()
    const pending = { id, rev: review.rev, writer: review.writer }
    reviews.add(pending)
    try {
      const result = await navigate(request)
      if (!globalThis.ZhiwangModel.located(request, result)) return result
      const saved = await enqueue(id, async () => {
        const current = await read(id)
        if (pending.rev === null) return { cancelled: true }
        if (pending.rev !== current.rev) return { conflict: true, rev: current.rev }
        const content = globalThis.ZhiwangModel.markLocated(current.content, id, card, turnId)
        if (!content) return { cancelled: true }
        const saved = await commit(id, current.rev + 1, content, pending.writer)
        // Switching tabs can destroy the requesting frame. Keep only the verified
        // target identifiers for a surviving frame whose original reply was lost.
        if (typeof review.token === 'string' && review.token.length && review.token.length <= 80) {
          const { opened, active, key, chat, cardId, located, turnId } = result
          if (receipts.size >= 128) receipts.delete(receipts.keys().next().value)
          receipts.set(review.token, {
            id,
            rev: saved.rev,
            until: Date.now() + 120000,
            result: { opened, active, key, chat, cardId, located, turnId, review: saved }
          })
        }
        return saved
      }).catch(() => ({ failed: true }))
      return { ...result, review: saved }
    } finally {
      reviews.delete(pending)
    }
  }
  async function status(id, token) {
    if (!validId(id)) invalid()
    // The storage event can arrive before the worker has finished the same commit.
    await writes.get(id)?.catch(() => {})
    const { rev } = await read(id)
    const receipt = token && receipts.get(token)
    if (!receipt || receipt.id !== id) return { rev }
    if (receipt.rev !== rev || receipt.until <= Date.now()) {
      receipts.delete(token)
      return { rev }
    }
    return { rev, receipt: { token, result: receipt.result } }
  }
  // Task edits must never replace a board, its revision or an in-flight native read.
  async function readTasks(id) {
    if (!validId(id)) invalid()
    const current = await orca.storage.get(taskKey(id))
    if (current == null) return { rev: 0, rows: [] }
    if (!Number.isSafeInteger(current.rev) || current.rev < 0 || !validTasks(current.rows)) invalid()
    return current
  }
  async function saveTasks({ id, rev, rows, writer }) {
    if (!validId(id) || !Number.isSafeInteger(rev) || !validTasks(rows) || typeof writer !== 'string')
      invalid()
    return enqueue(taskKey(id), async () => {
      const current = await readTasks(id)
      if (current.rev !== rev) return { conflict: true, rev: current.rev }
      const next = { rev: rev + 1, rows: rows.map(({ text, done }) => ({ text, done })) }
      await orca.storage.set(taskKey(id), next)
      orca.panels.post('tasks.changed', { id, rev: next.rev, writer })
      return { rev: next.rev }
    })
  }
  return { read, save, open, status, readTasks, saveTasks }
}

// Bounded transfers also handle a large imported workspace without exceeding the frame RPC limit.
export function transfers() {
  const parts = new Map()
  const take = (token, caller) => {
    const p = parts.get(token)
    if (!p || p.caller !== caller || Date.now() > p.expires) invalid()
    const chunk = p.content.slice(p.cursor, p.cursor + 85000)
    p.cursor += chunk.length
    if (p.cursor === p.content.length) parts.delete(token)
    return { chunk, more: parts.has(token) ? token : null }
  }
  function start(value, caller) {
    const content = JSON.stringify(value)
    if (content.length <= 85000) return { chunk: content, more: null }
    for (const [k, p] of parts) if (p.expires < Date.now() || p.caller === caller) parts.delete(k)
    const token = randomUUID()
    parts.set(token, { content, caller, cursor: 0, expires: Date.now() + 60000 })
    return take(token, caller)
  }
  return { start, take }
}

// Both the sidebar and the editor share the same desktop. Do not let a
// second request change worktrees while an earlier restore is in progress.
export function createWorkspaceOpener(
  orca,
  {
    cli = callCli,
    journal = withJournal,
    navigate = desktop.navigate,
    timeout = 4000,
    platform = process.platform
  } = {}
) {
  let navigating = false
  return async ({ id, card, turnId }) => {
    if (navigating) return { opened: false, error: '正在定位上一轮，请稍候' }
    navigating = true
    try {
      const ws = await resolveSpace(orca, id)
      if (turnId === undefined) return await openTarget(orca, ws, card, cli, timeout)
      if (typeof card !== 'string' || typeof turnId !== 'string' || !card || !turnId) invalid()
      if (platform !== 'win32') return { opened: false, error: '原生聊天定位需要 Windows 桌面端' }
      // The plugin host can label a local workspace "folder" while the CLI
      // exposes a Git worktree with the same stable id. Require that explicit
      // local, non-archived CLI address, never a name or branch match.
      const tree = (await list(cli)).get(id)
      if (!tree || tree.ws.id !== ws.id)
        return { opened: false, error: '未找到可定位的本机 Git 工作树，请刷新项目' }
      const cards = await cardsFor(tree.ws, journal)
      const result = await openTurn({ cli, journal, navigate, timeout }, tree, cards, {
        cardId: card,
        turnId
      })
      return { opened: true, terminal: false, ...result }
    } catch (error) {
      if (turnId === undefined || error.code === 'invalid_params') throw error
      return {
        opened: false,
        error: error instanceof RequestError ? error.message : '无法核对 Orca 原生聊天，请刷新后重试'
      }
    } finally {
      navigating = false
    }
  }
}

export default function activate(orca) {
  const store = createStore(orca),
    pages = transfers()
  let requested = null
  let selected = ''
  const handle = (name, fn) => orca.panels.handle(name, fn)
  handle('projects.list', async (_, ctx) => {
    const result = await catalog(orca)
    result.surface = ctx.panel.surface
    if (ctx.panel.surface === 'editor' && requested?.until > Date.now()) {
      result.intent = requested
    } else if (ctx.panel.surface !== 'editor' && selected) {
      result.selected = selected
    }
    return result
  })
  handle('board.load', async ({ id }, ctx) => {
    const ws = await resolveSpace(orca, id)
    const [source, state, camera] = await Promise.all([
      loadSources(orca, ws),
      store.read(id),
      orca.storage.get(viewKey(id, ctx.panel.surface))
    ])
    if (source.cards.some((card) => card.source === 'chat')) desktop.warm()
    return pages.start({ source, state, camera: camera || null }, ctx.panel.id)
  })
  handle('board.next', ({ token }, ctx) => pages.take(token, ctx.panel.id))
  handle('board.status', ({ id, token }) => store.status(id, token))
  handle('board.save', async (data) => {
    await resolveSpace(orca, data.id)
    return store.save(data)
  })
  handle('tasks.load', ({ id }) => store.readTasks(id))
  handle('tasks.save', async (data) => {
    await resolveSpace(orca, data.id)
    return store.saveTasks(data)
  })
  handle('canvas.selected', ({ id, token }, ctx) => {
    if (ctx.panel.surface !== 'editor' || !validId(id)) invalid()
    if (token && requested?.token === token) requested = null
    selected = id
    orca.panels.post('canvas.selected', { id })
    return { selected: true }
  })
  handle('camera.save', async ({ id, cam }, ctx) => {
    if (!validId(id) || !validCamera(cam)) invalid()
    await orca.storage.set(viewKey(id, ctx.panel.surface), cam)
    return { saved: true }
  })
  const navigate = createWorkspaceOpener(orca)
  handle('workspace.open', (request) => store.open(request, navigate))
  handle('canvas.open', async ({ id, target = '' }) => {
    await resolveSpace(orca, id)
    if (typeof target !== 'string' || !/^[a-zA-Z0-9_-]{0,80}$/.test(target)) invalid()
    const { workspaces } = await orca.host.call('workspace.list')
    const launcher = workspaces
      .filter((w) => local(w) && w.path)
      .find((w) => existsSync(join(w.path, '织网.zhiwang')))
    if (!launcher) return { opened: false }
    // A newly mounted editor obtains the same request via projects.list.
    // A live editor can receive the event before or after that request returns.
    const intent = { id, target, token: randomUUID(), until: Date.now() + 15000 }
    requested = intent
    try {
      await orca.host.call('workspace.open', { workspaceId: launcher.id })
      await orca.host.call('editor.open', { workspaceId: launcher.id, path: '织网.zhiwang' })
    } catch (error) {
      if (requested === intent) requested = null
      throw error
    }
    orca.panels.post('canvas.show', intent)
    return { opened: true }
  })
}
