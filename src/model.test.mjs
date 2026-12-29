import { test } from 'node:test'
import assert from 'node:assert/strict'
import './model.js'
const { restore, serialize, hideCard, unhide } = globalThis.ZhiwangModel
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
