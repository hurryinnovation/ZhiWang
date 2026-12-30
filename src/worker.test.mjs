import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { mockHost, mountWorker } from 'orca/testing'
import * as main from './worker.mjs'
import { workspaceKey, sessionKey, key, promptFrom, readCards, counts, withJournal } from './journal.mjs'
import { catalog, loadSources, openTarget, recentCard, resolveSpace } from './sources.mjs'
import './model.js'

const ws = {
  id: 'project::test',
  hostId: 'local',
  name: '同名工作区',
  projectId: 'repo',
  kind: 'worktree',
  branch: 'main',
  path: '/repo'
}
const folder = {
  id: 'folder:test',
  hostId: null,
  name: ws.name,
  kind: 'folder',
  branch: null,
  path: '/folder'
}
const remote = { ...ws, id: 'foreign', hostId: 'ssh:remote' }
const id = workspaceKey(ws)
const space = { id, name: ws.name }
const hostFor = (extra = {}) => ({
  host: {
    call: async (method, params) => {
      const row = {
        'workspace.list': { workspaces: [ws, folder, remote] },
        'workspace.readContext': { workspaceId: folder.id },
        'project.list': { projects: [{ id: 'repo', name: '工程' }, remote] },
        'agents.list': { agents: [] },
        ...extra
      }[method]
      if (row === undefined) throw new Error('unexpected host call ' + method)
      return typeof row === 'function' ? row(params) : row
    }
  }
})
function seed(db) {
  db.exec(
    'CREATE TABLE journal_chat_state(session_id,workspace_id,epoch,last_activity_at);' +
      'CREATE TABLE agent_session_records(session_id,record_json);' +
      'CREATE TABLE agent_session_tabs(tab_id,session_id);' +
      'CREATE TABLE journal_items(session_id,epoch,item_id,ordinal,kind,message_role,root,hidden,subagent_row,payload_json);'
  )
  function thread(sid, w, live = false) {
    db.prepare('INSERT INTO journal_chat_state VALUES(?,?,2,9)').run(sid, w.id)
    const data = {
      provider: 'codex',
      location: { executionHostId: w.hostId || 'local', workspaceId: w.id },
      conversationName: '同名会话',
      options: { private: 'DO_NOT_COPY' }
    }
    db.prepare('INSERT INTO agent_session_records VALUES(?,?)').run(sid, JSON.stringify(data))
    if (live) db.prepare("INSERT INTO agent_session_tabs VALUES('tab',?)").run(sid)
  }
  thread('s1', ws, true)
  thread('s2', ws)
  thread('s3', folder)
  thread('s4', remote)
  thread('empty', ws)
  const insert = db.prepare('INSERT INTO journal_items VALUES(?,?,?,?,?,?,?,?,?,?)')
  let i = 0
  function msg(
    sid,
    ordinal,
    text,
    role = 'user',
    hidden = 0,
    root = 1,
    sub = 0,
    epoch = 2,
    kind = 'message'
  ) {
    insert.run(
      sid,
      epoch,
      'id' + i++,
      ordinal,
      kind,
      role,
      root,
      hidden,
      sub,
      JSON.stringify({ body: { blocks: [{ type: 'text', text }] } })
    )
  }
  msg('s1', 9, '第二轮')
  msg('s1', 1, '第一轮')
  msg('s1', 2, 'assistant', 'assistant')
  msg('s1', 3, 'hidden', 'user', 1)
  msg('s1', 4, 'sub', 'user', 0, 1, 1)
  msg('s1', 5, 'old', 'user', 0, 1, 0, 1)
  msg('s1', 6, 'inner', 'user', 0, 0)
  msg('s1', 7, 'tool', 'user', 0, 1, 0, 2, 'tool')
  msg('s2', 1, '第一轮')
  msg('s3', 1, '工作区二')
  msg('s4', 1, '远端')
  for (let j = 0; j < 120; j++) msg('s2', j + 2, '重复')
}
test('journal counts match detail, only current local user messages, including closed and long chats', () => {
  const db = new DatabaseSync(':memory:')
  try {
    seed(db)
    const c = counts(db, [ws.id, folder.id, remote.id])
    assert.equal(c.size, 2)
    assert.deepEqual(c.get(ws.id), { cards: 2, turns: 123 })
    assert.deepEqual(c.get(folder.id), { cards: 1, turns: 1 })
    const cards = readCards(db, ws)
    assert.deepEqual(
      cards[0].turns.map((x) => x.prompt),
      ['第一轮', '第二轮']
    )
    assert.equal(cards[0].live, true)
    assert.equal(cards[1].live, false)
    assert.equal(cards[1].turns.length, 121)
    assert.equal(new Set(cards.flatMap((c) => c.turns.map((t) => t.id))).size, 123)
    assert.notEqual(cards[0].id, cards[1].id)
    assert(!JSON.stringify(cards).includes('DO_NOT_COPY'))
    assert.deepEqual(readCards(db, ws), cards)
    assert.deepEqual(readCards(db, remote), [])
    assert.equal(readCards(db, folder)[0].turns[0].prompt, '工作区二')
    assert.deepEqual(readCards(db, { id: "' OR 1=1 --" }), [])
    assert.deepEqual(counts(db, []), new Map())
  } finally {
    db.close()
  }
})
test('file adapter enforces SQLite read only and always closes the file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zhiwang-'))
  const file = join(dir, 'fixture.db')
  try {
    const db = new DatabaseSync(file)
    seed(db)
    db.close()
    assert.equal(await withJournal((db) => readCards(db, ws).length, file), 2)
    await assert.rejects(
      withJournal((db) => db.exec('CREATE TABLE should_fail(x)'), file),
      /readonly|read.only/i
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
test('attachment labels omit bytes and trim unsupported blocks', () => {
  assert.equal(
    promptFrom([
      { type: 'text', text: '看图' },
      { type: 'image-ref', bytes: 'private' },
      { type: 'file-ref' }
    ]),
    '看图\n〔图片〕\n〔文件〕'
  )
  assert.equal(promptFrom([]), '〔附件消息〕')
  assert.equal(key('c', 'a', 'b'), key('c', 'a', 'b'))
})
test('same-named workspaces use independent stable ids and current selection, reject unknown and remote ids', async () => {
  const host = hostFor(),
    result = await catalog(host, async () => new Map())
  assert.equal(result.spaces.length, 2)
  assert.equal(result.projects, 1)
  assert.equal(result.remote, 1)
  assert.equal(result.spaces[0].active, false)
  assert.equal(result.spaces[1].active, true)
  assert.equal(result.spaces[0].label, '工程 / 同名工作区')
  assert.notEqual(result.spaces[0].id, result.spaces[1].id)
  assert.equal(await resolveSpace(host, id), ws)
  await assert.rejects(resolveSpace(host, 'untrusted'))
  await assert.rejects(resolveSpace(host, workspaceKey(remote)))
})
test('journal normally needs no subprocess, CLI fallback has stable user-only rows and reports truncation', async () => {
  const host = hostFor(),
    agent = { worktreeId: ws.id, orcaSessionId: 'ss', kind: 'chat', agent: 'codex', hostId: 'local' }
  const result = {
    limited: true,
    entries: [
      { kind: 'message', role: 'user', text: 'Q' },
      { kind: 'tool', role: 'user', text: 'TOOL' },
      { kind: 'message', role: 'assistant', text: 'A' },
      { kind: 'message', role: 'user', text: 'Q' }
    ]
  }
  let calls = []
  const cli = async (args) => {
    calls.push(args)
    return args[1] === 'list'
      ? { agents: [agent, { ...agent, worktreeId: folder.id }, { ...agent, orcaSessionId: '--other' }] }
      : result
  }
  const first = await loadSources(host, ws, async () => [], cli)
  assert.equal(first.mode, 'journal')
  assert.deepEqual(calls, [])
  const source = await loadSources(
    host,
    ws,
    async () => {
      throw Error()
    },
    cli
  )
  assert.equal(source.mode, 'recent')
  assert.equal(source.issues.length, 2)
  assert.deepEqual(calls, [
    ['agent', 'list'],
    ['agent', 'read', 'ss', '--limit', '100']
  ])
  const c = source.cards[0]
  assert.equal(c.id, sessionKey(id, 'ss'))
  assert.equal(c.turns.length, 2)
  assert.deepEqual(
    c.turns.map((t) => t.prompt),
    ['Q', 'Q']
  )
  assert.notEqual(c.turns[0].id, c.turns[1].id)
  assert.deepEqual(recentCard(ws, agent, result), c)
  await assert.rejects(
    loadSources(
      host,
      ws,
      async () => {
        throw Error()
      },
      async () => {
        throw Error()
      }
    )
  )
})
const tree = { hostId: 'local', workspaceKind: 'git', isArchived: false, worktreeId: ws.id }
const activated = { activated: true, worktreeId: ws.id }
test('native navigation and terminal focus never use names, paths or unrelated tabs', async () => {
  const calls = []
  const host = hostFor({
    'agents.list': { agents: [{ terminalId: 't1' }] },
    'workspace.open': (p) => {
      calls.push(p)
      return { opened: true }
    },
    'terminal.focus': (p) => {
      calls.push(p)
      return { focused: true }
    }
  })
  const agent = { kind: 'terminal', orcaSessionId: 's', terminalId: 't1', worktreeId: ws.id }
  const cli = async (args) => {
    calls.push(args)
    if (args[0] === 'agent') return { agents: [agent] }
    if (args[1] === 'activate') return activated
    return { worktrees: [{ ...tree, isActive: true }] }
  }
  assert.deepEqual(await openTarget(host, ws, sessionKey(id, 's'), cli), { opened: true, terminal: true })
  assert.deepEqual(await openTarget(host, folder, sessionKey(id, 's'), cli), {
    opened: true,
    terminal: false
  })
  assert.deepEqual(calls, [
    ['agent', 'list'],
    ['worktree', 'ps'],
    ['worktree', 'activate', '--worktree', 'id:' + ws.id],
    ['worktree', 'ps'],
    { terminalId: 't1' },
    ['agent', 'list'],
    { workspaceId: folder.id }
  ])
  await assert.rejects(openTarget(hostFor({ 'workspace.open': { opened: false } }), folder))
})
test('activation resolves truncated results and waits until the requested tree is active', async () => {
  const other = { ...tree, worktreeId: 'other', isActive: true }
  const replies = [
    { truncated: true, totalCount: 2, worktrees: [other] },
    { worktrees: [other, tree] },
    activated,
    { worktrees: [other, { ...tree, isActive: false }] },
    { worktrees: [{ ...tree, isActive: true }] }
  ]
  const calls = []
  const cli = async (args) => {
    calls.push(args)
    return replies.shift()
  }
  assert.deepEqual(await openTarget(hostFor(), ws, '--untrusted-card-id', cli), {
    opened: true,
    terminal: false
  })
  assert.deepEqual(calls, [
    ['worktree', 'ps'],
    ['worktree', 'ps', '--limit', '2'],
    ['worktree', 'activate', '--worktree', 'id:' + ws.id],
    ['worktree', 'ps'],
    ['worktree', 'ps']
  ])
})
test('navigation refuses foreign, stale or inactive targets and never trusts dispatch alone', async () => {
  const calls = []
  const cli = async (args) => {
    calls.push(args)
    return {
      worktrees: [
        { ...tree, hostId: 'ssh:remote' },
        { ...tree, isArchived: true },
        { ...tree, workspaceKind: 'folder' },
        { ...tree, worktreeId: 'other' }
      ]
    }
  }
  await assert.rejects(openTarget(hostFor(), remote, null, cli), /无法打开/)
  await assert.rejects(openTarget(hostFor(), ws, null, cli), /找不到/)
  assert.deepEqual(calls, [['worktree', 'ps']])
  const incomplete = async () => ({ truncated: true, totalCount: 2, worktrees: [tree] })
  await assert.rejects(openTarget(hostFor(), ws, null, incomplete, 0), /列表不完整/)
  const respond = (ack) => async (args) =>
    args[1] === 'activate' ? ack : { worktrees: [{ ...tree, isActive: false }] }
  for (const ack of [
    { ...activated, worktreeId: 'other' },
    { ...activated, activated: false }
  ])
    await assert.rejects(openTarget(hostFor(), ws, null, respond(ack), 0), /未接受/)
  await assert.rejects(openTarget(hostFor(), ws, null, respond(activated), 0), /未确认/)
})
test('host-only workspaces must match the active context after workspace.open', async () => {
  const unavailable = async () => {
    throw Error('orca_cli_unavailable')
  }
  const results = { 'workspace.open': { opened: true } }
  await assert.rejects(openTarget(hostFor(results), ws, null, unavailable, 0), /未确认/)
  const host = hostFor({ ...results, 'workspace.readContext': { workspaceId: ws.id } })
  assert.deepEqual(await openTarget(host, ws, null, unavailable, 0), { opened: true, terminal: false })
  await assert.rejects(openTarget(host, folder, null, unavailable, 0), /未确认/)
})
test('a blank Codex Chat after activation cannot satisfy a history turn request', async () => {
  const sid = 'synthetic-session-01'
  const card = sessionKey(id, sid)
  const turnId = key('t', card, 1, 'item-4')
  const request = { id, card, turnId }
  const journal = (fn) =>
    fn({
      prepare: () => ({
        all: () =>
          Array.from({ length: 38 }, (_, i) => ({
            sid,
            title: '测试历史',
            mid: 'item-' + (i + 1),
            epoch: 1,
            blocks: '[{"type":"text","text":"相同文字"}]'
          }))
      })
    })
  const row = { ...tree, address: { environment: 'local', worktree: 'id:' + ws.id }, isActive: false }
  const agents = []
  async function cli([cmd, op]) {
    if (op === 'ps') return { worktrees: [row] }
    if (op === 'activate') {
      row.isActive = true
      return activated
    }
    if (cmd === 'window')
      return {
        windows: [
          {
            kind: 'main',
            live: true,
            focused: true,
            view: { activeWorkspace: { hostId: 'local', workspaceKey: ws.id } }
          }
        ]
      }
    if (cmd === 'status') return { app: { running: true, pid: 11 } }
    if (cmd === 'agent') return { agents }
    throw new Error('unexpected command')
  }
  const calls = []
  let restore = false
  const host = hostFor({ 'workspace.list': { workspaces: [{ ...ws, kind: 'folder' }, folder] } })
  const open = main.createWorkspaceOpener(host, {
    cli,
    journal,
    platform: 'win32',
    timeout: 0,
    navigate: async (target) => {
      calls.push([target.open, target.index, target.total])
      if (target.open) return 'located'
      if (restore)
        agents.push({
          kind: 'chat',
          hostId: 'local',
          worktreeId: ws.id,
          orcaSessionId: sid,
          title: target.title
        })
      return 'requested'
    }
  })
  assert.equal((await open({ ...request, id: workspaceKey(folder) })).opened, false)
  assert.equal((await open({ ...request, turnId: 'stale' })).opened, false)
  assert.equal(row.isActive, false)
  const blank = await open(request)
  assert.equal(blank.opened, false)
  assert.match(blank.error, /恢复/)
  assert.deepEqual(calls, [[false, 4, 38]])
  restore = true
  assert.deepEqual(await open(request), {
    opened: true,
    terminal: false,
    active: true,
    key: id,
    chat: true,
    cardId: card,
    located: true,
    turnId
  })
  assert.deepEqual(calls, [
    [false, 4, 38],
    [false, 4, 38],
    [true, 4, 38]
  ])
})

test('active chat queries run together and verify the live window again after locating', async () => {
  const sid = 'synthetic-session-02'
  const card = sessionKey(id, sid)
  const row = { ...tree, address: { environment: 'local', worktree: 'id:' + ws.id }, isActive: true }
  const chat = { kind: 'chat', hostId: 'local', worktreeId: ws.id, orcaSessionId: sid, title: '样例' }
  let active = ws.id,
    reading = 0,
    peak = 0,
    windowReads = 0,
    navigations = 0
  async function cli([cmd, op]) {
    peak = Math.max(peak, ++reading)
    await Promise.resolve()
    reading--
    if (op === 'ps') return { worktrees: [row] }
    if (cmd === 'status') return { app: { running: true, pid: 123 } }
    if (cmd === 'agent') return { agents: [chat] }
    if (cmd === 'window' && op === 'list') {
      windowReads++
      const view = { activeWorkspace: { hostId: 'local', workspaceKey: active } }
      return { windows: [{ kind: 'main', live: true, focused: true, view }] }
    }
    throw new Error('unexpected action')
  }
  const messages = [
    { sid, title: chat.title, mid: 'one', epoch: 1, blocks: '[{"type":"text","text":"测试"}]' }
  ]
  const open = main.createWorkspaceOpener(hostFor(), {
    cli,
    platform: 'win32',
    journal: (fn) => fn({ prepare: () => ({ all: () => messages }) }),
    navigate: () => {
      navigations++
      active = folder.id
      return 'located'
    }
  })
  const reply = await open({ id, card, turnId: key('t', card, 1, 'one') })
  assert.equal(peak, 4)
  assert.equal(windowReads, 2)
  assert.equal(navigations, 1)
  assert.equal(reply.opened, false)
  assert.match(reply.error, /工作树已改变/)
})

test('Orca mock host dispatches real handlers and scopes storage to the plugin', async () => {
  const host = mockHost({
    results: {
      'workspace.list': { workspaces: [ws, folder], truncated: false },
      'workspace.open': { opened: true },
      'workspace.readContext': {
        workspaceId: folder.id,
        displayName: folder.name,
        branch: '',
        terminals: []
      },
      'agents.list': { agents: [] }
    }
  })
  const worker = await mountWorker(main, { host })
  try {
    assert.deepEqual(await worker.request('workspace.open', { id: workspaceKey(folder), card: 'c' }), {
      opened: true,
      terminal: false
    })
    assert.equal(host.calls.find((call) => call.method === 'workspace.open').params.workspaceId, folder.id)
    const content = JSON.stringify({ schema: 1, id, cards: [], e: [], units: [] })
    const res = await worker.request('board.save', { id, rev: 0, content, writer: 'panel' })
    assert.deepEqual(res, { rev: 1 })
    assert.equal(host.data().storage['canvas.v1.' + id].content, content)
    assert.deepEqual(worker.posts, [{ event: 'board.changed', payload: { id, rev: 1, writer: 'panel' } }])
    const rows = [{ text: '准备任务', done: false }]
    assert.deepEqual(await worker.request('tasks.load', { id }), { rev: 0, rows: [] })
    assert.deepEqual(await worker.request('tasks.save', { id, rev: 0, rows, writer: 'right' }), { rev: 1 })
    assert.deepEqual(host.data().storage['tasks.v1.' + id], { rev: 1, rows })
    assert.deepEqual(worker.posts.at(-1), {
      event: 'tasks.changed',
      payload: { id, rev: 1, writer: 'right' }
    })
    assert.deepEqual(host.data().storage['canvas.v1.' + id], { rev: 1, content })
    assert.deepEqual(worker.refusals, [])
  } finally {
    await worker.deactivate()
  }
})
test('task revisions reject stale edits and corrupt records, isolating workspaces and the canvas', async () => {
  const db = new Map(),
    posts = []
  const api = {
    storage: { get: async (key) => db.get(key), set: async (key, data) => db.set(key, data) },
    panels: { post: (...message) => posts.push(message) }
  }
  const store = main.createStore(api),
    other = workspaceKey(folder)
  const item = { id, rev: 0, rows: [{ text: '独立清单', done: true }], writer: 'a' }
  const [a, b] = await Promise.all([store.saveTasks(item), store.saveTasks({ ...item, writer: 'b' })])
  assert.deepEqual(a, { rev: 1 })
  assert.deepEqual(b, { rev: 1, conflict: true })
  assert.equal(posts.length, 1)
  assert.deepEqual(await store.readTasks(other), { rev: 0, rows: [] })
  assert.deepEqual(await store.read(id), { rev: 0, content: null })
  for (const rows of [
    [{ text: ' ', done: false }],
    [{ text: 'x'.repeat(121), done: false }],
    [{ text: 'x', done: 'false' }],
    null
  ])
    await assert.rejects(store.saveTasks({ ...item, rev: 1, rows }), { code: 'invalid_params' })
  assert.deepEqual(await store.readTasks(id), { rev: 1, rows: item.rows })
  db.set('tasks.v1.' + id, { rev: 1, rows: [null] })
  await assert.rejects(store.saveTasks({ ...item, rev: 1 }), { code: 'invalid_params' })
  assert.equal(posts.length, 1)
})
test('task trees retain nested dates and fold state, reject bad descendants and read flat v1 rows', async () => {
  const db = new Map()
  const store = main.createStore({
    storage: { get: async (k) => db.get(k), set: async (k, v) => db.set(k, v) },
    panels: { post() {} }
  })
  const key = 'tasks.v1.' + id
  const old = { text: '旧任务', done: true }
  db.set(key, { rev: 4, rows: [old] })
  const { rev, rows } = await store.readTasks(id)
  assert.deepEqual(rows, [old])
  const child = { text: '复核', done: false, due: '2028-02-29' }
  const parent = { text: '初稿', done: false, due: '2027-12-31', collapsed: true, children: [child] }
  const draft = {
    id,
    rev,
    rows: [old, { ...parent, done: true, number: '2.', impact: [1] }],
    writer: 'panel'
  }
  assert.deepEqual(await store.saveTasks(draft), { rev: 5 })
  const expected = { rev: 5, rows: [old, parent] }
  assert.deepEqual(await store.readTasks(id), expected)
  assert.deepEqual(db.get(key), expected)
  for (const bad of [
    { due: '2027-02-29' },
    { due: '2028-02-30' },
    { due: 0 },
    { due: 'bad' },
    { collapsed: 'true' },
    { children: {} },
    { children: [null] }
  ]) {
    await assert.rejects(
      store.saveTasks({ ...draft, rev: 5, rows: [{ ...parent, children: [{ ...child, ...bad }] }] }),
      { code: 'invalid_params' }
    )
  }
  assert.deepEqual(await store.readTasks(id), expected)
})
test('concurrent writers cannot lose an update, stale and malformed values are refused', async () => {
  const entries = new Map()
  const api = {
    storage: { get: async (k) => entries.get(k), set: async (k, v) => entries.set(k, v) },
    panels: { post() {} }
  }
  const store = main.createStore(api)
  const content = JSON.stringify({ schema: 1, id, cards: [], units: [], e: [] })
  const write = { id, rev: 0, content, writer: 'a' }
  const [one, two] = await Promise.all([store.save(write), store.save({ ...write, writer: 'b' })])
  assert.deepEqual(one, { rev: 1 })
  assert.deepEqual(two, { conflict: true, rev: 1 })
  assert.deepEqual(await store.read(id), { rev: 1, content })
  assert.deepEqual(await store.read(workspaceKey(folder)), { rev: 0, content: null })
  assert.throws(() => store.save({ ...write, content: '{}' }))
  assert.throws(() => store.save({ ...write, id: '../filename' }))
  assert.equal((await store.save({ ...write, rev: 1 })).rev, 2)
})
test('only the verified native target can commit a read after its editor has gone', async () => {
  let state
  const posted = []
  const store = main.createStore({
    storage: {
      get: async () => state,
      set: async (_, v) => {
        state = v
      }
    },
    panels: { post: (event, data) => posted.push([event, data.rev]) }
  })
  const card = 'card1',
    turnId = 'turn1',
    writer = 'editor'
  const source = {
    cards: [{ id: card, name: '会话', source: 'chat', turns: [{ id: turnId, prompt: '仅本地' }] }]
  }
  const board = ZhiwangModel.restore(space, source)
  const content = ZhiwangModel.serialize(board)
  await store.save({ id, rev: 0, content, writer })
  const token = 'review-click'
  const request = { id, card, turnId, review: { rev: 1, writer, token } }
  const ok = { opened: true, active: true, chat: true, located: true, key: id, cardId: card, turnId }
  for (const prop of Object.keys(ok)) {
    await store.open(request, async () => ({ ...ok, [prop]: false }))
    assert.deepEqual(state, { rev: 1, content })
    assert.deepEqual(await store.status(id, token), { rev: 1 })
  }
  const result = await store.open(request, async () => {
    board.cs[0].x = 55
    await store.save({ id, rev: 1, content: ZhiwangModel.serialize(board), writer })
    return ok
  })
  assert.equal(result.review.rev, 3)
  assert.deepEqual(await store.status(id, token), { rev: 3, receipt: { token, result } })
  assert.deepEqual(await store.status(id, 'different-click'), { rev: 3 })
  assert.deepEqual(await store.status(workspaceKey(folder), token), { rev: 3 })
  const stored = JSON.parse(state.content).cards[0]
  assert.equal(stored.x, 55)
  assert.deepEqual(stored.turns, [{ id: turnId, read: true, ignored: false, notes: [] }])
  assert.ok(!state.content.includes('仅本地'))
  assert.deepEqual(
    posted.map(([event, rev]) => event + rev),
    ['board.changed1', 'board.changed2', 'board.changed3']
  )
  await store.save({ id, rev: 3, content, writer })
  assert.deepEqual(await store.status(id, token), { rev: 4 })
  request.review.rev = 4
  const cancelled = await store.open(request, async () => {
    await store.save({ id, rev: 4, content, writer, cancelReview: true })
    return ok
  })
  assert.equal(cancelled.review.cancelled, true)
  assert.deepEqual(state, { rev: 5, content })
  request.review.rev = 5
  const stale = await store.open(request, async () => {
    await store.save({ id, rev: 5, content, writer: 'other' })
    return ok
  })
  assert.deepEqual(stale.review, { conflict: true, rev: 6 })
  assert.deepEqual(state, { rev: 6, content })
  assert.deepEqual(await store.status(id, token), { rev: 6 })
})
test('large board pages reconstruct every character and reject cross-frame reads', () => {
  const pages = main.transfers(),
    payload = { s: '编织🌱'.repeat(150000) }
  let page = pages.start(payload, 'a'),
    full = page.chunk
  assert.ok(page.more)
  assert.throws(() => pages.take(page.more, 'b'))
  while (page.more) {
    page = pages.take(page.more, 'a')
    full += page.chunk
  }
  assert.deepEqual(JSON.parse(full), payload)
})
