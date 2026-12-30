// Run with node --test demo/turn-review.test.mjs. No installed plugin or personal data.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'
import { startServer } from './serve.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => browser?.close())

async function board(t, width = 1480, url) {
  const context = await browser.newContext({ viewport: { width, height: 960 }, offline: !url, locale: 'zh-CN' })
  const p = await context.newPage()
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [])
  })
  p.setDefaultTimeout(4000)
  await p.goto(url || new URL('./Threadboard.html', import.meta.url).href)
  return p
}

const counts = (card) => card.locator(':scope > .group b').allTextContents()
const stats = (p) => p.evaluate(() => ({ undo: undo.length, redo: redo.length }))
const key = (p, code) => p.keyboard.press(code)
const close = async (p) => {
  await key(p, 'Escape')
  await p.waitForSelector('dialog[open]', { state: 'hidden' })
}

// Use viewport coordinates as well as Playwright's keyboard and locator actions.
async function mouse(p, item) {
  const box = await item.boundingBox()
  assert.ok(box)
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 })
  await p.mouse.down()
  await p.mouse.up()
}

test('离线轮次链接、编号和箭头共用阅读状态，回车、批注、删除、撤销与刷新一致', async (t) => {
  const p = await board(t)
  const card = p.locator('#cards > .card:not(.unit)').filter({ hasText: '前端开发与联调' })
  const link = card.locator('.turn.s0 .prompt').first()
  const id = await link.getAttribute('data-open')
  const row = card.locator(`[data-turn="${id}"]`)
  const url = p.url()
  assert.deepEqual(await counts(card), ['2', '1', '1'])
  await mouse(p, link)
  assert.equal(p.url(), url)
  assert.equal(await p.locator('#detail[open] .focused .row small').textContent(), '未批注')
  assert.deepEqual(await counts(card), ['1', '2', '1'])
  assert.equal(await row.locator('.open').count(), 0)
  assert.equal(await row.locator('.addnote').count(), 1)
  assert.equal(await row.locator('.port.in.live').count(), 1)
  assert.equal(await row.locator('.out').count(), 0)
  await close(p)
  await row.locator('.num').press('Enter')
  await close(p)
  assert.deepEqual(await stats(p), { undo: 1, redo: 0 })
  await key(p, 'Control+z')
  assert.deepEqual(await counts(card), ['2', '1', '1'])
  await row.locator('.open').press('Space')
  await p.locator('#detail .focused [data-note]').click()
  await p.keyboard.type('review')
  await key(p, 'Control+Enter')
  await key(p, 'Control+Enter')
  assert.equal(await row.locator('.note').count(), 1, 'an already closed form must not submit twice')
  assert.deepEqual(await counts(card), ['1', '1', '2'])
  await close(p)
  await row.locator('.num').click({ modifiers: ['Alt'] })
  assert.equal(await p.locator('dialog[open]').count(), 0)
  assert.deepEqual(await counts(card), ['1', '1', '2'])
  await row.locator('[data-edit]').click()
  await p.click('#removeNote')
  await p.click('#modal form .primary')
  assert.deepEqual(await counts(card), ['1', '2', '1'])
  await p.reload()
  assert.equal(await row.locator('.addnote').count(), 1)
  assert.deepEqual(await counts(card), ['1', '2', '1'])
  await row.locator('.num').click({ modifiers: ['Alt'] })
  assert.deepEqual(await counts(card), ['2', '1', '1'])
  assert.equal(await p.locator('dialog[open]').count(), 0)
  await key(p, 'Control+z')
  await key(p, 'Control+Shift+z')
  assert.equal(await row.locator('.open').count(), 1)
})

test('收起单元中的输入是阅读入口，折叠的未批注不会吞掉目标，批注输出只定位', async (t) => {
  const p = await board(t)
  const unit = p.locator('#cards > .unit')
  await unit.locator('[data-unfold="0"]').click()
  await unit.locator('[data-filter="1"]').click()
  const before = await counts(unit)
  const original = await p.evaluate(() => JSON.stringify([w.e, w.units.map((g) => g.controls)]))
  const pin = unit.locator('[data-pin].s0').first()
  const id = await pin.getAttribute('data-pin')
  await mouse(p, pin)
  assert.equal(await p.locator('#detail[open] .focused').count(), 1)
  await close(p)
  assert.equal(await unit.locator(`[data-pin="${id}"].s1`).count(), 1)
  assert.equal(await p.locator('.unit.expanded').count(), 0)
  assert.deepEqual(await counts(unit), [String(+before[0] - 1), String(+before[1] + 1), before[2]])
  assert.equal(await p.evaluate(() => JSON.stringify([w.e, w.units.map((g) => g.controls)])), original)
  await key(p, 'Control+z')
  assert.deepEqual(await counts(unit), before)
  assert.equal(await unit.locator('[data-summary="1"]').count(), 1)
  await key(p, 'Control+Shift+z')
  await unit.locator('[data-inside]').click()
  const child = unit.locator('.unit')
  assert.equal(await child.locator(`[data-pin="${id}"].s1`).count(), 1)
  assert.equal(
    await unit.locator('.card:not(.unit) [data-summary="1"]').count(),
    1,
    'unrelated branch stays folded'
  )
  await child.locator('.pinOutputs [data-pin]').first().click()
  assert.equal(await p.locator('dialog[open]').count(), 0)
  assert.equal(await p.locator('.unit.expanded').count(), 2)
  assert.equal(await p.locator(`[data-turn="${id}"].s1`).count(), 1)
})

test('搜索、忽略、框选和定位不算阅读，窄视口中可以键盘打开并回到原轮', async (t) => {
  const p = await board(t, 410)
  await key(p, '/')
  await p.locator('#modal input').fill('离线状态下')
  const result = p.locator('#modal [data-focus]')
  const id = await result.getAttribute('data-focus')
  await result.press('Enter')
  const row = p.locator(`[data-turn="${id}"]`)
  const link = row.locator('.prompt')
  await link.click({ modifiers: ['Control'] })
  assert.equal(await p.locator('.card.marked').count(), 1)
  await key(p, 'Escape')
  await row.locator('.ignoreTurn').click()
  assert.equal(await row.locator('.open').count(), 1)
  assert.equal(await p.locator('dialog[open]').count(), 0)
  await link.press('Enter')
  await close(p)
  assert.equal(await row.locator('.ignoreTurn').getAttribute('aria-pressed'), 'true')
  assert.equal(await row.locator('.addnote').count(), 1)
  assert.equal(await link.evaluate((el) => document.activeElement === el), true)
  await row.locator('.ignoreTurn').click()
  assert.equal(await row.locator('.addnote').count(), 1)
})

test('从连线菜单和详情依次阅读两个轮次，同卡和跨单元连线都保留', async (t) => {
  const p = await board(t)
  const card = p.locator('#cards > .card:not(.unit)').filter({ hasText: '前端开发与联调' })
  await card.locator('[data-approve]').click()
  const source = card.locator('[data-out]')
  const input = card.locator('.turn.s0 [data-in]').first()
  await source.click()
  await input.click()
  const wire = card.locator('.localLinks .wire')
  const links = await p.evaluate(() => w.e)
  const external = await p.locator('#wires .wire').count()
  const point = await wire.evaluate((line) => {
    const middle = line.getPointAtLength(line.getTotalLength() / 2).matrixTransform(line.getScreenCTM())
    return [middle.x, middle.y]
  })
  await p.mouse.click(...point)
  await p.locator('#menu button').filter({ hasText: '查看目标轮次' }).click()
  assert.deepEqual(await counts(card), ['1', '2', '1'])
  await p.locator('#detail [data-open]').press('Enter')
  await close(p)
  assert.deepEqual(await counts(card), ['0', '3', '1'])
  assert.equal(await card.locator('[data-filter="0"]').isDisabled(), true)
  await key(p, 'Control+z')
  assert.deepEqual(await counts(card), ['1', '2', '1'])
  assert.equal(await wire.count(), 1)
  assert.equal(await p.locator('#wires .wire').count(), external)
  assert.deepEqual(await p.evaluate(() => w.e), links)
  assert.equal(await card.locator('.turn.s1 [data-out]').count(), 0)
})

test('主画布阅读后点左上角返回、浏览器后退或 Alt+左，恢复同一轮的未批注和加号', async (t) => {
  const p = await board(t)
  const card = p.locator('#cards > .card:not(.unit)').filter({ hasText: '前端开发与联调' })
  const id = await card.locator('.turn.s0 .prompt').first().getAttribute('data-open')
  const row = card.locator('[data-turn="' + id + '"]')
  const camera = await p.evaluate(() => ({ ...cam }))
  const before = await p.locator('#reviewModes b').allTextContents()
  const wires = await p.evaluate(() => w.e)
  for (const how of ['button', 'browser', 'key']) {
    await mouse(p, row.locator('.prompt'))
    await p.waitForSelector('#detail[open]')
    // Emulate a cached editor DOM and model restored from before the worker's write.
    await p.evaluate((id) => {
      const { t } = locate(id)
      t.read = false
      refreshing = true
      try {
        render()
      } finally {
        refreshing = false
      }
    }, id)
    assert.equal(await row.locator('.addnote').count(), 0)
    if (how === 'button') await mouse(p, p.locator('#returnFromChat'))
    else if (how === 'browser') await p.goBack()
    else await key(p, 'Alt+ArrowLeft')
    await p.waitForSelector('#detail[open]', { state: 'hidden' })
    await row.locator('.addnote').waitFor()
    assert.deepEqual(await counts(card), ['1', '2', '1'])
    assert.equal(await row.locator('[data-out]').count(), 0)
    assert.equal(await row.locator('.open').count(), 0)
    assert.deepEqual(await p.locator('#reviewModes b').allTextContents(), [
      String(+before[0] - 1),
      String(+before[1] + 1),
      before[2]
    ])
    assert.deepEqual(await p.evaluate(() => w.e), wires)
    assert.deepEqual(await p.evaluate(() => cam), camera)
    await key(p, 'Control+z')
    assert.deepEqual(await counts(card), ['2', '1', '1'])
  }
})

test('另一页确认后收不到通知，返回原画布主动补读，保留任务草稿与缩放', async (t) => {
  const p = await board(t)
  await p.fill('#taskInput', '保留草稿')
  await p.click('[data-act=plus]')
  await p.waitForTimeout(250)
  const camera = await p.evaluate(() => ({ ...cam }))
  const id = await p.locator('.turn.s0 .prompt').first().getAttribute('data-open')
  // Headless Chromium can focus either tab while a second page is being created.
  // Simulate a suspended editor explicitly until the host restores that page.
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true)
  })
  const chat = await p.context().newPage()
  try {
    await chat.goto(p.url())
    await chat.click('[data-turn="' + id + '"] .prompt')
    await chat.waitForSelector('#detail[open]')
    assert.equal(await p.locator('[data-turn="' + id + '"].s0').count(), 1)
    await p.bringToFront()
    await p.evaluate(() => {
      delete document.hidden
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
    })
    await p.locator('[data-turn="' + id + '"].s1 .addnote').waitFor()
    assert.deepEqual(await p.evaluate(() => cam), camera)
    assert.equal(await p.inputValue('#taskInput'), '保留草稿')
    await p.reload()
    assert.equal(await p.locator('[data-turn="' + id + '"].s1').count(), 1)
  } finally {
    await chat.close()
  }
})

test('返回画布仅补查同一次成功确认，跳转尚未结束、旧回执和重复通知不误标', async (t) => {
  const { p, start, read, requests, reply } = await connected(t)
  let valid = false,
    checks = 0
  await p.route('**/review', async (route) => {
    const requestId = route.request().postDataJSON().requestId
    ++checks
    const result = { active: true, key: 'first', cardId: 'A', chat: true, located: true, turnId: 'A1' }
    await route.fulfill({ json: { requestId: valid ? requestId : 'bad', result } })
  })
  await start()
  const id = requests[0].request().headers()['x-zhiwang-request']
  assert.match(id, /^[0-9a-f]{32}$/)
  const back = () =>
    p.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })))
  await Promise.all([p.waitForResponse('**/review'), back()])
  assert.equal(await read(), 0)
  valid = true
  await back()
  await p.waitForSelector('[data-turn=A1].s1 .addnote')
  assert.equal(await read(), 1)
  const history = await stats(p)
  await reply()
  await back()
  await p.waitForTimeout(100)
  assert.equal(checks, 2)
  assert.deepEqual(await stats(p), history)
  assert.equal(await p.evaluate(() => localStorage.getItem(KEY).includes('同文轮次')), false)
  await key(p, 'Control+z')
  assert.equal(await read(), 0)
  await back()
  await p.waitForTimeout(80)
  assert.equal(await read(), 0)
})

// The local bridge delivers deterministic replies. Hold a click in flight until
// a real keyboard or pointer operation has changed the view that issued it.
async function connected(t) {
  const deny = () => {
    throw Error('Unexpected host access')
  }
  const { server, url } = await startServer({ cli: deny, journal: deny, navigate: deny })
  t.after(() => server.close())
  const p = await board(t, 1480, url)
  const keys = ['first', 'second']
  const requests = []
  await p.route('**/worktrees', (route) =>
    route.fulfill({
      json: { worktrees: keys.map((key) => ({ key, name: '临时画布 ' + key })) }
    })
  )
  await p.route('**/cards', (route) =>
    route.fulfill({
      json: {
        cards: ['A', 'B'].map((id) => ({
          id,
          name: '合成聊天 ' + id,
          model: 'Demo',
          turns: [1, 2].map((i) => ({ id: id + i, prompt: '同文轮次' }))
        }))
      }
    })
  )
  await p.route('**/activate', (route) => {
    requests.push(route)
  })
  async function load(key) {
    await p.click('#orcaTrees')
    await p.click(`[data-tree="${key}"]`)
    await p.waitForFunction((key) => w.orcaKey === key, key)
  }
  await load(keys[0])
  async function reply(partial = {}) {
    const route = requests.shift()
    assert.ok(route, 'expected a turn request')
    const request = route.request().postDataJSON()
    await route.fulfill({ json: { ...request, active: true, chat: true, located: true, ...partial } })
    await p.waitForFunction(() => !navigating)
    return request
  }
  const link = p.locator('.prompt[data-open=A1]')
  const read = () => p.locator('[data-turn=A1].s1 .addnote').count()
  const start = async (item = link) => {
    await Promise.all([p.waitForRequest('**/activate'), mouse(p, item)])
    await p.waitForSelector('#cards [aria-busy=true]')
  }
  return { p, load, start, link, read, reply, requests }
}

test('等待确认时撤销其他操作并重绘，确认按稳定标识更新同文轮次，重试不重复计数', async (t) => {
  const { p, start, link, read, reply, requests } = await connected(t)
  await p.click('[data-ignore-turn=B2]')
  await start()
  await key(p, 'Control+z')
  assert.equal(await read(), 0)
  assert.equal(await link.getAttribute('aria-busy'), 'true')
  await link.press('Enter')
  assert.equal(requests.length, 1)
  assert.deepEqual(await reply(), { key: 'first', cardId: 'A', turnId: 'A1' })
  assert.equal(await read(), 1)
  assert.equal(await p.locator('[aria-busy=true]').count(), 0)
  assert.equal(await p.locator('.turn.s0').count(), 3)
  assert.deepEqual(await stats(p), { undo: 1, redo: 0 })
  await start()
  await reply()
  assert.deepEqual(await stats(p), { undo: 1, redo: 0 })
  await key(p, 'Control+z')
  assert.equal(await read(), 0)
  assert.equal(await p.locator('.turn.ignored').count(), 0)
})

test('确认晚于工作区切换，只修改发起工作树，不污染另一棵同名同号树的历史或存储', async (t) => {
  const { p, start, load, read, reply } = await connected(t)
  await start()
  await load('second')
  await p.click('[data-ignore-turn=B2]')
  const snapshot = await p.evaluate(() => JSON.stringify([w, undo, redo, cam, $('#msg').textContent]))
  await reply()
  assert.equal(await read(), 0)
  assert.equal(await p.evaluate(() => JSON.stringify([w, undo, redo, cam, $('#msg').textContent])), snapshot)
  await load('first')
  assert.equal(await read(), 1)
  assert.match(await p.textContent('#msg[data-state=located]'), /未批注/)
  await key(p, 'Control+z')
  assert.equal(await read(), 0)
  await key(p, 'Control+Shift+z')
  assert.equal(await read(), 1)
  await load('second')
  assert.equal(await read(), 0)
  assert.equal(await p.locator('.turn.ignored').count(), 1)
  assert.deepEqual(await stats(p), { undo: 1, redo: 0 })
  assert.doesNotMatch(
    await p.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
    /合成聊天|同文轮次|临时画布/
  )
  await p.reload()
  assert.equal(await p.locator('#orcaTrees[data-live=false]').count(), 1)
})

test('收到错误工作树、聊天或轮次的回执不改未读，手动标记优先于迟到的确认', async (t) => {
  const { p, start, read, reply, requests } = await connected(t)
  const num = p.locator('.num[data-open=A1]')
  for (const invalid of [{ key: 'second' }, { cardId: 'B' }, { turnId: 'A2' }, { located: false }]) {
    await start(num)
    await reply(invalid)
    assert.equal(await p.locator('#msg[data-state=error]').count(), 1)
    assert.equal(await read(), 0)
    assert.deepEqual(await stats(p), { undo: 0, redo: 0 })
    assert.equal(await p.locator('[aria-busy=true]').count(), 0)
  }
  await start(p.locator('.open[data-open=A1]'))
  await num.click({ modifiers: ['Alt'] })
  assert.equal(await read(), 1)
  await num.click({ modifiers: ['Alt'] })
  assert.equal(await read(), 0)
  await reply()
  assert.equal(await read(), 0)
  assert.equal(requests.length, 0)
  assert.deepEqual(await stats(p), { undo: 2, redo: 0 })
})

test('收起未批注后从单元输入打开，单元计数和子卡片同步，批注分类不降级', async (t) => {
  const { p, start, reply } = await connected(t)
  await start(p.locator('[data-open=B1].open'))
  await reply()
  for (const id of ['A', 'B']) await p.click(`[data-card=${id}] .head .name`, { modifiers: ['Control'] })
  await key(p, 'Control+g')
  await p.fill('#ftitle', '读写检查')
  await key(p, 'Control+Enter')
  const unit = p.locator('#cards > .unit')
  await unit.locator('[data-filter="1"]').click()
  const pin = p.locator('[data-pin=A1]')
  await start(pin)
  await reply()
  assert.equal(await p.locator('[data-pin=A1].s1').count(), 1)
  assert.deepEqual(await counts(unit), ['2', '2', '0'])
  await unit.locator('[data-inside]').click()
  await p.click('[data-note=A1]')
  await p.fill('#fnote', '独立批注')
  await key(p, 'Control+Enter')
  const original = await stats(p)
  await start()
  await reply()
  assert.equal(await p.locator('.turn.s2[data-turn=A1] .note').count(), 1)
  assert.deepEqual(await stats(p), original)
})

test('长会话展开未批注时，刚读过的轮次留在视口，缩放、撤销和重做均可用', async (t) => {
  const p = await board(t)
  await p.evaluate(() => {
    const turns = Array.from({ length: 50 }, (_, i) => ({
      ...turn('合成轮次 ' + i, '回复', [], i < 49),
      id: 'turn' + i
    }))
    w.cs = [card('长会话', 0, turns, [0, 2])]
    w.units = []
    w.e = []
    render(true)
  })
  const link = p.locator('[data-turn=turn49] .prompt')
  await link.hover()
  const oldZoom = await p.textContent('#zoomText')
  await p.mouse.wheel(0, 140)
  await p.waitForFunction((z) => $('#zoomText').textContent !== z, oldZoom)
  const before = await link.boundingBox()
  const zoom = await p.textContent('#zoomText')
  await mouse(p, link)
  await close(p)
  const check = async () => {
    const after = await link.boundingBox()
    assert.ok(Math.abs(after.y - before.y) < 2, 'reading moved the target away from its original position')
    assert.equal(await p.textContent('#zoomText'), zoom)
  }
  await check()
  await key(p, 'Control+z')
  await check()
  await key(p, 'Control+Shift+z')
  await check()
  await p.locator('#cards [data-note=turn49]').click()
  assert.equal(await p.locator('#modal[open] #fnote').count(), 1)
})

test('拖动中确认后按 Esc，取消移动但保留已读，原来的撤销点不会被吃掉', async (t) => {
  const { p, start, read, requests } = await connected(t)
  await p.click('[data-ignore-turn=B1]')
  const title = p.locator('[data-card=B] .head .name')
  const original = await title.boundingBox()
  await start()
  await p.mouse.move(original.x + 12, original.y + 10)
  await p.mouse.down()
  await p.mouse.move(original.x + 100, original.y + 45, { steps: 9 })
  assert.equal(await p.locator('.card.dragging').count(), 1)
  const route = requests.shift()
  await route.fulfill({
    json: { ...route.request().postDataJSON(), active: true, chat: true, located: true }
  })
  await p.waitForFunction(() => navigating?.done || !navigating)
  await key(p, 'Escape')
  await p.mouse.up()
  await p.waitForFunction(() => !navigating)
  assert.equal(await read(), 1)
  assert.deepEqual(await title.boundingBox(), original)
  assert.deepEqual(await stats(p), { undo: 2, redo: 0 })
  await key(p, 'Control+z')
  assert.equal(await read(), 0)
  assert.equal(await p.locator('.turn.ignored').count(), 1)
  await key(p, 'Control+z')
  assert.equal(await p.locator('.turn.ignored').count(), 0)
})

test('等待期间移除目标或收到失败回执，不会把旁边的同文轮次标为已读', async (t) => {
  const { p, start, reply, requests, load } = await connected(t)
  await start()
  await p.click('[data-more=A]')
  await p.locator('#menu button').filter({ hasText: '移除会话' }).click()
  await p.click('#modal form .primary')
  await reply()
  assert.equal(await p.locator('.turn.s0').count(), 2)
  assert.equal(await p.locator('#msg[data-state=error]').count(), 1)
  await key(p, 'Control+z')
  assert.equal(await p.locator('.turn.s0').count(), 4)
  await start()
  await load('second')
  await requests.shift().abort()
  await p.waitForFunction(() => !navigating)
  assert.equal(await p.locator('#msg[data-state=error]').count(), 0)
  await load('first')
  assert.equal(await p.locator('.turn.s0').count(), 4)
  assert.match(await p.textContent('#msg[data-state=error]'), /仍为未读.*Alt/)
  assert.equal(await p.locator('[aria-busy=true]').count(), 0)
  assert.deepEqual(await stats(p), { undo: 0, redo: 1 })
})
