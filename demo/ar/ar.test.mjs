import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from '../browser.mjs'

const url = new URL('./Threadboard.html', import.meta.url).href
let browser
before(async () => {
  browser = await launch()
})
after(async () => browser?.close())
async function demo(t, width = 1440, height = 900) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'zh-CN', offline: true })
  const p = await context.newPage(),
    errors = [],
    requests = []
  p.setDefaultTimeout(4200)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (request) => requests.push(request.url()))
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [])
    assert.deepEqual(
      requests.filter((r) => r !== url),
      []
    )
  })
  const ready = () => p.waitForSelector('#arNodes [data-team=opt]')
  const click = async (sel) => p.locator(sel).first().click()
  const count = async (sel, n) => assert.equal(await p.locator(sel).count(), n, sel)
  const idle = () => p.waitForFunction(() => !busy && !navigating && !viewing && !writing)
  const scene = (s) => click('#arTabs [data-scene-pick=' + s + ']')
  const space = async (id) => {
    await click('#space')
    await click('[data-space=' + id + ']')
    await p.waitForFunction((id) => w.id === id && !busy, id)
  }
  await p.goto(url)
  await ready()
  return { p, click, count, ready, idle, scene, space }
}

test('offline graph uses valid note-to-turn links, fan-out, internal loops and multi-level units', async (t) => {
  const { p, click, count } = await demo(t)
  await count('.ar-unit', 7)
  await count('[data-agent]', 15)
  const result = await p.evaluate(() => {
    const edges = w.e.filter(activeEdge)
    const groups = new Set(edges.map((e) => rootOf(locate(e.a).c).id))
    return {
      turns: w.cs.flatMap((c) => c.turns).length,
      active: edges.length,
      distinct: new Set(edges.map((e) => e.a + '-' + e.b)).size,
      valid: edges.every((e) => locate(e.a).n?.approved && !locate(e.b).n && locate(e.b).t.id === e.b),
      hasLoop: edges.some((e) => locate(e.a).c === locate(e.b).c),
      groups: groups.size,
      depth: lineage(getCard('A04')).length,
      hasHost: 'orca' in window,
      outs: edges.filter((e) => e.a === 'A01_1a').length
    }
  })
  assert.deepEqual(result, {
    turns: 60,
    active: 105,
    distinct: 105,
    valid: true,
    hasLoop: true,
    groups: 7,
    depth: 2,
    hasHost: false,
    outs: 5
  })
  await click('[data-filter-ar=loop]')
  await count('.ar-route.hot:not(.feedback)', 0)
  await count('.ar-route.hot.feedback', 4)
  await click('[data-filter-ar=opt]')
  await count('[data-team=opt]:not(.ar-muted)', 1)
  await click('[data-filter-ar=all]')
  await click('[data-pair="opt-build"] .ar-badge')
  await count('[data-src]', 6)
  await click('[data-src]')
  assert.equal(await p.getAttribute('body', 'data-scene'), 'canvas')
  assert.ok(await p.evaluate(() => unit('opt').expanded && unit('build').expanded))
})

test('playback, timeline, historical turn drill-down, simulated restore and actual editor navigation', async (t) => {
  const { p, click, count, scene, idle } = await demo(t)
  await click('[data-ar=play]')
  await count('.ar-ticks .done', 1)
  await click('[data-ar=play]')
  await click('[data-ar=next]')
  await count('.ar-ticks .done', 2)
  await click('[data-ar=prev]')
  await click('[data-ar=overview]')
  await click('[data-ar=timeline]')
  await click('#arSheet [data-step="3"]')
  await click('[data-story-turn]')
  await count('#arSheet [data-chat-id=tA12_1][aria-current=true]', 1)
  await click('#arSheet [data-thread=tA05_3]')
  assert.match(await p.textContent('#arSheet .ar-chatbar'), /模拟.*在工作树中恢复.*第 3/)
  await click('#arSheet [aria-current=true] [data-locate]')
  await click('.prompt[data-open=tA05_3]')
  await idle()
  await count('#arSheet [data-chat-id=tA05_3][aria-current=true]', 1)
  assert.match(await p.textContent('#msg'), /示例会话已定位到.*第 3 轮.*用时/)
  await p.keyboard.press('Escape')
  await scene('network')
  await click('[data-team-open=opt]')
  await click('[data-side=in]')
  await click('[data-bloc=opt]')
  await count('#copt.expanded', 1)
  await count('#cimaging:not(.expanded)', 1)
  await click('[data-inside=imaging]')
  await count('#cimaging.expanded #cA04', 1)
})

test('editing, unconfirmed notes, filtering, undo and isolated storage round-trip', async (t) => {
  const { p, click, count, ready, idle, scene, space } = await demo(t)
  await p.evaluate(() => localStorage.setItem('unrelated', 'preserved'))
  await click('[data-ar=guide]')
  await click('[data-lesson="2"]')
  await click('[data-note=tA12_1]')
  await p.fill('#fnote', '核对原图和曝光条件')
  await click('#modal form .primary')
  const note = await p.evaluate(() => locate('tA12_1').t.notes.at(-1).id)
  await count('[data-out="' + note + '"]', 0)
  await click('[data-approve="' + note + '"]')
  await count('[data-out="' + note + '"]', 1)
  await click('[data-ignore-turn=tA12_1]')
  await count('[data-out="' + note + '"]', 0)
  await p.keyboard.press('Control+z')
  await count('[data-out="' + note + '"]', 1)
  await p.keyboard.press('Control+Shift+z')
  await count('[data-out="' + note + '"]', 0)
  await click('[data-ignore-turn=tA12_1]')
  await idle()
  await space('p02')
  assert.equal(await p.evaluate(() => w.e.length), 2)
  await space('practice')
  await count('#cards article', 0)
  await click('#new')
  await p.locator('#menu button').filter({ hasText: '新建本地草稿' }).click()
  await p.fill('#ftitle', '试验卡片')
  await p.fill('#fprompt', '离线记录')
  await click('#modal .primary')
  await idle()
  assert.equal(await p.evaluate(() => w.cs[0].local), true)
  await scene('network')
  await idle()
  await p.reload()
  await ready()
  assert.equal(await p.evaluate(() => locate('tA12_1').t.notes.at(-1).text), '核对原图和曝光条件')
  await click('[data-ar=reset]')
  await Promise.all([p.waitForEvent('load'), click('[data-ar=confirm]')])
  await ready()
  assert.equal(await p.evaluate(() => locate('tA12_1').t.notes.length), 2)
  assert.equal(await p.evaluate(() => localStorage.getItem('unrelated')), 'preserved')
})

test('split view, undoable layout, zoom, search and cross-card connections', async (t) => {
  const { p, click, count, idle, space, scene } = await demo(t)
  await scene('canvas')
  await click('#arNav [data-ar=split]')
  await click('[data-open=tA06_2]')
  await idle()
  await count('#arReader [data-chat-id=tA06_2][aria-current=true]', 1)
  await click('#full')
  assert.equal(await p.locator('#arReader').isVisible(), false)
  await space('p02')
  await click('#layout')
  await click('#restore')
  const before = await p.evaluate(() => cam.z)
  await click('[data-act=minus]')
  assert.ok((await p.evaluate(() => cam.z)) < before)
  await click('[data-act=fit]')
  await click('[data-out=whN1]')
  await click('[data-in=wh4]')
  assert.equal(await p.evaluate(() => w.e.length), 3)
  await click('[data-act=undo]')
  assert.equal(await p.evaluate(() => w.e.length), 2)
  await click('#search')
  await p.fill('#modal input', '九点白场')
  await click('[data-focus=wh5]')
  assert.equal(await p.evaluate(() => chosen), 'B03')
})

test('all overview nodes remain in view, including on portrait screens', async (t) => {
  const { p, click } = await demo(t, 390, 844)
  for (const [width, height] of [
    [390, 844],
    [320, 640],
    [750, 900],
    [1024, 768],
    [1280, 720],
    [1600, 900],
    [1920, 1080]
  ]) {
    await p.setViewportSize({ width, height })
    await p.waitForTimeout(85)
    const checks = await p.evaluate(() => {
      const box = $('#arViewport').getBoundingClientRect()
      const inBounds = $$('.ar-unit').every((node) => {
        const r = node.getBoundingClientRect()
        return (
          r.left >= box.left - 1 &&
          r.right <= box.right + 1 &&
          r.top >= box.top - 1 &&
          r.bottom <= box.bottom + 1
        )
      })
      const clipped = $$('.ar-role-list span,.ar-unit-head strong').filter(
        (n) => n.offsetWidth + 2 < n.scrollWidth
      ).length
      return { inBounds, clipped, horizontal: document.documentElement.scrollWidth > innerWidth }
    })
    assert.deepEqual(checks, { inBounds: true, clipped: 0, horizontal: false }, String(width))
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await click('.ar-mobile-info')
  await click('.ar-panel-x')
  assert.equal(await p.locator('#arInspect').isVisible(), false)
  await click('[data-team-open=mech]')
  await click('[data-bloc=mech]')
  assert.equal(await p.getAttribute('body', 'data-scene'), 'canvas')
})
