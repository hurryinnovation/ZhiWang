// Development only. Reads project/turn data through the real worker. No test edits reach plugin storage.
// With --navigate the title clicks briefly show two other Orca workspaces and restore the starting one.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createStore, transfers } from '../src/worker.mjs'
import { launch, session } from './harness.mjs'

const cli = process.env.ORCA_CLI_COMMAND
if (!cli) throw Error('Run from a local Orca terminal with ORCA_CLI_COMMAND')
const dir = fileURLToPath(new URL('../', import.meta.url))
function dev(name, data) {
  const args = ['plugin', 'dev', 'request', dir, name, '--json']
  if (data) args.push('--data', JSON.stringify(data))
  const result = JSON.parse(
    execFileSync(cli, args, {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 35000,
      maxBuffer: 8 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe']
    })
  )
  assert.equal(result.ok, true)
  return result.result.result
}
const rows = dev('projects.list')
const start = rows.spaces.find((s) => s.active)?.id
const loaded = new Map()
const seenCards = new Set(),
  seenTurns = new Set()
let live = 0,
  projects = rows.projects
for (const ws of rows.spaces) {
  let part = dev('board.load', { id: ws.id }),
    raw = part.chunk
  while (part.more) {
    part = dev('board.next', { token: part.more })
    raw += part.chunk
  }
  const { source } = JSON.parse(raw)
  assert.equal(source.mode, 'journal')
  if (!source.cards.some((c) => c.source === 'terminal')) {
    assert.equal(ws.summary.cards, source.cards.length)
    assert.equal(
      ws.summary.turns,
      source.cards.reduce((s, c) => s + c.turns.length, 0)
    )
  }
  for (const c of source.cards) {
    if (c.live) live++
    assert.ok(!seenCards.has(c.id))
    seenCards.add(c.id)
    for (const t of c.turns) {
      assert.ok(t.prompt?.length)
      assert.deepEqual(Object.keys(t).sort(), ['id', 'prompt'])
      assert.ok(!seenTurns.has(t.id))
      seenTurns.add(t.id)
    }
  }
  loaded.set(ws.id, source)
}
console.log(
  JSON.stringify({
    projects,
    workspaces: loaded.size,
    cards: seenCards.size,
    turns: seenTurns.size,
    openCards: live
  })
)
const fake = new Map(),
  pages = transfers()
const store = createStore({
  storage: { get: async (k) => fake.get(k), set: async (k, v) => fake.set(k, v) },
  panels: { post() {} }
})
const bridge = {
  frames: new Map(),
  opens: [],
  async request(caller, surface, name, data) {
    if (name === 'projects.list') return { ...rows, surface }
    if (name === 'board.load')
      return pages.start(
        { source: loaded.get(data.id), state: await store.read(data.id), camera: null },
        caller
      )
    if (name === 'board.next') return pages.take(data.token, caller)
    if (name === 'board.status') return store.status(data.id, data.token)
    if (name === 'board.save') return store.save(data)
    if (name === 'canvas.selected') return { selected: true }
    if (name === 'tasks.load') return store.readTasks(data.id)
    if (name === 'tasks.save') return store.saveTasks(data)
    if (name === 'camera.save') return { saved: true }
    if (name === 'workspace.open') {
      const c = loaded.get(data.id).cards.find((c) => c.id === data.card)
      assert.ok(c, 'invalid target id')
      const result = dev(name, data)
      if (c.source === 'chat') {
        assert.equal(data.turnId, c.turns[0].id)
        assert.ok(result.active && result.chat && result.located, 'native chat turn was not confirmed')
        assert.equal(result.key, data.id)
        assert.equal(result.cardId, c.id)
        assert.equal(result.turnId, data.turnId)
      }
      bridge.opens.push(data)
      return result
    }
    throw Error('Unexpected real request ' + name)
  }
}
const browser = await launch()
const testNav = process.argv.includes('--navigate')
const active = () => dev('projects.list').spaces.find((s) => s.active)?.id
async function assertFocus(id) {
  const end = Date.now() + 4000
  while (Date.now() < end) {
    if (active() === id) return true
    await new Promise((r) => setTimeout(r, 100))
  }
  throw Error('Orca did not select the target workspace')
}
let ui,
  navStarted = false
try {
  ui = await session(browser, bridge)
  const { p, click, read } = ui
  const potential = rows.spaces.filter((s) => s.id !== start && loaded.get(s.id).cards.length && !s.hidden)
  const destinations =
    testNav && start && potential.length ? new Set([potential[0].id, potential.at(-1).id]) : new Set()
  let rendered = 0,
    count = 0
  for (const ws of rows.spaces) {
    await click('#space')
    await click('[data-space="' + ws.id + '"]')
    await p.waitForFunction((id) => !busy && w.id === id, ws.id)
    const inventory = await read(() => ({
      cards: w.cs.length,
      turns: w.cs.reduce((s, c) => s + c.turns.length, 0),
      outputs: document.querySelectorAll('.question [data-out]').length,
      invalid: document.querySelectorAll('img, iframe, object, embed').length
    }))
    assert.equal(inventory.cards, loaded.get(ws.id).cards.length)
    assert.equal(inventory.outputs, 0)
    assert.equal(inventory.invalid, 0)
    rendered += inventory.cards
    count += inventory.turns
    if (!destinations.has(ws.id)) continue
    await ui.zoomFit()
    const c = loaded.get(ws.id).cards[0]
    const selector = '.prompt[data-open="' + c.turns[0].id + '"]'
    if (!(await p.locator(selector).count())) await click('[data-card="' + c.id + '"] [data-filter="0"]')
    // Recenter on the target through the same search action users can employ.
    await click('#search')
    await click('[data-focus="' + c.turns[0].id + '"]')
    navStarted = true
    await click(selector)
    await p.waitForFunction(() => !navigating)
    assert.equal(bridge.opens.at(-1)?.id, ws.id)
    if (c.source === 'chat') assert.equal(bridge.opens.at(-1)?.turnId, c.turns[0].id)
    assert.equal(await p.locator('dialog[open]').count(), 0)
    await assertFocus(ws.id)
  }
  assert.equal(rendered, seenCards.size)
  assert.equal(count, seenTurns.size)
  assert.equal(bridge.opens.length, destinations.size)
  if (testNav) assert.ok(bridge.opens.length > 0)
  await ui.done()
  console.log(
    JSON.stringify({
      rendered,
      turns: count,
      realTitleClicks: bridge.opens.length,
      errors: ui.errors.length,
      writesToRealStore: 0
    })
  )
} finally {
  try {
    if (navStarted && start) {
      dev('workspace.open', { id: start })
      await assertFocus(start)
      console.log('Original workspace restored')
    }
  } finally {
    await browser.close()
  }
}
