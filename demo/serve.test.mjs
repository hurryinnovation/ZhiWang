import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:http'
import { startServer } from './serve.mjs'

const tree = {
  workspaceKind: 'git',
  worktreeId: 'synthetic::/private/directory',
  address: { environment: 'local', worktree: 'id:synthetic::/private/directory' },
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
const other = {
  ...tree,
  worktreeId: 'other::/private/directory',
  address: { environment: 'local', worktree: 'id:other::/private/directory' },
  isActive: true
}
const rows = [
  tree,
  other,
  { ...tree, worktreeId: 'foreign::a', hostId: 'remote' },
  { ...tree, worktreeId: 'old::b', isArchived: true },
  { ...tree, worktreeId: 'wrong::address' },
  { ...tree, worktreeId: 'missing::address', address: null },
  { ...tree, workspaceKind: 'folder-workspace', worktreeId: 'folder:example' }
]

const agent = {
  hostId: 'local',
  kind: 'chat',
  worktreeId: tree.worktreeId,
  orcaSessionId: 'PRIVATE-session-one',
  title: 'one'
}

// Use the real opaque key derivation, with generated rows and no personal history.
function journal(fn, repeat = false) {
  return fn({
    prepare: () => ({
      all: (id) =>
        (repeat ? ['one', 'one'] : ['one', 'two']).map((name, i) => ({
          sid: 'PRIVATE-session-' + name,
          handles: JSON.stringify([{ handle: { threadId: 'PRIVATE-provider-' + name } }]),
          epoch: 1,
          mid: 'PRIVATE-' + i,
          title: name,
          provider: 'codex',
          blocks: JSON.stringify([{ type: 'text', text: id === tree.worktreeId ? '演示问题' : '其他问题' }])
        }))
    })
  })
}

async function setup(t) {
  const state = { calls: [], rows, journal, agents: [agent], navigations: [] }
  async function cli(args) {
    state.calls.push(args)
    if (state.fail) throw new Error('PRIVATE')
    if (args[0] === 'status') return { app: { running: true, pid: 123 } }
    if (args[0] === 'window' && args[1] === 'focus') {
      if (!state.ignoreFocus) state.unfocused = false
      return { focused: true }
    }
    if (args[0] === 'agent' && args[1] === 'list') return { agents: state.agents }
    if (args[0] === 'window' && args[1] === 'list') {
      const workspaceKey = state.mainId || state.rows.find((w) => w.isActive)?.worktreeId
      return {
        windows: [
          {
            kind: 'main',
            live: true,
            focused: !state.unfocused,
            view: { activeWorkspace: { hostId: 'local', workspaceKey } }
          }
        ]
      }
    }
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
  const { server, url } = await startServer({
    cli,
    journal: (fn) => state.journal(fn),
    timeout: 0,
    navigate: async (target) => {
      state.navigations.push(target)
      return state.navigate ? state.navigate(target) : 'located'
    }
  })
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
  for (const path of [
    '/src/journal.mjs',
    '/serve.mjs',
    '/native-chat.mjs',
    '/OrcaChat.cs',
    '/cards',
    '/activate',
    '/review',
    '/?key=test'
  ]) {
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
  assert.equal((await send('/activate', { key: 'w', cardId: 'c', turnId: 't', pid: '42' })).status, 400)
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

test('return receipts are private, scoped to one verified click and never repeat navigation', async (t) => {
  const { state, send } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }, requestId = '7'.repeat(32)
  const headers = { 'X-Zhiwang-Request': requestId }
  assert.equal((await send('/review', { requestId })).data.result, null)
  const result = await send('/activate', data, headers)
  assert.equal(result.status, 200)
  const calls = state.calls.length
  assert.deepEqual((await send('/review', { requestId })).data, { requestId, result: result.data })
  assert.equal((await send('/review', { requestId }, { 'X-Zhiwang-Key': '0'.repeat(64) })).status, 403)
  assert.equal((await send('/review', { requestId: '2'.repeat(32) })).data.result, null)
  assert.equal((await send('/activate', data, headers)).status, 400)
  assert.equal(state.calls.length, calls)
  state.navigate = () => 'turn'
  const failed = 'a'.repeat(32)
  assert.notEqual((await send('/activate', data, { 'X-Zhiwang-Request': failed })).status, 200)
  assert.equal((await send('/review', { requestId: failed })).data.result, null)
})

test('activation selects the exact worktree, verifies its main window and confirms a specific turn', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const response = await send('/activate', { key, cardId, turnId })
  assert.equal(response.status, 200)
  assert.deepEqual(response.data, { active: true, chat: true, located: true, key, cardId, turnId })
  assert.deepEqual(
    state.calls.filter((args) => args[1] === 'activate'),
    [['worktree', 'activate', '--worktree', 'id:' + tree.worktreeId]]
  )
  assert.deepEqual(state.navigations, [
    {
      pid: 123,
      workspace: tree.worktreeId,
      open: true,
      title: 'one',
      index: 1,
      total: 1,
      text: '演示问题',
      preview: '',
      historyIds: []
    }
  ])
  assert.equal(state.calls.filter((args) => args[0] === 'window').length, 2)
  assert.deepEqual(
    state.calls.filter((args) => args[0] === 'agent'),
    Array(2).fill(['agent', 'list', '--worktree', tree.address.worktree])
  )
})

test('active tree preflight is shared within one click and discarded before navigation', async (t) => {
  const { state, send } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  state.rows = [{ ...tree, isActive: true }]
  state.calls.length = 0
  const reads = () => state.calls.filter((args) => args[0] === 'window' && args[1] === 'list').length
  let before
  state.navigate = () => {
    before = reads()
    state.mainId = other.worktreeId
    return 'located'
  }
  const result = await send('/activate', { key, cardId, turnId })
  assert.equal(before, 1)
  assert.equal(reads(), 2)
  assert.equal(result.status, 409)
  assert.match(result.data.error, /工作树已改变/)
  assert.equal(state.navigations.length, 1)
})

test('refocusing the active workspace invalidates the prefetched chat list', async (t) => {
  const { state, send } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  state.rows = [{ ...tree, isActive: true }]
  state.unfocused = true
  state.calls.length = 0
  let before
  state.navigate = () => {
    before = state.calls.map((args) => args.slice(0, 2).join(' '))
    return 'located'
  }
  const result = await send('/activate', { key, cardId, turnId })
  assert.equal(result.status, 200)
  const focus = before.indexOf('window focus')
  assert.ok(focus > before.indexOf('agent list') && before.indexOf('agent list') >= 0)
  assert.ok(before.lastIndexOf('agent list') > focus)
  assert.ok(before.lastIndexOf('window list') > focus)
})

test('a repeated prompt navigates by message id even when all visible text is identical', async (t) => {
  const { send, state } = await setup(t)
  state.journal = (fn) => journal(fn, true)
  const { key } = (await send('/worktrees')).data.worktrees[0]
  const [card] = (await send('/cards', { key })).data.cards
  assert.equal(card.turns[0].prompt, card.turns[1].prompt)
  assert.notEqual(card.turns[0].id, card.turns[1].id)
  const result = await send('/activate', { key, cardId: card.id, turnId: card.turns[1].id })
  assert.equal(result.status, 200)
  assert.equal(state.navigations[0].index, 2)
  assert.equal(state.navigations[0].total, 2)
})

test('closed chats use history identity first, then confirm the exact session before locating', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }
  state.agents = []
  state.navigate = (target) => {
    if (target.open) return 'located'
    state.agents = [{ ...agent, title: '新标签名' }]
    return 'requested'
  }
  const response = await send('/activate', data)
  assert.equal(response.status, 200)
  assert.doesNotMatch(response.text, /PRIVATE|新标签名|目录|演示问题/)
  assert.deepEqual(
    state.navigations.map((n) => [n.open, n.title, n.historyIds]),
    [
      [false, 'one', ['PRIVATE-session-one', 'PRIVATE-provider-one']],
      [true, '新标签名', []]
    ]
  )
})

test('an unconfirmed restore never opens a different session or retries the restore', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  state.agents = [
    { ...agent, hostId: 'remote' },
    { ...agent, kind: 'terminal' },
    { ...agent, worktreeId: other.worktreeId }
  ]
  state.navigate = () => 'requested'
  const response = await send('/activate', { key, cardId, turnId })
  assert.equal(response.status, 504)
  assert.match(response.data.error, /恢复/)
  assert.equal(state.navigations.length, 1)
  assert.equal(state.navigations[0].open, false)
})

test('restoration stops if the main window changes before the rail is selected', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  state.agents = []
  state.navigate = () => {
    state.agents = [agent]
    state.mainId = other.worktreeId
    return 'requested'
  }
  const result = await send('/activate', { key, cardId, turnId })
  assert.equal(result.status, 409)
  assert.match(result.data.error, /已改变/)
  assert.deepEqual(
    state.navigations.map((n) => n.open),
    [false]
  )
})

test('wrong main window, ambiguous chat, partial success, missing rail and stale replies all fail closed', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }
  state.mainId = other.worktreeId
  assert.equal((await send('/activate', data)).status, 504)
  state.mainId = tree.worktreeId
  state.agents = [agent, { ...agent, orcaSessionId: 'other' }]
  assert.equal((await send('/activate', data)).status, 409)
  assert.deepEqual(state.navigations, [])
  state.agents = [agent]
  for (const status of [
    'tab',
    'rail',
    'turn',
    'ambiguous',
    'changed',
    'PRIVATE',
    'requested',
    'unavailable'
  ]) {
    state.navigate = () => status
    const response = await send('/activate', data)
    assert.equal(response.status, 409)
    assert.doesNotMatch(response.text, /PRIVATE/)
  }
  state.navigate = () => {
    state.mainId = other.worktreeId
    return 'located'
  }
  assert.equal((await send('/activate', data)).status, 409)
  state.mainId = tree.worktreeId
  state.navigate = () => {
    state.agents = []
    return 'located'
  }
  assert.equal((await send('/activate', data)).status, 409)
  state.agents = [agent]
  state.navigate = () => {
    state.journal = () => []
    return 'located'
  }
  assert.equal((await send('/activate', data)).status, 409)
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

test('a click from another window must actually bring the main Orca window forward', async (t) => {
  const { send, state } = await setup(t)
  const { key, cardId, turnId } = await targets(send)
  const data = { key, cardId, turnId }
  state.unfocused = state.ignoreFocus = true
  assert.equal((await send('/activate', data)).status, 504)
  assert.deepEqual(state.navigations, [])
  state.ignoreFocus = false
  assert.equal((await send('/activate', data)).status, 200)
  assert.deepEqual(
    state.calls.filter((args) => args[1] === 'focus'),
    Array(2).fill(['window', 'focus', 'main'])
  )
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
