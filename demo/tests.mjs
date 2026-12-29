// Run with `node demo/tests.mjs` after `npm ci --prefix qa --ignore-scripts`.
// Fresh browser contexts with synthetic data. Only the bridge case uses loopback HTTP.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { startServer } from './serve.mjs'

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
  ].find((p) => p && existsSync(p))
  if (!executablePath) throw new Error('Set ZHIWANG_BROWSER to the local Chromium executable')
  browser = await chromium.launch({ executablePath, headless: true })
})
after(async () => browser?.close())

const card = (id) => `[data-card="${id}"]`
const title = (id) => `${card(id)} > .head .name`
const output = (id) => `[data-out="${id}"]`
const approve = (id) => `[data-approve="${id}"]`
const ignore = (id) => `[data-ignore="${id}"]`
const ignored = '[data-turn="A1"].turn.ignored'
const wires = '[data-wire]'

async function board(t) {
  const context = await browser.newContext({ viewport: { width: 1680, height: 1080 }, offline: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [], 'uncaught exceptions in demo')
  })
  page.setDefaultTimeout(3000)
  await page.goto(demo)
  await page.evaluate(() => {
    const cs = ['A', 'B', 'C', 'D'].map((id, color) => ({
      id,
      color,
      name: '测试卡片 ' + id,
      model: 'Demo',
      show: [0, 1, 2],
      x: 0,
      y: 0,
      turns: [1, 2].map((i) => ({
        id: id + i,
        prompt: '测试轮次 ' + id + i,
        answer: '',
        read: true,
        notes: [],
        ignored: false
      }))
    }))
    Object.assign(w, { name: '测试工作区', cs, units: [], e: [], cam: null })
    render(true)
  })
  return page
}

async function count(page, selector, expected) {
  assert.equal(await page.locator(selector).count(), expected, selector)
}

async function addNote(page, turn, text) {
  await page.click(`[data-note="${turn}"]`)
  await page.fill('#fnote', text)
  await page.click('#modal form .primary')
  const note = page.locator(`[data-turn="${turn}"] [data-edit]`).filter({ hasText: text })
  const id = await note.getAttribute('data-edit')
  assert.ok(id)
  return id
}

async function makeUnit(page) {
  for (const id of ['A', 'B']) await page.click(title(id), { modifiers: ['Control'] })
  await page.click('[data-act="group"]')
  await page.fill('#ftitle', '单元甲')
  await page.fill('#fmemo', '保留这条备注')
  await page.click('#modal form .primary')
  await page.click('[data-act="fit"]')
}

async function expand(page, open) {
  if (!!(await page.locator('.unit.expanded').count()) !== open) await page.click('[data-inside]')
  await page.click('[data-act="fit"]')
}

async function members(page, expected) {
  const groups = await page.evaluate(() =>
    w.units.map((u) => ({
      name: u.name,
      memo: u.memo,
      cards: [...u.members].sort()
    }))
  )
  assert.deepEqual(
    groups,
    expected.length
      ? [
          {
            name: '单元甲',
            memo: '保留这条备注',
            cards: [...expected].sort()
          }
        ]
      : []
  )
  await count(page, '.unit', expected.length ? 1 : 0)
  for (const id of ['A', 'B', 'C', 'D']) {
    await count(page, `#cards > ${card(id)}`, Number(!expected.includes(id)))
  }
}

async function hitPoint(page, selector) {
  const point = await page.locator(selector).evaluate((element) => {
    const r = element.getBoundingClientRect()
    for (const dy of [0.5, 0.25, 0.75]) {
      for (const dx of [0.5, 0.25, 0.75]) {
        const x = r.x + r.width * dx
        const y = r.y + r.height * dy
        if (element.contains(document.elementFromPoint(x, y))) return { x, y }
      }
    }
  })
  assert.ok(point, 'no unobstructed drag point in ' + selector)
  return point
}

async function drag(page, from, to, cancel = false) {
  const start = await hitPoint(page, from)
  const end = await hitPoint(page, to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 20 })
  await count(page, '.unit.dropTarget', 1)
  assert.ok(await page.locator('#dropHint').isVisible())
  if (cancel) await page.keyboard.press('Escape')
  await page.mouse.up()
  await count(page, '.unit.dropTarget', 0)
  assert.ok(await page.locator('#dropHint').isHidden())
}

async function checkBounds(page) {
  const outer = await page.locator('.unit').boundingBox()
  const boxes = await page
    .locator('.unit .members .card')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()))
  assert.ok(boxes.length > 0)
  for (const [i, a] of boxes.entries()) {
    assert.ok(
      a.left > outer.x &&
        a.top > outer.y &&
        a.right < outer.x + outer.width &&
        a.bottom < outer.y + outer.height,
      'member inside frame'
    )
    for (const b of boxes.slice(i + 1)) {
      assert.ok(
        a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
        'members must not overlap'
      )
    }
  }
}

test('批注默认无输出，逐条确认，整轮忽略，恢复后保留原有确认', async (t) => {
  const p = await board(t)
  const first = await addNote(p, 'A1', '第一条')
  const second = await addNote(p, 'A1', '第二条')
  await count(p, '[data-out]', 0)
  await count(p, ignored, 0)
  await p.click(approve(first))
  await count(p, output(first), 1)
  await count(p, output(second), 0)
  await p.click(ignore(second))
  await count(p, ignored, 1)
  await count(p, '.turn.ignored', 1)
  assert.equal(await p.getAttribute(ignore(first), 'aria-pressed'), 'true')
  assert.equal(await p.getAttribute(approve(first), 'aria-pressed'), 'false')
  assert.equal(await p.locator(ignored).evaluate((row) => getComputedStyle(row).filter), 'grayscale(1)')
  await count(p, '[data-out]', 0)
  await count(p, ignored + ' [data-edit]', 2)
  await p.reload()
  await count(p, ignored, 1)
  await count(p, '[data-out]', 0)
  await p.click(ignore(second))
  await count(p, ignored, 0)
  await count(p, output(first), 1)
  await count(p, output(second), 0)
  await p.click(ignore(first))
  await p.click(approve(second))
  await count(p, ignored, 0)
  await count(p, output(second), 1)
  await p.click(approve(second))
  await count(p, output(second), 0)
  await p.click('[data-act="undo"]')
  await count(p, output(second), 1)
  await p.click('[data-act="redo"]')
  await count(p, output(second), 0)
})

test('旧画布只启用有连线的旧批注，保留手动关闭的输出', async (t) => {
  const p = await board(t)
  await p.evaluate(() => {
    w.cs[0].turns[0].notes = [
      { id: 'used', text: '旧版有连线' },
      { id: 'unused', text: '旧版未使用' },
      { id: 'off', text: '明确关闭输出', approved: false }
    ]
    w.e = [
      { a: 'used', b: 'B1' },
      { a: 'off', b: 'C1' }
    ]
    save()
  })
  await p.reload()
  await count(p, output('used'), 1)
  await count(p, output('unused'), 0)
  await count(p, output('off'), 0)
  await count(p, wires, 1)
  await p.click(approve('off'))
  await count(p, wires, 2)
})

test('暂时关闭输出会隐藏同卡和跨卡连线，重新确认后恢复，忽略支持撤销', async (t) => {
  const p = await board(t)
  const note = await addNote(p, 'A1', '本地与外部引用')
  await p.click(approve(note))
  for (const target of ['A2', 'C1']) {
    await p.click(output(note))
    await p.click(`[data-in="${target}"]`)
  }
  await count(p, '.localLinks ' + wires, 1)
  await count(p, '#wires ' + wires, 1)
  await p.click(approve(note))
  await count(p, wires, 0)
  await p.reload()
  await count(p, wires, 0)
  await p.click(approve(note))
  await count(p, wires, 2)
  await p.click(ignore(note))
  await count(p, wires, 0)
  await p.click('[data-act="undo"]')
  await count(p, wires, 2)
  await count(p, ignored, 0)
  await p.click('[data-act="redo"]')
  await count(p, wires, 0)
  await p.click(ignore(note))
  await count(p, '.localLinks ' + wires, 1)
  await count(p, '#wires ' + wires, 1)
})

test('收起单元仅汇总确认过的输出，忽略后不显示该轮的输出', async (t) => {
  const p = await board(t)
  const first = await addNote(p, 'A1', '待选')
  const second = await addNote(p, 'A1', '可用')
  await p.click(approve(second))
  await makeUnit(p)
  await expand(p, false)
  await count(p, '.unit ' + output(first), 0)
  await count(p, '.unit ' + output(second), 1)
  await expand(p, true)
  await p.click(ignore(first))
  await expand(p, false)
  await count(p, '.unit [data-out]', 0)
  await expand(p, true)
  await count(p, ignored, 1)
})

for (const open of [false, true]) {
  test(`拖入${open ? '展开' : '收起'}单元，撤销、重做和刷新后保持成员及备注`, async (t) => {
    const p = await board(t)
    await makeUnit(p)
    await expand(p, open)
    await members(p, 'AB')
    await drag(p, title('C'), '.unit', true)
    await members(p, 'AB')
    await drag(p, title('C'), '.unit')
    await members(p, 'ABC')
    await p.click('[data-act="undo"]')
    await members(p, 'AB')
    await p.click('[data-act="redo"]')
    await members(p, 'ABC')
    await p.reload()
    await members(p, 'ABC')
    await expand(p, true)
    await checkBounds(p)
    await count(p, '.members [data-detach]', 3)
    await count(p, card('D') + ' [data-detach]', 0)
    await p.click('[data-detach="C"]')
    await members(p, 'AB')
    await p.click('[data-act="undo"]')
    await members(p, 'ABC')
    await p.click('[data-act="redo"]')
    await members(p, 'AB')
    await expand(p, true)
    await checkBounds(p)
  })
}

test('脱离单元后卡片与连线保留，最后一张移出后清理空单元', async (t) => {
  const p = await board(t)
  const note = await addNote(p, 'A1', '始终保留')
  await p.click(approve(note))
  await p.click(output(note))
  await p.click('[data-in="B1"]')
  await makeUnit(p)
  await expand(p, true)
  await count(p, wires, 1)
  await p.click('[data-detach="A"]')
  await members(p, 'B')
  await count(p, wires, 1)
  await expand(p, true)
  await p.click('[data-detach="B"]')
  await members(p, '')
  await p.reload()
  await members(p, '')
  await count(p, wires, 1)
  await count(p, output(note), 1)
  await count(p, '.card', 4)
})

test('缩小后拖入带有连线的卡片，切换工作区不串用单元或端口', async (t) => {
  const p = await board(t)
  const note = await addNote(p, 'C1', '跨组引用')
  await p.click(approve(note))
  await p.click(output(note))
  await p.click('[data-in="A2"]')
  await makeUnit(p)
  await expand(p, true)
  await p.click('[data-act="minus"]')
  await p.click('[data-act="minus"]')
  await drag(p, title('C'), '.unit')
  await members(p, 'ABC')
  await expand(p, true)
  await count(p, wires, 1)
  await checkBounds(p)
  await p.click('#space')
  await p.click('#menu [data-item="1"]')
  await count(p, output(note), 0)
  await count(p, '.unit', 0)
  await p.click('#space')
  await p.click('#menu [data-item="0"]')
  await members(p, 'ABC')
  await count(p, wires, 1)
  await count(p, output(note), 1)
  await p.click('[data-detach="C"]')
  await members(p, 'AB')
  await count(p, wires, 1)
})

test('导入同名工作树，点击编号、提示词或箭头，只有确认原聊天和轮次后才标已读', async (t) => {
  const worktrees = ['first', 'second'].map((id, i) => ({
    worktreeId: id + '::/synthetic',
    address: { environment: 'local', worktree: 'id:' + id + '::/synthetic' },
    hostId: 'local',
    workspaceKind: 'git',
    isActive: i === 0,
    isArchived: false,
    displayName: '同名项目',
    branch: 'main'
  }))
  const target = worktrees[1].worktreeId
  let confirm = false
  let open = false
  let outcome = 'turn'
  const navigations = []
  const requests = []
  async function cli(args) {
    if (args[1] === 'ps') return { worktrees }
    if (args[0] === 'status') return { app: { running: true, pid: 525 } }
    if (args[0] === 'window')
      return {
        windows: [
          {
            kind: 'main',
            live: true,
            focused: true,
            view: { activeWorkspace: { hostId: 'local', workspaceKey: target } }
          }
        ]
      }
    if (args[0] === 'agent')
      return {
        agents: open
          ? [
              {
                kind: 'chat',
                hostId: 'local',
                orcaSessionId: 'synthetic-closed-chat',
                worktreeId: target,
                title: '临时会话'
              }
            ]
          : []
      }
    requests.push(args)
    if (confirm) for (const w of worktrees) w.isActive = w.worktreeId === target
    return { activated: true, worktreeId: target }
  }
  const prompt = '<b>临时提示词</b>'
  const journal = (fn) =>
    fn({
      prepare: () => ({
        all: (wid) => [
          {
            sid: 'synthetic-closed-chat',
            epoch: 1,
            mid: 'm1',
            title: '临时会话',
            provider: 'codex',
            blocks: JSON.stringify([{ type: 'text', text: wid === target ? prompt : '其他项目' }])
          }
        ]
      })
    })
  const { server, url } = await startServer({
    cli,
    journal,
    timeout: 0,
    navigate: async (target) => {
      navigations.push(target)
      if (!target.open) {
        open = true
        return 'requested'
      }
      return outcome
    }
  })
  const context = await browser.newContext()
  t.after(async () => {
    await context.close()
    server.close()
  })
  const p = await context.newPage()
  p.setDefaultTimeout(4800)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url)
  assert.equal(new URL(p.url()).hash, '')
  await p.click('#orcaTrees')
  await p.waitForSelector('[data-tree]')
  const labels = await p.locator('[data-tree]').evaluateAll((nodes) => nodes.map((b) => b.title))
  assert.equal(labels.length, 2)
  assert.notEqual(labels[0], labels[1])
  await p.locator('[data-tree]').nth(1).click()
  await p.waitForSelector('#orcaTrees[data-live=true]')
  assert.equal(await p.textContent('.prompt'), prompt)
  await count(p, '.prompt b', 0)
  await p.click('.prompt')
  await p.waitForFunction(() => document.querySelector('#msg').textContent.includes('未确认'))
  await count(p, '.turn.s0', 1)
  await count(p, '#detail[open]', 0)
  assert.deepEqual(navigations, [])
  confirm = true
  await p.click('.num')
  await p.waitForFunction(() => document.querySelector('#msg').textContent.includes('未确认目标轮次'))
  await count(p, '.turn.s0', 1)
  assert.deepEqual(
    navigations.map((n) => n.open),
    [false, true]
  )
  assert.deepEqual(navigations[0].historyIds, ['synthetic-closed-chat'])
  assert.equal(navigations[1].text, prompt)
  // Old servers only returned the worktree acknowledgement. A different
  // chat or turn in a newer reply must not mark this one as read either.
  for (const [reply, expected] of [
    [{ active: true }, '已打开目标聊天'],
    [{ active: true, chat: true, located: true, cardId: 'unrelated' }, '已打开目标聊天'],
    [{ active: true, chat: true, located: true, turnId: 'unrelated' }, '已定位到目标轮次']
  ]) {
    await p.route(
      '**/activate',
      (route) => {
        const request = route.request().postDataJSON()
        return route.fulfill({ json: reply.chat ? { ...request, ...reply } : { key: request.key, ...reply } })
      },
      { times: 1 }
    )
    await p.click('.prompt')
    await p.waitForFunction((expected) => {
      const msg = document.querySelector('#msg')
      return (
        msg.dataset.state === 'error' &&
        msg.textContent.includes(expected) &&
        !document.querySelector('[aria-busy=true]')
      )
    }, expected)
    await count(p, '.turn.s0', 1)
  }
  outcome = 'located'
  await p.click('.turn .open')
  await p.waitForSelector('.turn.s1')
  await count(p, '[aria-busy="true"]', 0)
  assert.match(await p.textContent('#msg'), /已定位到.*第 1 轮.*用时 \d+\.\d{2} 秒/)
  assert.deepEqual(
    navigations.map((n) => n.open),
    [false, true, true]
  )
  assert.deepEqual(requests, Array(2).fill(['worktree', 'activate', '--worktree', 'id:' + target]))
  await addNote(p, await p.locator('.turn').getAttribute('data-turn'), '临时批注')
  await p.click('#space')
  await p.click('#menu [data-item="0"]')
  const saved = await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
  assert.doesNotMatch(saved, /临时提示词|临时会话|临时批注|同名项目|synthetic/)
  await p.reload()
  await count(p, '#orcaTrees[data-live=false]', 1)
  await p.click('#space')
  assert.doesNotMatch(await p.textContent('#menu'), /同名项目/)
  assert.deepEqual(errors, [])
})
