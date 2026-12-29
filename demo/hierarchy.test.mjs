// Run with node --test demo/hierarchy.test.mjs after installing the QA dependencies.
// Only local HTML, synthetic conversations and fresh, offline browser contexts are used.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

const { chromium } = createRequire(new URL('../qa/package.json', import.meta.url))('playwright-core')
const demo = new URL('Threadboard.html', import.meta.url).href
let browser
before(async () => {
  const executablePath = [
    process.env.ZHIWANG_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].find((path) => path && existsSync(path))
  if (!executablePath) throw new Error('Set ZHIWANG_BROWSER to the local Chromium executable')
  browser = await chromium.launch({ executablePath, headless: true })
})
after(async () => browser?.close())

const card = (id) => `[data-card="${id}"]`
const title = (id) => `${card(id)} > .head .name`
const category = (id, n) => `${card(id)} [data-filter="${n}"]`
const summary = (id, n) => `${card(id)} .summary[data-summary="${n}"]`
const fit = (p) => p.click('[data-act="fit"]')
const confirm = (p) => p.click('#modal form .primary')

async function board(t, { ids = 'ABCD', units = [], links = [] } = {}) {
  const context = await browser.newContext({ offline: true, viewport: { width: 1780, height: 1080 } })
  const p = await context.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [], 'uncaught exception in the demo')
  })
  p.setDefaultTimeout(7000)
  await p.goto(demo)
  await p.evaluate(
    ({ ids, units, links }) => {
      const cs = [...ids].map((id, i) => ({
        id,
        name: '会话 ' + id,
        model: 'Demo',
        color: i % 4,
        show: [0, 1, 2],
        x: 0,
        y: 0,
        turns: [0, 1, 2, 3].map((n) => ({
          id: id + n,
          prompt: '轮次 ' + id + n,
          answer: '',
          read: n !== 0,
          ignored: n === 3,
          notes:
            n < 2
              ? []
              : [
                  { id: id + n + 'yes', text: '已确认', approved: true },
                  { id: id + n + 'no', text: '待确认', approved: false }
                ]
        }))
      }))
      Object.assign(w, {
        name: '单元测试',
        cs,
        cam: null,
        e: links.map(([a, b]) => ({ a, b })),
        units: units.map((g) => ({
          name: '单元 ' + g.id,
          memo: '',
          color: 2,
          x: 0,
          y: 0,
          home: { x: 0, y: 0 },
          show: [0, 1, 2],
          hideIgnored: false,
          expanded: false,
          ...g
        }))
      })
      render(true)
    },
    { ids, units, links }
  )
  return p
}

test('闭眼按钮独立于批注，忽略和恢复不会改变阅读状态、批注或原有连线', async (t) => {
  const p = await board(t, { ids: 'AB', links: [['A2yes', 'B0']] })
  const original = await p.evaluate(() => JSON.stringify([w.cs[0].turns, w.e]))
  assert.equal(await p.locator('.addnote + [data-ignore-turn="A1"]').count(), 1)
  for (const id of ['A0', 'A1', 'A2']) {
    const button = p.locator(`[data-ignore-turn="${id}"]`)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'true')
    assert.equal(await p.locator(`.ignored[data-turn="${id}"] .out`).count(), 0)
    await button.click()
    assert.equal(await button.getAttribute('aria-pressed'), 'false')
    assert.equal(await p.evaluate(() => JSON.stringify([w.cs[0].turns, w.e])), original)
  }
  assert.equal(await p.locator('[data-out="A2yes"]').count(), 1)
})

async function group(p, ids, name) {
  await fit(p)
  for (const id of ids) await p.click(title(id), { modifiers: ['Control'] })
  await p.click('[data-act="group"]')
  await p.fill('#ftitle', name)
  await confirm(p)
  const created = await p.evaluate((name) => w.units.find((g) => g.name === name), name)
  assert.deepEqual([...created.members].sort(), [...ids].sort())
  return created.id
}

async function toggle(p, id) {
  await fit(p)
  await p.click(`[data-inside="${id}"]`)
  await fit(p)
}

async function menu(p, id, action, unit = false) {
  await fit(p)
  await p.click(`[data-${unit ? 'unitmenu' : 'more'}="${id}"]`)
  const items = p.locator('#menu button')
  const labels = (await items.allTextContents()).map((text) => text.trim())
  assert.ok(!labels.some((item) => /收起(工作)?单元/.test(item)), 'duplicate collapse command')
  if (action) {
    assert.ok(labels.includes(action), action + ' missing from ' + labels.join(', '))
    await items.nth(labels.indexOf(action)).click()
  } else {
    await p.keyboard.press('Escape')
  }
  return labels
}

async function assertMembers(p, parent, expected) {
  const actual = await p.evaluate((id) => w.units.find((g) => g.id === id)?.members, parent)
  assert.deepEqual(actual?.sort(), [...expected].sort(), 'members of ' + parent)
}

test('嵌套单元编辑名称和备注时不改变父子关系', async (t) => {
  const p = await board(t, {
    units: [
      { id: 'inner', members: ['A', 'B'] },
      { id: 'outer', members: ['inner', 'C'], expanded: true }
    ]
  })
  await menu(p, 'inner', '名称与备注', true)
  await p.fill('#ftitle', '新的名称')
  await p.fill('#fmemo', '新的备注')
  await confirm(p)
  assert.equal(await p.textContent(title('inner')), '新的名称')
  assert.equal(await p.textContent('#cinner > .unitmemo'), '新的备注')
  await assertMembers(p, 'inner', ['A', 'B'])
  await assertMembers(p, 'outer', ['inner', 'C'])
})

async function assertBounds(p) {
  const issues = await p.evaluate(() => {
    const issues = []
    for (const group of document.querySelectorAll('.unit.expanded')) {
      const box = group.getBoundingClientRect()
      const contents = [...group.querySelectorAll(':scope > .members > [data-card]')]
      contents.forEach((node, i) => {
        const a = node.getBoundingClientRect()
        if (a.left < box.left || a.right > box.right || a.top < box.top || a.bottom > box.bottom) {
          issues.push(node.dataset.card + ' outside ' + group.dataset.card)
        }
        for (const other of contents.slice(i + 1)) {
          const b = other.getBoundingClientRect()
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
            issues.push(node.dataset.card + ' overlaps ' + other.dataset.card)
          }
        }
      })
    }
    return issues
  })
  assert.deepEqual(issues, [])
}

test('单元和单元、单元和卡片可再组合，父级收起时递归收起下级', async (t) => {
  const p = await board(t, { ids: 'ABCDE' })
  const left = await group(p, ['A', 'B'], '左侧')
  const right = await group(p, ['C', 'D'], '右侧')
  const pair = await group(p, [left, right], '联合')
  const top = await group(p, [pair, 'E'], '全局')
  assert.equal(await p.locator('#cards > [data-card]').count(), 1)
  await toggle(p, top)
  assert.equal(await p.locator('.unit.expanded').count(), 1)
  assert.equal(await p.locator(card(left)).count(), 0)
  await toggle(p, pair)
  assert.equal(await p.locator('.unit.expanded').count(), 2)
  assert.equal(await p.locator(card('A')).count(), 0)
  await toggle(p, left)
  await toggle(p, right)
  await assertBounds(p)
  assert.equal(await p.locator('.unit.expanded').count(), 4)
  await toggle(p, top)
  assert.equal(await p.evaluate(() => w.units.some((g) => g.expanded)), false)
  await p.reload()
  await toggle(p, top)
  assert.equal(await p.locator('.unit.expanded').count(), 1)
  await toggle(p, pair)
  assert.equal(await p.locator('.unit.expanded').count(), 2)
  await assertMembers(p, left, ['A', 'B'])
  await assertMembers(p, right, ['C', 'D'])
})

test('同一层的成员可在父单元内再组合，撤销与重做保留树结构', async (t) => {
  const p = await board(t, { units: [{ id: 'G', members: ['A', 'B', 'C', 'D'], expanded: true }] })
  const child = await group(p, ['A', 'B'], '内部组合')
  await assertMembers(p, 'G', [child, 'C', 'D'])
  const middle = await group(p, [child, 'C'], '内部再组合')
  await assertMembers(p, 'G', [middle, 'D'])
  await p.click('[data-act="undo"]')
  await assertMembers(p, 'G', [child, 'C', 'D'])
  await p.click('[data-act="redo"]')
  await assertMembers(p, middle, [child, 'C'])
  await toggle(p, middle)
  await toggle(p, child)
  await assertBounds(p)
  assert.equal(await p.locator('#cards > [data-card]').count(), 1)
  for (const id of 'ABCD') assert.equal(await p.locator(card(id)).count(), 1)
})

test('无论选择顺序如何，祖先和后代都不能同时加入同一个新单元', async (t) => {
  const p = await board(t, {
    ids: 'ABC',
    units: [
      { id: 'Inner', members: ['A', 'B'], expanded: true },
      { id: 'Outer', members: ['Inner', 'C'], expanded: true }
    ]
  })
  for (const ids of [
    ['Outer', 'A'],
    ['A', 'Outer'],
    ['Inner', 'Outer']
  ]) {
    for (const id of ids) await p.click(title(id), { modifiers: ['Control'] })
    const button = p.locator('[data-act="group"]')
    assert.ok((await button.isHidden()) || (await button.isDisabled()), 'ancestor and descendant selected')
    await p.keyboard.press('Escape')
  }
  await assertMembers(p, 'Inner', ['A', 'B'])
  await assertMembers(p, 'Outer', ['Inner', 'C'])
  assert.equal(await p.locator('.unit').count(), 2)
})

test('从子单元脱离只上移一层，移空后清理空壳，连线和上级单元仍保留', async (t) => {
  const p = await board(t, {
    ids: 'ABC',
    units: [
      { id: 'Inner', members: ['A', 'B'], expanded: true },
      { id: 'Outer', members: ['Inner', 'C'], expanded: true }
    ],
    links: [
      ['A2yes', 'B1'],
      ['B2yes', 'C0']
    ]
  })
  await fit(p)
  await p.click('[data-detach="A"]')
  await assertMembers(p, 'Inner', ['B'])
  await assertMembers(p, 'Outer', ['A', 'C', 'Inner'])
  await assertBounds(p)
  await fit(p)
  await p.click('[data-detach="B"]')
  await assertMembers(p, 'Outer', ['A', 'B', 'C'])
  assert.equal(await p.evaluate(() => w.units.length), 1)
  assert.equal(await p.locator('#cards > [data-card]').count(), 1)
  assert.equal(await p.locator('#wires .wire[data-wire]').count(), 2)
  await assertBounds(p)
  await p.click('[data-act="undo"]')
  await assertMembers(p, 'Inner', ['B'])
  await assertMembers(p, 'Outer', ['A', 'C', 'Inner'])
  await p.reload()
  await assertBounds(p)
})

for (const expanded of [false, true]) {
  test(`在${expanded ? '展开' : '收起'}的子单元菜单新建会话，直接归入当前单元`, async (t) => {
    const p = await board(t, {
      ids: 'ABC',
      units: [
        { id: 'Inner', members: ['A', 'B'], expanded },
        { id: 'Outer', members: ['Inner', 'C'], expanded: true }
      ]
    })
    const labels = await menu(p, 'Inner', '新建会话', true)
    assert.equal(labels.includes('隐藏忽略轮次'), !expanded)
    assert.equal(labels.includes('显示忽略轮次'), false)
    await p.fill('#ftitle', '新会话')
    await p.fill('#fprompt', '现在测试单元内创建')
    await confirm(p)
    const created = await p.evaluate(() => w.cs.find((c) => c.name === '新会话'))
    assert.equal(created.turns[0].prompt, '现在测试单元内创建')
    await assertMembers(p, 'Inner', ['A', 'B', created.id])
    await assertMembers(p, 'Outer', ['Inner', 'C'])
    assert.equal(await p.locator('#cards > [data-card]').count(), 1)
    await assertBounds(p)
    await p.click('[data-act="undo"]')
    await assertMembers(p, 'Inner', ['A', 'B'])
    assert.equal(await p.evaluate(() => w.cs.length), 3)
  })
}

test('会话菜单隐藏忽略轮次后，展开全部和刷新均不擅自恢复该轮次', async (t) => {
  const p = await board(t, { ids: 'AB', units: [{ id: 'G', members: ['A', 'B'], expanded: true }] })
  const turn = p.locator('[data-turn="A3"]')
  assert.equal(await turn.count(), 1)
  await menu(p, 'A', '隐藏忽略轮次')
  assert.equal(await turn.count(), 0)
  assert.equal(await p.locator('[data-turn="B3"]').count(), 1)
  await p.click(category('A', 0))
  await p.click(category('A', 1))
  await menu(p, 'A', '展开全部轮次')
  assert.equal(await p.locator(card('A') + ' .turn').count(), 3)
  await p.reload()
  assert.equal(await turn.count(), 0)
  await menu(p, 'A', '显示忽略轮次')
  assert.equal(await turn.count(), 1)
  assert.equal(await p.locator('[data-turn="A3"].ignored').count(), 1)
  assert.equal(await p.locator('[data-out="A3yes"]').count(), 0)
})

test('父单元折叠分类并隐藏忽略轮次，展开后各成员同步且不改动其他分类', async (t) => {
  const p = await board(t, { ids: 'AB', units: [{ id: 'G', members: ['A', 'B'], expanded: true }] })
  await p.click(category('A', 1))
  await p.click(category('B', 2))
  await menu(p, 'B', '隐藏忽略轮次')
  await toggle(p, 'G')
  assert.equal(await p.locator(card('G') + ' [data-filter]').count(), 3)
  await menu(p, 'G', '隐藏忽略轮次', true)
  await p.click(category('G', 2))
  assert.equal(await p.locator(summary('G', 2)).count(), 1)
  for (const side of ['in', 'out']) {
    const port = p.locator(summary('G', 2) + ' .port.' + side)
    assert.equal(await port.getAttribute('data-count'), '2')
  }
  await toggle(p, 'G')
  const labels = await menu(p, 'G', null, true)
  assert.equal(
    labels.some((s) => /忽略轮次/.test(s)),
    false
  )
  assert.equal(await p.locator(card('G') + ' [data-filter]').count(), 6)
  assert.equal(await p.locator(summary('A', 1)).count(), 1)
  for (const id of 'AB') {
    assert.equal(await p.locator(summary(id, 2) + ' .in').getAttribute('data-count'), '1')
    assert.equal(await p.locator(`[data-turn="${id}3"]`).count(), 0)
  }
  await toggle(p, 'G')
  await p.reload()
  assert.equal(await p.locator(summary('G', 2)).count(), 1)
  await menu(p, 'G', '显示忽略轮次', true)
  await toggle(p, 'G')
  assert.equal(await p.locator(summary('A', 1)).count(), 1)
  for (const id of 'AB') {
    assert.equal(await p.locator(summary(id, 2) + ' .in').getAttribute('data-count'), '2')
  }
})

// Four nested units, including a branch with no annotated turns. The other
// top-level unit and its descendants must be excluded from every change.
const subtree = ['Outer', 'Middle', 'Inner', 'Zero', 'A', 'B', 'C', 'D', 'G']
async function nestedFilters(t) {
  const p = await board(t, {
    ids: 'ABCDEFG',
    units: [
      { id: 'Zero', members: ['B', 'G'] },
      { id: 'Inner', members: ['A', 'Zero'], show: [0, 1] },
      { id: 'Middle', members: ['Inner', 'C'] },
      { id: 'Outer', members: ['Middle', 'D'] },
      { id: 'Other', members: ['E', 'F'], show: [1] }
    ]
  })
  await p.evaluate(() => {
    for (const c of w.cs) {
      if (['B', 'G'].includes(c.id)) c.turns = c.turns.slice(0, 1)
      if (c.id === 'A') {
        c.show = [0, 2]
        c.hideIgnored = true
      }
    }
    render(true)
  })
  return p
}

async function filtersOf(p) {
  return p.evaluate(() =>
    Object.fromEntries(
      [...w.cs, ...w.units].map((node) => [
        node.id,
        { show: [...node.show].sort(), hideIgnored: !!node.hideIgnored }
      ])
    )
  )
}

test('父级分类命令下传至零计数分支，单步撤销恢复原差异，汇总行可重新展开整棵子树', async (t) => {
  const p = await nestedFilters(t)
  const before = await filtersOf(p)
  const folded = structuredClone(before)
  for (const id of subtree) folded[id].show = folded[id].show.filter((n) => n !== 2)
  await p.click(category('Outer', 2))
  assert.deepEqual(await filtersOf(p), folded)
  await p.click('[data-act="undo"]')
  assert.deepEqual(await filtersOf(p), before)
  await p.click('[data-act="redo"]')
  assert.deepEqual(await filtersOf(p), folded)
  await p.reload()
  assert.deepEqual(await filtersOf(p), folded)
  await p.click(summary('Outer', 2) + ' [data-unfold="2"]')
  const opened = structuredClone(folded)
  for (const id of subtree) opened[id].show.push(2)
  assert.deepEqual(await filtersOf(p), opened)
  assert.equal(await p.locator(summary('Outer', 2)).count(), 0)
  await p.click('[data-act="undo"]')
  assert.deepEqual(await filtersOf(p), folded)
})

test('父级隐藏忽略和展开全部分别下传，展开全部仍不显示忽略轮次，恢复显示也同步到空分类', async (t) => {
  const p = await nestedFilters(t)
  const before = await filtersOf(p)
  const hidden = structuredClone(before)
  for (const id of subtree) hidden[id].hideIgnored = true
  await menu(p, 'Outer', '隐藏忽略轮次', true)
  assert.deepEqual(await filtersOf(p), hidden)
  await p.click('[data-act="undo"]')
  assert.deepEqual(await filtersOf(p), before)
  await p.click('[data-act="redo"]')
  await p.reload()
  assert.deepEqual(await filtersOf(p), hidden)
  await p.click(category('Outer', 0))
  const partial = await filtersOf(p)
  await menu(p, 'Outer', '展开全部轮次', true)
  const all = structuredClone(hidden)
  for (const id of subtree) all[id].show = [0, 1, 2]
  assert.deepEqual(await filtersOf(p), all)
  assert.equal(await p.locator('[data-pin="A3"]').count(), 0)
  await p.click('[data-act="undo"]')
  assert.deepEqual(await filtersOf(p), partial)
  await p.click('[data-act="redo"]')
  await menu(p, 'Outer', '显示忽略轮次', true)
  for (const id of subtree) all[id].hideIgnored = false
  assert.deepEqual(await filtersOf(p), all)
  assert.equal(await p.locator('[data-pin="A3"]').count(), 1)
  for (const id of ['Outer', 'Middle', 'Inner']) await toggle(p, id)
  assert.equal(await p.locator('[data-turn="A3"].ignored').count(), 1)
  assert.equal(await p.locator(category('Zero', 2)).isDisabled(), true)
})

test('子级覆盖仅影响本支，折叠和重新展开父级不会重新应用旧命令', async (t) => {
  const p = await nestedFilters(t)
  await p.click(category('Outer', 2))
  await menu(p, 'Outer', '隐藏忽略轮次', true)
  const expected = await filtersOf(p)
  await toggle(p, 'Outer')
  await toggle(p, 'Middle')
  await p.click(category('Inner', 2))
  await menu(p, 'Inner', '显示忽略轮次', true)
  for (const id of ['Inner', 'A', 'Zero', 'B', 'G']) {
    expected[id].show.push(2)
    expected[id].hideIgnored = false
  }
  assert.deepEqual(await filtersOf(p), expected)
  await toggle(p, 'Outer')
  await p.reload()
  assert.deepEqual(await filtersOf(p), expected)
  for (const id of ['Outer', 'Middle', 'Inner']) await toggle(p, id)
  assert.equal(await p.locator('[data-turn="A3"].ignored').count(), 1)
  assert.equal(await p.locator(summary('C', 2)).count(), 1)
  assert.equal(await p.locator(summary('D', 2)).count(), 1)
  await p.click(category('A', 0))
  expected.A.show = [2]
  assert.deepEqual(await filtersOf(p), expected)
})

test('刷新后在原本没有未批注轮次的深层单元中新建会话，继承上级下发的分类和忽略设置', async (t) => {
  const p = await nestedFilters(t)
  await menu(p, 'Outer', '展开全部轮次', true)
  await p.click(category('Outer', 1))
  await menu(p, 'Outer', '隐藏忽略轮次', true)
  await p.reload()
  for (const id of ['Outer', 'Middle', 'Inner']) await toggle(p, id)
  assert.ok(await p.locator(category('Zero', 1)).isDisabled())
  await menu(p, 'Zero', '新建会话', true)
  await p.fill('#ftitle', '深层新会话')
  await p.fill('#fprompt', '首轮尚未批注')
  await confirm(p)
  const created = await p.evaluate(() => w.cs.find((c) => c.name === '深层新会话'))
  assert.deepEqual(created.show, [0, 2])
  assert.equal(created.hideIgnored, true)
  await assertMembers(p, 'Zero', ['B', 'G', created.id])
  assert.equal(await p.locator(summary('Zero', 1) + ' .in').getAttribute('data-count'), '1')
  await toggle(p, 'Zero')
  assert.equal(await p.locator(summary(created.id, 1)).count(), 1)
  assert.equal(await p.locator(card(created.id) + ' .turn').count(), 0)
})

test('分类各占一行，合并端口保留原始对应关系和分叉，重新展开恢复独立连线', async (t) => {
  const p = await board(t)
  await p.evaluate(() => {
    for (const c of w.cs.slice(0, 2)) {
      c.hideIgnored = true
      for (const i of [4, 5]) {
        const id = c.id + i
        c.turns.push({
          id,
          read: true,
          prompt: '额外轮次 ' + id,
          notes: [{ id: id + 'yes', approved: true, text: '额外输出' }]
        })
      }
    }
    w.e = [
      { a: 'A2yes', b: 'B2' },
      { a: 'A4yes', b: 'B4' },
      { a: 'A5yes', b: 'B5' },
      { a: 'A2yes', b: 'C1' },
      { a: 'D2yes', b: 'B4' }
    ]
    render(true)
  })
  const original = await p.evaluate(() => w.e)
  await p.click(category('A', 2))
  await p.click(category('B', 2))
  for (const id of ['A', 'B']) {
    const row = p.locator(summary(id, 2))
    assert.equal(await row.count(), 1)
    assert.equal(await p.locator(card(id) + ' [data-turn]').count(), 2)
    for (const side of ['in', 'out']) {
      const port = row.locator('.port.' + side + '[data-bundle]')
      assert.equal(await port.count(), 1)
      assert.equal(await port.getAttribute('data-count'), '3')
    }
  }
  const diameter = (button) =>
    Math.max(
      ...['::before', '::after'].map((pseudo) => parseFloat(getComputedStyle(button, pseudo).width) || 0)
    )
  const one = await p.locator('[data-out="D2yes"]').evaluate(diameter)
  const many = await p.locator(summary('A', 2) + ' .port.out').evaluate(diameter)
  assert.ok(many > one, 'merged outputs should be larger than single ports')
  const pairs = await p
    .locator('#wires .wire[data-wire]')
    .evaluateAll((wires) =>
      wires.map((wire) => (wire.dataset.edges || wire.dataset.wire).split(',').map(Number).sort())
    )
  assert.equal(pairs.length, 3)
  assert.deepEqual(
    pairs.find((indices) => indices.length === 3),
    [0, 1, 2]
  )
  for (const side of ['in', 'out']) {
    const sizes = await p
      .locator(`#wires [data-bus="${side}"]`)
      .evaluateAll((nodes) => nodes.map((node) => Number(node.dataset.width)))
    assert.ok(
      sizes.some((n) => n > 2.1),
      'missing thick trunk on ' + side
    )
  }
  await p.click(category('A', 0))
  await p.click(category('A', 1))
  assert.equal(await p.locator(card('A') + ' .summary').count(), 3)
  for (const n of [0, 1]) assert.equal(await p.locator(summary('A', n) + ' .out').count(), 0)
  await menu(p, 'A', '展开全部轮次')
  await menu(p, 'B', '展开全部轮次')
  assert.equal(await p.locator('#wires .wire[data-wire]').count(), 5)
  assert.equal(await p.locator('#wires .wire[data-edges*=","]').count(), 0)
  assert.equal(await p.locator('.summary .port[data-bundle]').count(), 0)
  assert.deepEqual(await p.evaluate(() => w.e), original)
})

test('点击合并端口时可以先选具体批注再选具体轮次，不批量误接', async (t) => {
  const p = await board(t, {
    units: [
      { id: 'Left', members: ['A', 'B'], show: [0, 1] },
      { id: 'Right', members: ['C', 'D'], show: [1, 2] }
    ]
  })
  const out = summary('Left', 2) + ' .port.out'
  const input = summary('Right', 0) + ' .port.in'
  const choose = async (name) => {
    const button = p.locator('#menu [data-item]').filter({ hasText: '会话 ' + name })
    assert.ok(await button.isVisible(), 'missing chooser for ' + name)
    await button.click()
  }
  await p.click(out)
  await choose('B')
  await p.click(input)
  await choose('C')
  assert.deepEqual(await p.evaluate(() => w.e), [{ a: 'B2yes', b: 'C0' }])
  assert.equal(await p.locator('#wires .wire').count(), 1)
  await p.dragAndDrop(out, input)
  await choose('A')
  await choose('D')
  assert.deepEqual(await p.evaluate(() => w.e), [
    { a: 'B2yes', b: 'C0' },
    { a: 'A2yes', b: 'D0' }
  ])
  assert.equal(await p.locator('#wires .wire').count(), 1)
  await toggle(p, 'Left')
  await toggle(p, 'Right')
  assert.equal(await p.locator('#wires .wire').count(), 2)
})

test('点击合并线的中段，仅断开所选的底层连线，撤销后仍共用同一条线', async (t) => {
  const p = await board(t, {
    units: [
      { id: 'Left', members: ['A', 'B'], show: [0, 1] },
      { id: 'Right', members: ['C', 'D'], show: [1, 2] }
    ],
    links: [
      ['A2yes', 'D0'],
      ['B2yes', 'C0'],
      ['A2yes', 'C0']
    ]
  })
  const original = await p.evaluate(() => w.e)
  const wire = p.locator('#wires .wire')
  assert.equal(await wire.count(), 1)
  const { x, y } = await wire.evaluate((line) => {
    const middle = line.getPointAtLength(line.getTotalLength() / 2)
    const point = middle.matrixTransform(line.getScreenCTM())
    return { x: point.x, y: point.y }
  })
  await p.mouse.click(x, y)
  const choices = p.locator('#menu button')
  assert.equal(await choices.count(), 3)
  await choices.filter({ hasText: '会话 B' }).click()
  await choices.filter({ hasText: '断开连线' }).click()
  assert.deepEqual(await p.evaluate(() => w.e), [original[0], original[2]])
  assert.equal(await wire.count(), 1)
  assert.equal(await wire.getAttribute('data-count'), '2')
  await p.click('[data-act="undo"]')
  assert.deepEqual(await p.evaluate(() => w.e), original)
  assert.equal(await wire.count(), 1)
  assert.equal(await wire.getAttribute('data-count'), '3')
})

test('分类色各层一致，端口归属可见卡片，连线颜色随输出端逐级变化', async (t) => {
  const p = await board(t, {
    units: [
      { id: 'Inner', members: ['A', 'B'], color: 1 },
      { id: 'Outer', members: ['Inner', 'C'], color: 2 }
    ],
    links: [['A2yes', 'D1']]
  })
  const status = (id) =>
    p
      .locator(card(id) + ' [data-filter] .dot')
      .evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor))
  const palette = await status('D')
  assert.equal(new Set(palette).size, 3)
  const expectedColors = await p.evaluate(() => {
    const probe = document.createElement('span')
    document.body.append(probe)
    const values = colors.map((color) => {
      probe.style.color = color
      return getComputedStyle(probe).color
    })
    probe.remove()
    return values
  })
  const pinColor = (selector) =>
    p.locator(selector).evaluate(async (port) => {
      const animations = port.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition)
      await Promise.allSettled(animations.map((a) => a.finished))
      return getComputedStyle(port, '::before').backgroundColor
    })
  for (const [id, color] of [
    ['Outer', 2],
    ['Inner', 1],
    ['A', 0]
  ]) {
    assert.deepEqual(await status(id), palette)
    const line = p.locator('#wires .wire[data-wire="0"] + path')
    assert.equal(await line.evaluate((path) => getComputedStyle(path).stroke), expectedColors[color])
    assert.equal(await pinColor(card(id) + ' [data-out="A2yes"]'), expectedColors[color])
    assert.equal(await pinColor('[data-in="D1"]'), expectedColors[3])
    if (id !== 'A') await toggle(p, id)
  }
  await assertBounds(p)
})

test('拖整个单元加入另一单元，拖动孙级卡片使多层外框伸缩，解组只解当前层', async (t) => {
  const p = await board(t, {
    units: [
      { id: 'L', members: ['A', 'B'] },
      { id: 'R', members: ['C', 'D'] }
    ],
    links: [['B2yes', 'C0']]
  })
  await p.dragAndDrop(title('L'), title('R'))
  await assertMembers(p, 'R', ['C', 'D', 'L'])
  assert.equal(await p.locator('#cards > .card').count(), 1)
  await toggle(p, 'R')
  await toggle(p, 'L')
  await assertBounds(p)
  const before = await p.locator(card('L')).boundingBox()
  const bar = await p.locator(title('A')).boundingBox()
  const point = { x: bar.x + bar.width / 2, y: bar.y + bar.height / 2 }
  const delta = Math.min(38, point.x / 2)
  await p.mouse.move(point.x, point.y)
  await p.mouse.down()
  await p.mouse.move(point.x - delta, point.y - 18, { steps: 6 })
  await p.mouse.up()
  const after = await p.locator(card('L')).boundingBox()
  assert.ok(after.width > before.width + delta - 2)
  await assertBounds(p)
  await p.reload()
  await assertBounds(p)
  await menu(p, 'L', '解除组合', true)
  await assertMembers(p, 'R', ['A', 'B', 'C', 'D'])
  await assertBounds(p)
  assert.equal(await p.locator('.wire').count(), 1)
  await p.click('[data-act=undo]')
  await assertMembers(p, 'R', ['C', 'D', 'L'])
  await assertBounds(p)
})

test('同卡回线在单个汇总行内仍可见，忽略筛选不会留下悬空输入或丢失原始线', async (t) => {
  const p = await board(t, {
    ids: 'AB',
    links: [
      ['A2yes', 'A3'],
      ['A2yes', 'A2'],
      ['B2yes', 'A3']
    ]
  })
  await p.click(category('A', 2))
  const row = p.locator(summary('A', 2))
  assert.equal(await row.locator('.in').getAttribute('data-count'), '2')
  assert.equal(await row.locator('.out').getAttribute('data-count'), '1')
  // Measure the SVG geometry, not Chromium's enlarged transparent stroke hit area.
  const inside = await p.locator('.localLinks .wire').evaluate((path) => {
    const box = path.closest('.card').getBoundingClientRect()
    const body = path.closest('.card').querySelector('.summaryMain').getBoundingClientRect()
    const bounds = path.getBoundingClientRect()
    return (
      bounds.height > 0 &&
      bounds.left > box.left &&
      bounds.right < body.left &&
      bounds.top > box.top &&
      bounds.bottom < box.bottom
    )
  })
  assert.equal(inside, true)
  assert.equal(await p.locator('#wires .wire').count(), 1)
  await menu(p, 'A', '隐藏忽略轮次')
  assert.equal(await row.locator('.in').getAttribute('data-count'), '1')
  assert.equal(await p.locator('#wires .wire').count(), 0)
  assert.equal(await p.evaluate(() => w.e.length), 3)
  await menu(p, 'A', '显示忽略轮次')
  await row.locator('button.summaryMain').click()
  assert.equal(await p.locator('.localLinks .wire').count(), 2)
  assert.equal(await p.locator('#wires .wire').count(), 1)
})

test('从外层框选展开的单元及会话，不会把孙级成员重复选入', async (t) => {
  const p = await board(t, {
    ids: 'ABC',
    units: [{ id: 'G', members: ['A', 'B'], expanded: true }]
  })
  const a = await p.locator(card('G')).boundingBox()
  const b = await p.locator(card('C')).boundingBox()
  await p.keyboard.down('Shift')
  await p.mouse.move(Math.min(a.x, b.x) - 14, Math.min(a.y, b.y) - 12)
  await p.mouse.down()
  await p.mouse.move(
    Math.max(a.x + a.width, b.x + b.width) + 10,
    Math.max(a.y + a.height, b.y + b.height) + 10,
    { steps: 6 }
  )
  await p.mouse.up()
  await p.keyboard.up('Shift')
  assert.deepEqual(await p.evaluate(() => [...picks].sort()), ['C', 'G'])
  await p.click('[data-act=group]')
  await p.fill('#ftitle', '外层')
  await confirm(p)
  const group = await p.evaluate(() => w.units.find((g) => g.name === '外层'))
  assert.deepEqual(group.members.sort(), ['C', 'G'])
  await toggle(p, group.id)
  assert.equal(await p.locator('.unit.expanded').count(), 1)
  await assertMembers(p, 'G', ['A', 'B'])
})

test('工作树画布中新建的是独立演示会话，点击示例提示词不会激活 Orca', async (t) => {
  const p = await board(t, { units: [{ id: 'G', members: ['A', 'B'] }] })
  await p.evaluate(() => {
    w.orcaKey = 'mock-worktree'
    window.fetch = () => {
      throw new Error('unexpected request')
    }
    render()
  })
  await menu(p, 'G', '新建会话', true)
  await p.fill('#ftitle', '本页会话')
  await p.fill('#fprompt', '演示轮次')
  await confirm(p)
  const created = await p.evaluate(() => w.cs.find((c) => c.name === '本页会话'))
  assert.ok(created.mock)
  await p.click('[data-pin="' + created.turns[0].id + '"]')
  await p.waitForSelector('#detail[open]')
  assert.match(await p.textContent('#detail'), /演示轮次/)
  assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /本页会话|演示轮次/)
})
