import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => browser?.close())

async function board(t, phone = false) {
  const p = await browser.newPage({
    offline: true,
    viewport: phone ? { width: 390, height: 790 } : { width: 1440, height: 900 },
    hasTouch: phone,
    isMobile: phone,
    locale: 'zh-CN'
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  t.after(async () => {
    await p.close()
    assert.deepEqual(errors, [])
  })
  p.setDefaultTimeout(4000)
  await p.goto(new URL('./Threadboard.html', import.meta.url).href)
  return p
}

const tasks = (p) =>
  p
    .locator('.taskRow')
    .evaluateAll((rows) =>
      rows.map((row) => [row.querySelector('span').textContent, row.querySelector('input').checked])
    )
const counts = (p) => p.locator('#reviewModes b').allTextContents()
const choose = async (p, name) => {
  await p.click('#space')
  await p.locator('#menu button').filter({ hasText: name }).first().click()
}
async function add(p, text, click = false) {
  await p.fill('#taskInput', text)
  if (click) await p.click('#addTask')
  else await p.keyboard.press('Enter')
}
async function center(p, i) {
  const r = await p.locator('.taskHandle').nth(i).boundingBox()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
async function drag(p, a, b, cancel = false) {
  const from = await center(p, a),
    to = await center(p, b)
  await p.mouse.move(from.x, from.y)
  await p.mouse.down()
  await p.mouse.move(to.x, to.y, { steps: 9 })
  assert.equal(await p.locator('.taskGhost').count(), 1)
  if (cancel) await p.keyboard.press('Escape')
  await p.mouse.up()
  assert.equal(await p.locator('.taskGhost').count(), 0)
}

test('任务输入和画布快捷键隔离，按回车或点击添加，勾选保留手动顺序', async (t) => {
  const p = await board(t),
    start = await tasks(p)
  await p.fill('#taskInput', '   ')
  assert.ok(await p.isDisabled('#addTask'))
  await p.keyboard.press('Enter')
  assert.deepEqual(await tasks(p), start)
  await p.keyboard.type('  f / v h  ')
  await p.keyboard.press('Enter')
  await add(p, '<b>测试 & 核对</b>', true)
  const expected = [...start, ['f / v h', false], ['<b>测试 & 核对</b>', false]]
  assert.deepEqual(await tasks(p), expected)
  assert.equal(await p.locator('#taskList b,#modal[open]').count(), 0)
  const check = p.locator('.taskRow input').last()
  await check.click()
  expected.at(-1)[1] = true
  assert.deepEqual(await tasks(p), expected)
  assert.equal(await p.textContent('#taskCount'), '2 / 6')
  await check.press('Space')
  assert.equal((await tasks(p)).at(-1)[1], false)
  await p.keyboard.press('Control+z')
  assert.deepEqual(await tasks(p), expected)
  await p.reload()
  assert.deepEqual(await tasks(p), expected)
})

test('鼠标拖放、Esc 取消、上下键及菜单排序，任务与画布分别撤销', async (t) => {
  const p = await board(t),
    start = await tasks(p)
  const read = p.locator('.turn.s0 .prompt').first()
  await read.click()
  await p.keyboard.press('Escape')
  const after = await counts(p)
  await drag(p, 0, 3, true)
  assert.deepEqual(await tasks(p), start)
  await drag(p, 0, 3)
  const expected = [...start.slice(1), start[0]]
  assert.deepEqual(await tasks(p), expected)
  await p.click('#taskUndo')
  assert.deepEqual(await tasks(p), start)
  await p.click('#taskRedo')
  await p.click('[data-act="undo"]')
  assert.notDeepEqual(await counts(p), after)
  assert.deepEqual(await tasks(p), expected)
  await p.locator('.taskHandle').last().press('ArrowUp')
  await p.keyboard.press('ArrowUp')
  await p.locator('[data-task-menu]').nth(1).click()
  await p.click('#menu [title="上移"]')
  assert.deepEqual(await tasks(p), start)
  await drag(p, 3, 0)
  await p.reload()
  assert.deepEqual(await tasks(p), [start[3], ...start.slice(0, 3)])
})

test('工作区各自保存清单、输入草稿和撤销记录，编辑、删除和清空可恢复', async (t) => {
  const p = await board(t),
    start = await tasks(p)
  await p.fill('#taskInput', '待确认')
  await choose(p, '播客工作室')
  assert.equal(await p.inputValue('#taskInput'), '')
  assert.deepEqual(await tasks(p), [])
  await add(p, '录音')
  await p.click('[data-task-menu]')
  await p.click('#menu [title="编辑任务"]')
  await p.fill('#taskName', '核对录音')
  await p.keyboard.press('Enter')
  await choose(p, 'Atlas')
  assert.deepEqual(await tasks(p), start)
  assert.equal(await p.inputValue('#taskInput'), '待确认')
  assert.ok(await p.isDisabled('#taskUndo'))
  await choose(p, '播客工作室')
  assert.deepEqual(await tasks(p), [['核对录音', false]])
  await p.click('#taskUndo')
  assert.deepEqual(await tasks(p), [['录音', false]])
  await p.click('[data-task-menu]')
  await p.click('#menu [title="删除任务"]')
  await p.click('#modal .primary')
  assert.deepEqual(await tasks(p), [])
  await p.click('#taskUndo')
  assert.deepEqual(await tasks(p), [['录音', false]])
  await p.reload()
  assert.deepEqual(await tasks(p), [['录音', false]])
  await choose(p, 'Atlas')
  assert.deepEqual(await tasks(p), start)
})

test('侧栏定位不标记，阅读打开主区，右栏在会话内可用，批注实时更新', async (t) => {
  const p = await board(t)
  const initial = await counts(p)
  const id = await p.locator('[data-read-turn]').first().getAttribute('data-read-turn')
  await p.locator('[data-jump]').first().click()
  assert.deepEqual(await counts(p), initial)
  assert.equal(await p.locator('#detail[open]').count(), 0)
  assert.equal(await p.locator('.turn.s0[data-turn="' + id + '"]').count(), 1)
  await p.locator('[data-read-turn]').first().click()
  assert.equal(await p.locator('#detail[open] .focused').getAttribute('id'), 'd' + id)
  const main = await p.locator('#detail').boundingBox(),
    rail = await p.locator('#assist').boundingBox()
  assert.ok(main.width > rail.width * 2 && Math.abs(main.x + main.width - rail.x) < 1)
  assert.equal(+(await counts(p))[0], +initial[0] - 1)
  assert.equal(+(await counts(p))[1], +initial[1] + 1)
  await add(p, '整理记录')
  assert.ok(await p.isVisible('#detail'))
  await p.click('#detail .focused [data-note]')
  await p.fill('#fnote', '单独验证')
  await p.keyboard.press('Control+Enter')
  await p.click('[data-mode="2"]')
  assert.equal(await p.locator('#quickList [data-jump] span').first().textContent(), '单独验证')
  await p.click('#goCanvas')
  await p.click('#chatTab')
  assert.equal(await p.locator('#detail[open] .focused').getAttribute('id'), 'd' + id)
  await p.keyboard.press('Alt+1')
  await p.fill('#quickSearch', '单独验证')
  await p.keyboard.press('Enter')
  assert.equal(await p.locator('#detail[open]').count(), 0)
  assert.equal(await p.locator('#quickList .quickRow').count(), 1)
  assert.equal((await tasks(p)).at(-1)[0], '整理记录')
})

test('宽屏切换侧栏保持画布中心和缩放，临时工作树的数据不会落入离线存储', async (t) => {
  const p = await board(t)
  await p.click('[data-act="plus"]')
  const pos = () => p.evaluate(() => [(view.clientWidth / 2 - cam.x) / cam.z, cam.z])
  const [x, z] = await pos()
  await p.click('#hideAssist')
  const [x2, z2] = await pos()
  assert.ok(Math.abs(x - x2) < 1 && z === z2)
  await p.reload()
  assert.ok(await p.isVisible('#showAssist'))
  await p.click('#showAssist')
  await p.evaluate(() => {
    db.spaces.push({ ...seed(), orcaKey: 'local-test-only' })
    switchSpace(db.spaces.length - 1)
  })
  assert.ok(await p.isVisible('#temporary'))
  await add(p, 'temporary-only')
  assert.equal(await p.evaluate(() => localStorage.getItem(KEY).includes('temporary-only')), false)
  await p.reload()
  assert.equal(
    (await tasks(p)).some(([text]) => text === 'temporary-only'),
    false
  )
})

test('窄屏侧栏支持触摸排序，关闭后可以返回原画布', async (t) => {
  const p = await board(t, true)
  assert.equal(await p.isVisible('#assist'), false)
  await p.tap('#showAssist')
  const rows = await tasks(p)
  const dev = await p.context().newCDPSession(p)
  const a = await center(p, 0),
    b = await center(p, 2)
  await dev.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] })
  for (let i = 1; i <= 6; i++) {
    await dev.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: a.x, y: a.y + ((b.y - a.y) * i) / 6 }]
    })
  }
  await dev.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  assert.deepEqual(await tasks(p), [rows[1], rows[2], rows[0], rows[3]])
  await p.locator('[data-jump]').first().tap()
  assert.equal(await p.isVisible('#assist'), false)
  assert.ok(await p.isVisible('#view'))
  await p.tap('#showAssist')
  await p.keyboard.press('Escape')
  assert.ok(await p.isVisible('#showAssist'))
})
