import { test } from 'node:test'
import assert from 'node:assert/strict'
import './model.js'
const { restore, serialize, hideCard, unhide, markLocated } = globalThis.ZhiwangModel
const ws = { id: 'w1', name: '工作区一' },
  alt = { id: 'w2', name: '工作区二' }
const contents = () => ({
  cards: [
    {
      id: 'c1',
      name: '原始标题',
      source: 'chat',
      model: 'Codex',
      turns: [
        { id: 't1', prompt: '敏感原文一' },
        { id: 't2', prompt: '敏感原文二' }
      ]
    },
    {
      id: 'c2',
      name: '另一个标题',
      source: 'chat',
      model: 'Claude',
      turns: [{ id: 't3', prompt: '敏感原文三' }]
    }
  ]
})
function personal() {
  const w = restore(ws, contents())
  const t = w.cs[0].turns[0]
  t.read = true
  t.notes.push({ id: 'n1', text: '我的批注' })
  w.e.push({ a: 'n1', b: 't3' })
  w.cs[0].x = 100
  w.cs[0].y = -220
  w.cs[0].alias = '我的别名'
  return w
}
test('private overlay excludes imported titles and text, keeps stable ids, manual positions and aliases', () => {
  const w = personal()
  const stored = serialize(w)
  for (const pattern of ['原始标题', '另一个标题', '敏感原文', 'Codex', 'Claude'])
    assert.ok(!stored.includes(pattern))
  const source = contents()
  source.cards[0].turns.reverse()
  source.cards.reverse()
  const board = restore(ws, source, stored)
  assert.equal(board.cs[0].name, '我的别名')
  assert.equal(board.cs[0].turns[1].notes[0].text, '我的批注')
  assert.equal(board.cs[0].turns[0].read, false)
  assert.deepEqual(board.e, [{ a: 'n1', b: 't3' }])
  assert.equal(board.cs[0].x, 100)
  assert.equal(board.cs[0].y, -220)
  assert.throws(() => restore(alt, source, stored))
})
test('legacy annotated turns stay read even after their last note is removed', () => {
  const overlay = JSON.parse(serialize(personal()))
  overlay.cards[0].turns[0].read = false
  const w = restore(ws, contents(), JSON.stringify(overlay))
  const turn = w.cs[0].turns[0]
  assert.ok(turn.read)
  turn.notes.length = 0
  assert.ok(restore(ws, contents(), serialize(w)).cs[0].turns[0].read)
})
test('located sparse turns reveal only their collapsed ancestors and retain ignored state and links', () => {
  const w = personal()
  w.cs[0].turns[1].ignored = true
  for (const c of w.cs) c.show = [0, 2]
  w.units = [
    { id: 'inner', members: ['c1'] },
    { id: 'outer', members: ['inner', 'c2'] }
  ].map((g) => ({ ...g, x: 1, y: 2, name: '测试', show: [0], controls: { 1: false } }))
  const original = serialize(w)
  const changed = markLocated(original, ws.id, 'c1', 't2')
  const next = restore(ws, contents(), changed)
  assert.equal(next.cs[0].turns[1].read, true)
  assert.equal(next.cs[0].turns[1].ignored, true)
  assert.deepEqual(next.cs[1].show, [0, 2])
  assert.deepEqual(next.cs[0].show, [0, 2, 1])
  assert.deepEqual(next.e, w.e)
  for (const g of next.units) {
    assert.deepEqual(g.show, [0, 1])
    assert.deepEqual(g.controls, { 1: false })
  }
  assert.ok(!changed.includes('敏感原文'))
  assert.equal(markLocated(changed, ws.id, 'c1', 't2'), null)
  assert.equal(markLocated(original, ws.id, 'c1', 't1'), null)
  assert.equal(markLocated(original, ws.id, 'other', 't2'), null)
  assert.throws(() => markLocated(original, alt.id, 'c1', 't2'))
})
test('missing native session temporarily parks units and edges, restored with all metadata', () => {
  const w = personal()
  const unit = {
    id: 'u1',
    name: '检查组',
    icon: 'emoji:🎨',
    memo: '一次评审',
    members: ['c1', 'c2'],
    x: 37,
    y: 91,
    home: { x: 27, y: 45 },
    expanded: true,
    places: { c1: { x: 50, y: 121 }, c2: { x: 420, y: 200 } }
  }
  w.units.push(unit)
  const src = contents()
  src.cards.shift()
  const partial = restore(ws, src, serialize(w))
  assert.equal(partial.units.length, 0)
  assert.equal(partial.waiting.length, 1)
  assert.equal(partial.e.length, 0)
  assert.equal(partial.parked.length, 1)
  assert.equal(partial.absent.length, 1)
  const next = restore(ws, contents(), serialize(partial))
  assert.deepEqual(next.units, [unit])
  assert.deepEqual(next.e, w.e)
  assert.equal(next.cs.find((c) => c.id === 'c1').turns[0].notes[0].text, '我的批注')
  assert.equal(hideCard(next, next.cs[0]), false)
})
test('a changed journal window never assigns notes to a different prompt or drops the earlier notes', () => {
  const w = personal(),
    src = contents()
  src.cards[0].turns[0].id = 't4'
  const partial = restore(ws, src, serialize(w))
  assert.equal(partial.cs[0].turns[0].notes.length, 0)
  assert.equal(partial.cs[0].missing.length, 1)
  const restored = restore(ws, contents(), serialize(partial))
  assert.equal(restored.cs[0].turns[0].notes[0].text, '我的批注')
  assert.deepEqual(restored.e, w.e)
})
test('hiding and restoring the two ends of an edge works in either order', () => {
  const w = personal()
  assert.equal(hideCard(w, w.cs[1]), true)
  assert.equal(hideCard(w, w.cs[0]), true)
  const stashed = restore(ws, contents(), serialize(w))
  assert.equal(stashed.parked.length, 1)
  assert.equal(stashed.cs.length, 0)
  unhide(stashed, 'c2')
  assert.equal(stashed.e.length, 0)
  unhide(stashed, 'c1')
  assert.deepEqual(stashed.e, [{ a: 'n1', b: 't3' }])
  assert.equal(stashed.parked.length, 0)
})
test('invalid saved data is rejected instead of replacing a canvas with a blank snapshot', () => {
  const m = JSON.parse(serialize(personal()))
  for (const bad of [
    '{',
    JSON.stringify({ ...m, schema: 2 }),
    JSON.stringify({ ...m, units: [{ id: 'u1' }] })
  ]) {
    assert.throws(() => restore(ws, contents(), bad))
  }
  m.cards[0].id = '"><script>'
  assert.throws(() => restore(ws, contents(), JSON.stringify(m)))
})

function unit(id, ...members) {
  return { id, name: id, x: 20, y: -40, members }
}

test('ignoring unread turns persists independently from read status, even when the prompt leaves the journal window', () => {
  const w = restore(ws, contents())
  const c = w.cs[0]
  assert.equal(c.hideIgnored, false)
  assert.equal(c.turns[0].ignored, false)
  c.hideIgnored = true
  c.show = []
  c.turns[0].ignored = true
  const stored = serialize(w)
  assert.deepEqual(JSON.parse(stored).cards[0].turns, [{ id: 't1', read: false, ignored: true, notes: [] }])
  const short = contents()
  short.cards[0].turns.shift()
  const partial = restore(ws, short, stored)
  assert.equal(partial.cs[0].turns[0].ignored, false)
  const restored = restore(ws, contents(), serialize(partial))
  assert.equal(restored.cs[0].hideIgnored, true)
  assert.deepEqual(restored.cs[0].show, [])
  assert.equal(restored.cs[0].turns[0].ignored, true)
  assert.equal(restored.cs[0].turns[0].read, false)
  restored.cs[0].turns[0].ignored = false
  assert.deepEqual(JSON.parse(serialize(restored)).cards[0].turns, [])
})

test('1.0.0 notes migrate only wired outputs, including parked wires, while explicit review decisions survive', () => {
  const saved = JSON.parse(serialize(personal()))
  const t = saved.cards[0].turns[0]
  delete saved.cards[0].hideIgnored
  delete t.ignored
  t.notes.push({ id: 'n2', text: '未处理' }, { id: 'n3', text: '已确认', approved: true })
  const partial = restore(ws, { cards: [] }, JSON.stringify(saved))
  assert.equal(partial.parked.length, 1)
  const board = restore(ws, contents(), serialize(partial))
  const turn = board.cs[0].turns[0]
  assert.deepEqual(
    turn.notes.map((n) => n.approved),
    [true, false, true]
  )
  assert.equal(turn.ignored, false)
  assert.equal(board.cs[0].hideIgnored, false)
  turn.notes[0].approved = false
  turn.ignored = true
  assert.equal(hideCard(board, board.cs[0]), true)
  const next = restore(ws, contents(), serialize(board))
  const restored = unhide(next, 'c1').turns[0]
  assert.equal(restored.ignored, true)
  assert.deepEqual(
    restored.notes.map((n) => n.approved),
    [false, false, true]
  )
  assert.deepEqual(next.e, saved.e)
})

test('nested units retain partial positions, per-level filters and previous layout across a missing session', () => {
  const w = personal()
  const root = {
    ...unit('root', 'branch', 'sibling'),
    color: 7,
    show: [1, 2],
    hideIgnored: true,
    controls: { 0: false, hideIgnored: true },
    places: { branch: { x: -40, y: 10 } }
  }
  const branch = { ...unit('branch', 'child'), show: [0], controls: { 1: false }, expanded: true }
  const child = { ...unit('child', 'c1'), color: 4, hideIgnored: false }
  const sibling = unit('sibling', 'c2')
  w.units = [root, sibling, child, branch]
  w.previous = { cam: { x: 8, y: 24, z: 1.2 }, positions: { root: { x: 100, y: 200 } } }
  w.anchor = root.id
  const board = restore(ws, contents(), serialize(w))
  assert.deepEqual(board.units, w.units)
  assert.equal(hideCard(board, board.cs[0]), false)
  const src = contents()
  src.cards.shift()
  const partial = restore(ws, src, serialize(board))
  assert.deepEqual(partial.units, [sibling])
  assert.deepEqual(partial.waiting, [root, child, branch])
  assert.deepEqual(partial.parked, w.e)
  const next = restore(ws, contents(), serialize(partial))
  assert.deepEqual(next.waiting, [])
  assert.deepEqual(next.units, [sibling, root, child, branch])
  assert.deepEqual(next.previous, w.previous)
  assert.equal(next.anchor, root.id)
  assert.deepEqual(next.e, w.e)
  assert.equal(serialize(restore(ws, contents(), serialize(next))), serialize(next))
})

test('regrouping a visible member of a parked unit supersedes only that membership', () => {
  const w = personal()
  w.units = [
    { ...unit('root', 'c1', 'sibling'), places: { sibling: { x: 10, y: -20 }, c1: { x: 0, y: 0 } } },
    unit('sibling', 'c2')
  ]
  const src = contents()
  src.cards.shift()
  const partial = restore(ws, src, serialize(w))
  partial.units.push(unit('new', 'sibling'))
  const next = restore(ws, contents(), serialize(partial))
  assert.deepEqual(partial.waiting, [w.units[0]])
  assert.deepEqual(next.units, [...partial.units, { ...unit('root', 'c1'), places: { c1: { x: 0, y: 0 } } }])
})

test('unhiding the last missing member restores its parent units and wires immediately', () => {
  const w = personal()
  w.units = [unit('root', 'inner'), unit('inner', 'c1', 'c2')]
  const src = contents()
  src.cards.shift()
  const partial = restore(ws, src, serialize(w))
  assert.equal(hideCard(partial, partial.cs[0]), true)
  const board = restore(ws, contents(), serialize(partial))
  assert.deepEqual(board.waiting, w.units)
  assert.equal(unhide(board, 'c2').id, 'c2')
  assert.deepEqual(board.units, w.units)
  assert.deepEqual(board.waiting, [])
  assert.deepEqual(board.e, w.e)
})

test('local drafts keep their own prompts and review state without copying imported prompts', () => {
  const w = personal()
  const draft = {
    id: 'draft',
    name: '本地会话',
    local: true,
    color: 3,
    x: 0,
    y: 50,
    show: [0, 1, 2],
    turns: [{ id: 'dt', prompt: '本地内容', read: false, ignored: true, notes: [] }]
  }
  w.cs.push(draft)
  w.units = [unit('root', 'draft', 'c1')]
  const saved = serialize(w)
  assert.ok(!saved.includes('敏感原文'))
  const next = restore(ws, contents(), saved)
  assert.deepEqual(next.cs.find((c) => c.id === draft.id).turns, draft.turns)
  assert.deepEqual(next.units, w.units)
})

test('invalid unit graphs and out-of-range UI state are rejected before writing or restoring', () => {
  const w = personal()
  const saved = JSON.parse(serialize(w))
  for (const units of [
    [unit('a')],
    [unit('a', 'missing')],
    [unit('a', 'n1')],
    [unit('a', 'a')],
    [unit('a', 'b'), unit('b', 'c1', 'a')],
    [unit('a', 'c1', 'c1')],
    [unit('a', 'c1'), unit('b', 'c1')],
    [unit('a', 'c1'), unit('b', 'a'), unit('c', 'a')],
    [{ ...unit('a', 'c1'), places: { c2: { x: 0, y: 0 } } }],
    [{ ...unit('a', 'c1'), places: { c1: { x: 1 } } }],
    [{ ...unit('a', 'c1'), color: 8 }],
    [{ ...unit('a', 'c1'), controls: { hideIgnored: 1 } }],
    [{ ...unit('a', 'c1'), show: [0, 3] }]
  ]) {
    assert.throws(() => serialize({ ...w, units }))
    assert.throws(() => restore(ws, contents(), JSON.stringify({ ...saved, units })))
  }
  for (const change of [
    (card) => (card.color = 4),
    (card) => (card.hideIgnored = 'false'),
    (card) => (card.turns[0].ignored = 1),
    (card) => (card.turns[0].notes[0].approved = 'yes')
  ]) {
    const copy = structuredClone(w)
    change(copy.cs[0])
    assert.throws(() => serialize(copy))
  }
})
