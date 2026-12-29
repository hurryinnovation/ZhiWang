import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { startServer } from './serve.mjs'

const tree = {
  workspaceKind: 'git',
  worktreeId: 'synthetic::/private/directory',
  hostId: 'local',
  isActive: false,
  isArchived: false,
  repo: '项目',
  displayName: '演示',
  branch: 'main',
  comment: 'PRIVATE',
  preview: 'PRIVATE',
  agents: ['PRIVATE']
}
const other = { ...tree, worktreeId: 'other::/private/directory', isActive: true }
const rows = [
  tree,
  other,
  { ...tree, worktreeId: 'foreign::a', hostId: 'remote' },
  { ...tree, worktreeId: 'old::b', isArchived: true },
  { ...tree, workspaceKind: 'folder-workspace', worktreeId: 'folder:example' }
]

// Use readCards for real id derivation and result filtering, but supply only generated rows.
function journal(fn) {
  return fn({
    prepare: () => ({
      all: (id) =>
        ['one', 'two'].map((name) => ({
          sid: 'PRIVATE' + name,
          epoch: 1,
          mid: 'PRIVATE',
          title: name,
          provider: 'codex',
          blocks: JSON.stringify([{ type: 'text', text: id === tree.worktreeId ? '演示问题' : '其他问题' }])
        }))
    })
  })
}

async function setup(t) {
  const state = { calls: [], rows, journal }
  async function cli(args) {
    state.calls.push(args)
    if (state.fail) throw new Error('PRIVATE')
    if (args[1] === 'ps') {
      if (state.truncated && !args[2]) return { worktrees: [], truncated: true, totalCount: rows.length }
      return { worktrees: state.rows }
    }
    if (args[1] === 'activate') {
      if (state.activate) return state.activate()
      state.rows = [
        { ...tree, isActive: true },
        { ...other, isActive: false }
      ]
      return { worktreeId: tree.worktreeId, activated: true, hostWindow: 'requested' }
    }
    throw new Error('Unexpected command')
  }
  const { server, url } = await startServer({ cli, journal: (fn) => state.journal(fn), timeout: 0 })
  t.after(() => server.close())
  const link = new URL(url)
  const key = link.hash.slice('#key='.length)
  assert.equal(server.address().address, '127.0.0.1')
  assert.match(key, /^[a-f0-9]{64}$/)
  function send(path, data = {}, headers = {}, method = 'POST') {
    return new Promise((resolve, reject) => {
      const req = request(
        link.origin + path,
        {
          method,
          headers: {
            'Content-Type': 'application/json',
            Origin: link.origin,
            'X-Zhiwang-Key': key,
            ...headers
          }
        },
        (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk) => {
            text += chunk
          })
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              headers: res.headers,
              text,
              data: res.headers['content-type'].includes('json') ? JSON.parse(text) : null
            })
          )
        }
      )
      req.on('error', reject)
      req.end(method === 'POST' ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined)
    })
  }
  return { state, key, send }
}

async function targets(send) {
  const { worktrees } = (await send('/worktrees')).data
  const { key } = worktrees[0]
  const { cards } = (await send('/cards', { key })).data
  return {
    key,
    cardId: cards[0].id,
    turnId: cards[0].turns[0].id,
    otherTurnId: cards[1].turns[0].id,
    otherKey: worktrees[1].key
  }
}

test('only the demo HTML is public and the launch key is never embedded in it', async (t) => {
  const { send, key, state } = await setup(t)
  const page = await send('/', {}, { 'X-Zhiwang-Key': '' }, 'GET')
  assert.equal(page.status, 200)
  assert.match(page.text, /<script>/)
  assert(!page.text.includes(key))
  assert.equal(page.headers['cache-control'], 'no-store')
  assert.match(page.headers['content-security-policy'], /script-src 'sha256-/)
  for (const path of ['/src/journal.mjs', '/serve.mjs', '/cards', '/activate', '/?key=test']) {
    assert.equal((await send(path, {}, {}, 'GET')).status, 404)
  }
  assert.equal((await send('/worktrees', {}, {}, 'OPTIONS')).status, 404)
  assert.deepEqual(state.calls, [])
})

test('rejects unauthorized and malformed requests before contacting Orca', async (t) => {
  const { send, state } = await setup(t)
  for (const headers of [
    { Host: 'invalid.test' },
    { Origin: 'null' },
    { Origin: 'http://127.0.0.1:1' },
    { 'Content-Type': 'text/plain' },
    { 'X-Zhiwang-Key': '' },
    { 'X-Zhiwang-Key': '0'.repeat(64) }
  ]) {
    const response = await send('/worktrees', {}, headers)
    assert.equal(response.status, 403)
    assert.equal(response.headers['access-control-allow-origin'], undefined)
  }
  for (const body of ['{', '[]', 'null', { key: 'x' }, { path: 'PRIVATE' }]) {
    assert.equal((await send('/worktrees', body)).status, 400)
  }
  assert.equal((await send('/cards', { key: 'x'.repeat(1300) })).status, 413)
  assert.equal((await send('/activate', { key: 1, cardId: 'c', turnId: 't' })).status, 400)
  assert.deepEqual(state.calls, [])
})

test('lists distinct local git trees and returns only selected, opaque card and turn data', async (t) => {
  const { send, state } = await setup(t)
  state.truncated = true
  const list = await send('/worktrees')
  assert.equal(list.status, 200)
  assert.deepEqual(state.calls, [
    ['worktree', 'ps'],
    ['worktree', 'ps', '--limit', String(rows.length)]
  ])
  assert.doesNotMatch(list.text, /private|::/i)
  const { worktrees } = list.data
  assert.equal(worktrees.length, 2)
  assert.notEqual(worktrees[0].name, worktrees[1].name)
  assert.deepEqual(
    worktrees.map((w) => w.active),
    [false, true]
  )
  const response = await send('/cards', { key: worktrees[0].key })
  assert.doesNotMatch(response.text, /private|::|其他问题/i)
  assert.equal(response.headers['cache-control'], 'no-store')
  const [card] = response.data.cards
  assert.deepEqual(Object.keys(card).sort(), ['id', 'model', 'name', 'turns'])
  assert.match(card.id, /^c[a-f0-9]+$/)
  assert.match(card.turns[0].id, /^t[a-f0-9]+$/)
  assert.equal(card.turns[0].prompt, '演示问题')
})

test('activation runs an exact id selector and checks the active tree afterwards', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const response = await send('/activate', { key, cardId, turnId })
  assert.equal(response.status, 200)
  assert.deepEqual(response.data, { active: true, key })
  assert.deepEqual(state.calls.slice(-3), [
    ['worktree', 'ps'],
    ['worktree', 'activate', '--worktree', 'id:' + tree.worktreeId],
    ['worktree', 'ps']
  ])
})

test('a second navigation cannot race an in-flight request', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }
  const started = Promise.withResolvers()
  const paused = Promise.withResolvers()
  state.activate = async () => {
    started.resolve()
    await paused.promise
    state.rows = [{ ...tree, isActive: true }]
    return { worktreeId: tree.worktreeId, activated: true }
  }
  const first = send('/activate', data)
  await started.promise
  try {
    assert.equal((await send('/activate', data)).status, 409)
    assert.equal(state.calls.filter((args) => args[1] === 'activate').length, 1)
  } finally {
    paused.resolve()
  }
  assert.equal((await first).status, 200)
})

test('refuses changed trees, forged selectors, foreign turns and deleted messages', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId, otherTurnId, otherKey } = await targets(send)
  const data = { key, cardId, turnId }
  for (const body of [
    { ...data, key: 'id:' + tree.worktreeId },
    { ...data, key: otherKey },
    { ...data, turnId: otherTurnId },
    { ...data, cardId: '--help' }
  ]) {
    assert.equal((await send('/activate', body)).status, 404)
  }
  state.journal = () => []
  assert.equal((await send('/activate', data)).status, 404)
  state.journal = journal
  state.rows = [other]
  assert.equal((await send('/activate', data)).status, 404)
  assert(state.calls.every((args) => args[1] === 'ps'))
})

test('dispatch receipts never substitute for focus, and internal errors stay local', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }
  state.activate = () => ({ activated: true, worktreeId: tree.worktreeId })
  assert.equal((await send('/activate', data)).status, 504)
  state.activate = () => ({ activated: true, worktreeId: other.worktreeId })
  assert.equal((await send('/activate', data)).status, 502)
  state.journal = () => {
    throw new Error('PRIVATE')
  }
  for (const fail of [false, true]) {
    state.fail = fail
    const response = await send('/activate', data)
    assert.equal(response.status, 503)
    assert.match(response.data.error, /[一-龥]/)
    assert.doesNotMatch(response.text, /PRIVATE/)
  }
})
