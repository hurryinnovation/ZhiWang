// 全部使用离线页面、合成任务与独立的浏览器上下文。
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => browser?.close())

async function board(t, { phone = false, time, timezoneId = 'Asia/Shanghai' } = {}) {
  const p = await browser.newPage({
    viewport: phone ? { width: 320, height: 690 } : { width: 1420, height: 960 },
    hasTouch: phone,
    isMobile: phone,
    locale: 'zh-CN',
    timezoneId,
    offline: true
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  t.after(async () => {
    await p.close()
    assert.deepEqual(errors, [])
  })
  p.setDefaultTimeout(4000)
  if (time) await p.clock.install({ time: new Date(time) })
  await p.goto(new URL('./Threadboard.html', import.meta.url).href)
  if (phone) await p.tap('#showAssist')
  return p
}

const row = (p, path) => p.locator(`.taskRow[data-path="${path}"]`)
const names = (p) => p.locator('.taskRow label span').allTextContents()
const save = (p) => p.click('#modal .primary')
const due = (p, path) => row(p, path).locator('[data-task-due]')
const choose = async (p, name) => {
  await p.click('#space')
  await p.locator('#menu button').filter({ hasText: name }).first().click()
}
async function addChild(p, path, name, days) {
  await row(p, path).locator('[data-task-add]').click()
  await p.fill('#taskName', name)
  if (days !== undefined) await p.click(`[data-days="${days}"]`)
  await save(p)
}
async function move(p, a, b, cancel = false) {
  const center = async (path) => {
    const r = await row(p, path).locator('.taskHandle').boundingBox()
    return [r.x + r.width / 2, r.y + r.height / 2]
  }
  await p.mouse.move(...(await center(a)))
  await p.mouse.down()
  await p.mouse.move(...(await center(b)), { steps: 10 })
  assert.equal(await p.locator('.taskGhost').count(), 1)
  if (cancel) await p.keyboard.press('Escape')
  await p.mouse.up()
  assert.equal(await p.locator('.taskGhost').count(), 0)
}

test('任意任务都能有下级，半选和整组勾选逐层联动，折叠、删除与撤销保留子树', async (t) => {
  const p = await board(t)
  await choose(p, '播客工作室')
  await p.fill('#taskInput', '访谈')
  await p.keyboard.press('Enter')
  await addChild(p, '0', '采访提纲', 7)
  await addChild(p, '0.0', '<b>嘉宾问题</b>', 3)
  await row(p, '0.0').locator('[data-task-menu]').click()
  await p.click('#menu [title="添加子任务"]')
  await p.fill('#taskName', '   ')
  await p.keyboard.press('Enter')
  assert.ok(await p.isVisible('#modal'))
  await p.fill('#taskName', '追问')
  await p.keyboard.press('Enter')
  const expected = ['访谈', '采访提纲', '<b>嘉宾问题</b>', '追问']
  assert.deepEqual(await names(p), expected)
  assert.equal(await p.locator('#taskList b').count(), 0)
  await row(p, '0.0.0').locator('input').check()
  assert.equal(await p.locator('#taskList :indeterminate').count(), 2)
  await row(p, '0.0.1').locator('input').check()
  assert.equal(await p.textContent('#taskCount'), '1 / 1')
  assert.equal(await p.locator('#taskList :checked').count(), 4)
  await row(p, '0').locator('input').uncheck()
  assert.equal(await p.locator('#taskList :checked').count(), 0)
  await p.click('#taskUndo')
  assert.equal(await p.locator('#taskList :checked').count(), 4)
  await row(p, '0.0').locator('[data-task-fold]').click()
  await p.reload()
  assert.deepEqual(await names(p), expected.slice(0, 2))
  assert.equal(await row(p, '0.0').locator('[data-task-fold]').getAttribute('aria-expanded'), 'false')
  await addChild(p, '0.0', '播出日期', 14)
  assert.equal(await p.locator('#taskList :indeterminate').count(), 2)
  assert.equal(await due(p, '0.0.2').getAttribute('data-level'), 'green')
  await row(p, '0.0').locator('[data-task-menu]').click()
  await p.click('#menu [title="删除任务"]')
  assert.match(await p.textContent('#modal'), /3 项下级任务/)
  await p.click('#modal [data-close]')
  assert.equal((await names(p)).length, 5)
  await row(p, '0.0').locator('[data-task-menu]').click()
  await p.click('#menu [title="删除任务"]')
  await save(p)
  assert.deepEqual(await names(p), ['访谈'])
  assert.equal(await p.locator('[data-task-fold]').count(), 0)
  await p.click('#taskUndo')
  assert.deepEqual(await names(p), [...expected, '播出日期'])
  await p.click('#taskRedo')
  assert.deepEqual(await names(p), ['访谈'])
  await p.click('#taskUndo')
  await p.reload()
  assert.deepEqual(await names(p), [...expected, '播出日期'])
})

test('拖动、键盘与菜单只在同级排序，父任务带着所有下级移动', async (t) => {
  const p = await board(t)
  await choose(p, '打开任务清单示例')
  const start = await names(p)
  assert.equal(start.length, 6)
  await move(p, '0.1', '0.0', true)
  assert.deepEqual(await names(p), start)
  await move(p, '0.1', '0.0')
  assert.deepEqual(await names(p), [start[0], start[2], start[1], ...start.slice(3)])
  await row(p, '0.0').locator('.taskHandle').press('ArrowUp')
  assert.equal(await row(p, '0.0').locator('label span').textContent(), start[2])
  await row(p, '0.0').locator('.taskHandle').press('ArrowDown')
  assert.deepEqual(await names(p), start)
  await move(p, '0', '1')
  assert.deepEqual(await names(p), [start[3], ...start.slice(0, 3), ...start.slice(4)])
  await row(p, '1.1').locator('[data-task-menu]').click()
  await p.click('#menu [title="上移"]')
  assert.equal(await row(p, '1.0').locator('label span').textContent(), start[2])
  await p.click('#taskUndo')
  await p.click('#taskUndo')
  assert.deepEqual(await names(p), start)
  await p.reload()
  assert.deepEqual(await names(p), start)
})

test('截止日期跨年、临界值、逾期、清除与重做，过本地午夜不打断输入', async (t) => {
  const p = await board(t, { time: '2026-12-30T23:58:00+08:00' })
  await choose(p, '播客工作室')
  const cases = [
    ['2026-12-28', 'red', '逾期 2 天'],
    ['2026-12-30', 'red', '今天'],
    ['2026-12-31', 'red', '明天'],
    ['2027-01-02', 'red', '剩 3 天'],
    ['2027-01-03', 'yellow', '剩 4 天'],
    ['2027-01-06', 'yellow', '剩 7 天'],
    ['2027-01-07', 'green', '剩 8 天']
  ]
  for (const [i, [date, level, label]] of cases.entries()) {
    await p.fill('#taskInput', '截止 ' + i)
    await p.click('#draftDue')
    await p.fill('#taskDue', date)
    assert.equal(await p.textContent('#duePreview'), label)
    await save(p)
    assert.equal(await p.getAttribute('#draftDue', 'data-level'), level)
    await p.click('#addTask')
    assert.equal(await p.getAttribute('#draftDue', 'data-level'), null)
    assert.equal(await due(p, i).getAttribute('data-level'), level)
    assert.equal(await due(p, i).locator('time').getAttribute('datetime'), date)
    assert.ok((await due(p, i).textContent()).includes(label))
  }
  await p.fill('#taskInput', '保留草稿')
  await p.clock.fastForward(125000)
  assert.equal(await p.evaluate(() => document.activeElement.id), 'taskInput')
  assert.equal(await p.inputValue('#taskInput'), '保留草稿')
  assert.equal(await due(p, 6).getAttribute('data-level'), 'yellow')
  assert.equal(await due(p, 4).getAttribute('data-level'), 'red')
  assert.match(await due(p, 1).textContent(), /逾期 1 天/)
  await due(p, 6).click()
  await p.click('#clearDue')
  await save(p)
  assert.equal(await due(p, 6).count(), 0)
  await p.click('#taskUndo')
  assert.equal(await due(p, 6).locator('time').getAttribute('datetime'), '2027-01-07')
  await p.click('#taskRedo')
  await row(p, 6).locator('[data-task-menu]').click()
  await p.click('#menu [title="设置截止日期"]')
  await p.click('[data-days="14"]')
  await save(p)
  await p.reload()
  assert.equal(await due(p, 6).getAttribute('data-level'), 'green')
  assert.equal(await due(p, 6).locator('time').getAttribute('datetime'), '2027-01-14')
  await row(p, 6).locator('input').check()
  assert.equal(await due(p, 6).getAttribute('data-level'), 'done')
  await row(p, 6).locator('input').uncheck()
  assert.equal(await due(p, 6).getAttribute('data-level'), 'green')
})

test('旧版清单与无效日期安全恢复，日期草稿按工作区隔离，临时子任务不会写入本地存储', async (t) => {
  const p = await board(t)
  await p.evaluate(() => {
    const data = JSON.parse(localStorage.getItem(KEY))
    data.spaces[0].tasks = [
      { text: '旧任务', done: true },
      { text: '非法日期', due: '2026-02-29', children: 'invalid' },
      { text: '模拟输入', due: '"><img src=x>', children: [null, {}, { text: '闰日', due: '2028-02-29' }] }
    ]
    localStorage.setItem(KEY, JSON.stringify(data))
  })
  await p.reload()
  assert.deepEqual(await names(p), ['旧任务', '非法日期', '模拟输入', '闰日'])
  assert.equal(await p.locator('#taskList img').count(), 0)
  assert.equal(await p.locator('[data-task-due]').count(), 1)
  assert.equal(await due(p, '2.0').locator('time').getAttribute('datetime'), '2028-02-29')
  await p.fill('#taskInput', '仅此页的日期草稿')
  await p.click('#draftDue')
  await p.click('[data-days="7"]')
  await save(p)
  await choose(p, '播客工作室')
  assert.equal(await p.getAttribute('#draftDue', 'data-level'), null)
  await choose(p, 'Atlas')
  assert.equal(await p.getAttribute('#draftDue', 'data-level'), 'yellow')
  assert.equal(await p.inputValue('#taskInput'), '仅此页的日期草稿')
  await row(p, 1).locator('[data-task-menu]').click()
  await p.click('#menu [title="编辑任务"]')
  await p.fill('#taskName', '已修正')
  await p.fill('#taskDue', '2028-02-29')
  await save(p)
  await p.evaluate(() => {
    db.spaces.push({ ...seed(), orcaKey: 'synthetic-temp' })
    switchSpace(db.spaces.length - 1)
  })
  await p.fill('#taskInput', '临时主任务')
  await p.keyboard.press('Enter')
  await addChild(p, '0', '临时子任务', 7)
  assert.doesNotMatch(
    await p.evaluate(() => JSON.stringify(localStorage)),
    /临时[主子]任务|仅此页的日期草稿|synthetic-temp/
  )
  await p.reload()
  assert.deepEqual(await names(p), ['旧任务', '已修正', '模拟输入', '闰日'])
  assert.equal(await due(p, '1').locator('time').getAttribute('datetime'), '2028-02-29')
})

test('夏令时切换仍按本地日历计算，窄屏可触摸新增、改期与折叠', async (t) => {
  const p = await board(t, {
    phone: true,
    time: '2027-03-13T23:10:00-08:00',
    timezoneId: 'America/Los_Angeles'
  })
  await p.locator('[data-task-fold]').first().tap()
  await row(p, '0.1').locator('[data-task-add]').tap()
  await p.fill('#taskName', '手机端录入')
  await p.tap('#duePresets [data-days="3"]')
  assert.equal(await p.inputValue('#taskDue'), '2027-03-16')
  await p.tap('#modal .primary')
  assert.equal(await due(p, '0.1.0').getAttribute('data-level'), 'red')
  await due(p, '0.1.0').tap()
  await p.fill('#taskDue', '2027-03-17')
  await p.tap('#modal .primary')
  assert.equal(await due(p, '0.1.0').getAttribute('data-level'), 'yellow')
  await row(p, '0.1').locator('[data-task-fold]').tap()
  assert.equal(await row(p, '0.1.0').count(), 0)
  await p.reload()
  await p.tap('#showAssist')
  await row(p, '0.1').locator('[data-task-fold]').tap()
  assert.equal(await due(p, '0.1.0').getAttribute('data-level'), 'yellow')
  assert.ok(await p.evaluate(() => taskList.scrollWidth <= taskList.clientWidth))
})
