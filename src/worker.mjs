import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { catalog, resolveSpace, local, openTarget, loadSources } from './sources.mjs'

const documentKey = (id) => 'canvas.v1.' + id
const viewKey = (id, surface) => 'camera.v1.' + surface + '.' + id
const invalid = () => {
  throw Object.assign(new Error('无效的画布数据'), { code: 'invalid_params' })
}
const validId = (id) => typeof id === 'string' && /^w[a-f0-9]{28}$/.test(id)
const validCamera = (x) => x && [x.x, x.y, x.z].every(Number.isFinite) && x.z > 0 && x.z <= 3

// Serializes mutations per workspace. Competing frames must reload before overwriting a newer edit.
export function createStore(orca) {
  const writes = new Map()
  const read = async (id) => {
    if (!validId(id)) invalid()
    const current = await orca.storage.get(documentKey(id))
    if (current == null) return { rev: 0, content: null }
    if (!Number.isSafeInteger(current.rev) || typeof current.content !== 'string') invalid()
    return current
  }
  const save = ({ id, rev, content, writer }) => {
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
    const task = (writes.get(id) || Promise.resolve())
      .catch(() => {})
      .then(async () => {
        const current = await read(id)
        if (current.rev !== rev) return { conflict: true, rev: current.rev }
        await orca.storage.set(documentKey(id), { rev: rev + 1, content })
        orca.panels.post('board.changed', { id, rev: rev + 1, writer })
        return { rev: rev + 1 }
      })
    writes.set(id, task)
    const done = () => {
      if (writes.get(id) === task) writes.delete(id)
    }
    task.then(done, done)
    return task
  }
  return { read, save }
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

export default function activate(orca) {
  const store = createStore(orca),
    pages = transfers()
  let requested = null
  const handle = (name, fn) => orca.panels.handle(name, fn)
  handle('projects.list', async (_, ctx) => {
    const result = await catalog(orca)
    result.surface = ctx.panel.surface
    if (ctx.panel.surface === 'editor' && requested) {
      if (requested.until > Date.now()) result.requested = requested.id
      requested = null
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
    return pages.start({ source, state, camera: camera || null }, ctx.panel.id)
  })
  handle('board.next', ({ token }, ctx) => pages.take(token, ctx.panel.id))
  handle('board.save', async (data) => {
    await resolveSpace(orca, data.id)
    return store.save(data)
  })
  handle('camera.save', async ({ id, cam }, ctx) => {
    if (!validId(id) || !validCamera(cam)) invalid()
    await orca.storage.set(viewKey(id, ctx.panel.surface), cam)
    return { saved: true }
  })
  handle('workspace.open', async ({ id, card }) => openTarget(orca, await resolveSpace(orca, id), card))
  handle('canvas.open', async ({ id }) => {
    await resolveSpace(orca, id)
    const { workspaces } = await orca.host.call('workspace.list')
    const launcher = workspaces
      .filter((w) => local(w) && w.path)
      .find((w) => existsSync(join(w.path, '织网.zhiwang')))
    if (!launcher) return { opened: false }
    requested = { id, until: Date.now() + 8000 }
    await orca.host.call('workspace.open', { workspaceId: launcher.id })
    await orca.host.call('editor.open', { workspaceId: launcher.id, path: '织网.zhiwang' })
    orca.panels.post('canvas.show', { id })
    return { opened: true }
  })
}
