import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, session, mockBridge, boards } from './harness.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => {
  await browser?.close()
})
const scenario = (label, fn, opts = {}) =>
  test(label, async () => {
    const ui = await session(browser, mockBridge(), opts)
    try {
      await fn(ui)
      await ui.done()
    } catch (e) {
      console.error(ui.errors)
      await ui.context.close()
      throw e
    }
  })
const n = (p, sel) => p.locator(sel).count()
const close = (a, b, tolerance = 1.8) => assert.ok(Math.abs(a - b) <= tolerance, a + ' not near ' + b)
const coordinates = () => ({ nodes: nodes().map((c) => [c.id, c.x, c.y]), cam: { ...cam } })
const snapshot = () => ({
  e: w.e.length,
  states: w.cs.map((c) => c.turns.map(group)),
  notes: w.cs.flatMap((c) => c.turns.flatMap((t) => t.notes.map((n) => n.text)))
})
const safeBounds = async (p, sel) => {
  let b = await p.locator(sel).boundingBox()
  let v = p.viewportSize()
  assert.ok(
    b && b.x >= -1 && b.x + b.width <= v.width + 1 && b.y >= -1 && b.y + b.height <= v.height + 1,
    sel + ' ' + JSON.stringify(b)
  )
}
const toggleUnit = async (u, id) => {
  await u.zoomFit()
  await u.click('[data-inside="' + id + '"]')
  await u.zoomFit()
}
const menuAction = async (u, selector, label) => {
  await u.click(selector)
  const menu = await u.p.locator('#menu').innerText()
  assert.doesNotMatch(menu, /收起(工作)?单元/)
  await u.choose(label)
  return menu
}

scenario(
  'ignore without a note, persist, hide, expand all, show and restore without opening Orca',
  async (u) => {
    const { p, bridge, click, bounds, idle, read } = u
    const eye = '.ignoreTurn[data-ignore-turn="talpha1"]'
    const turn = '[data-turn="talpha1"]'
    const cardMenu = '[data-more="calpha"]'
    const rightOf = async (selector) => {
      const left = await bounds(selector)
      const right = await bounds(eye)
      assert.ok(right.x >= left.x + left.width - 1)
      close(right.y + right.height / 2, left.y + left.height / 2)
    }
    await rightOf(turn + ' button[data-open]')
    const closedEye = await p.locator(eye + ' svg').innerHTML()
    assert.ok(closedEye.trim())
    assert.match(await p.getAttribute(eye, 'aria-label'), /忽略/)
    await click(eye)
    assert.equal(await n(p, turn + '.ignored.s0'), 1)
    assert.notEqual(await p.locator(eye + ' svg').innerHTML(), closedEye)
    assert.match(await p.getAttribute(eye, 'aria-label'), /恢复/)
    assert.equal(await p.getAttribute(eye, 'aria-pressed'), 'true')
    assert.match(await p.locator(turn).evaluate((el) => getComputedStyle(el).filter), /grayscale/)
    await idle()
    await p.reload()
    await u.ready()
    assert.equal(await n(p, turn + '.ignored'), 1)
    await menuAction(u, cardMenu, '隐藏忽略轮次')
    await menuAction(u, cardMenu, '展开全部轮次')
    assert.equal(await n(p, turn), 0)
    await menuAction(u, cardMenu, '显示忽略轮次')
    await click(eye)
    assert.equal(await n(p, turn + '.ignored'), 0)
    assert.equal(await p.locator(eye + ' svg').innerHTML(), closedEye)
    assert.equal(await p.getAttribute(eye, 'aria-pressed'), 'false')
    await click('[data-read=talpha1]', { modifiers: ['Alt'] })
    await rightOf('[data-note=talpha1]')
    await p.locator(eye).press('Enter')
    assert.equal(await n(p, turn + '.ignored.s1'), 1)
    await click('[data-act=undo]')
    assert.equal(await n(p, turn + '.ignored'), 0)
    assert.deepEqual((await read(snapshot)).notes, [])
    assert.deepEqual(bridge.opened, [])
  }
)

scenario(
  'approval belongs to a note, both ignore controls pause and restore all outputs on a turn',
  async (u) => {
    const { p, note, click, idle, read, wire } = u
    const first = await note('talpha1', '指定输出')
    const second = await note('talpha1', '留作参考')
    const approve = '[data-approve="' + first + '"]'
    const reject = '[data-ignore="' + second + '"]'
    const eye = '[data-ignore-turn=talpha1]'
    const assertPorts = async (count) => {
      assert.equal(await n(p, '[data-out]'), count)
      assert.equal(await n(p, '#wires .wire'), count)
      assert.equal((await read(snapshot)).e, 1)
    }
    assert.equal(await n(p, '.ignored, [data-out]'), 0)
    await click(approve)
    assert.equal(await n(p, '.note [data-out="' + first + '"]'), 1)
    assert.equal(await n(p, '[data-out="' + second + '"]'), 0)
    await wire(first, 'tbeta1')
    await click(approve)
    await assertPorts(0)
    await click(approve)
    await assertPorts(1)
    await click(reject)
    assert.equal(await n(p, '.turn.ignored .note'), 2)
    await assertPorts(0)
    await idle()
    await p.reload()
    await u.ready()
    await assertPorts(0)
    await click(eye)
    await assertPorts(1)
    await click(eye)
    await assertPorts(0)
    await click(reject)
    await assertPorts(1)
    assert.equal(await n(p, '[data-out="' + second + '"]'), 0)
  }
)

scenario(
  'real prompt anchors dispatch workspace ids, statuses, expanded notes and read toggle',
  async (u) => {
    const { p, click, read, bridge, idle, approvedNote } = u
    assert.equal(await n(p, 'article.card'), 3)
    assert.equal(await n(p, '.turn'), 9)
    assert.equal(await n(p, '.question [data-out]'), 0)
    assert.equal(await n(p, '.question [data-in]'), 9)
    assert.equal(await n(p, '[data-out]'), 0)
    const metrics = await read(() =>
      $$('.prompt').map((el) => el.clientHeight / parseFloat(getComputedStyle(el).lineHeight))
    )
    assert.ok(metrics.every((x) => x <= 2) && metrics.includes(2))
    await click('#ccalpha [data-filter="0"]')
    assert.equal(await n(p, '#ccalpha .turn'), 0)
    await click('#ccalpha [data-filter="0"]')
    await click('.prompt[data-open=talpha1]')
    await p.waitForFunction(() => !navigating)
    assert.deepEqual(bridge.opened, [{ id: boards[0], card: 'calpha', turnId: 'talpha1' }])
    assert.equal(await n(p, 'dialog[open]'), 0)
    assert.equal(await n(p, '.turn.s1'), 1)
    await click('[data-read=talpha1]', { modifiers: ['Alt'] })
    assert.equal(await n(p, '.turn.s1'), 0)
    const a = await approvedNote('talpha1', '第一条批注')
    const b = await approvedNote('talpha1', '第二条批注')
    assert.notEqual(a, b)
    assert.equal(await n(p, '[data-turn=talpha1] .note .out'), 2)
    assert.equal(await n(p, '.turn.s2'), 1)
    assert.equal(await n(p, '.question .out'), 0)
    assert.equal(await n(p, '.note .in'), 0)
    assert.equal(await n(p, '.turn.s2 .addnote'), 1)
    await click('[data-edit="' + a + '"]')
    await p.fill('#fnote', '编辑后的批注')
    await p.keyboard.press('Control+Enter')
    await idle()
    assert.deepEqual((await read(snapshot)).notes, ['编辑后的批注', '第二条批注'])
    await click('#ccalpha [data-filter="2"]')
    assert.equal(await n(p, '[data-out]'), 0)
    assert.equal(await n(p, '#ccalpha .summary .out[data-bundle][data-count="2"]'), 1)
    await click('#ccalpha [data-filter="2"]')
    await click('[data-edit="' + b + '"]')
    await click('#removeNote')
    await click('#modal form .primary')
    await idle()
    assert.equal(await n(p, '[data-out]'), 1)
    assert.equal(await n(p, '.turn.s2'), 1)
    await click('[data-edit="' + a + '"]')
    await click('#removeNote')
    await click('#modal form .primary')
    assert.equal(await n(p, '.turn.s1'), 1)
    assert.equal(await n(p, '[data-out]'), 0)
    await p.keyboard.press('Control+z')
    assert.equal(await n(p, '[data-out]'), 1)
    await p.keyboard.press('Control+Shift+z')
    assert.equal(await n(p, '[data-out]'), 0)
  }
)

scenario(
  'click and drag wires, loops, reverse, duplicate guard, hidden routes and wire removal',
  async (u) => {
    const { p, approvedNote, wire, read, click, zoomFit } = u
    const a = await approvedNote('talpha1', '流向两个目标'),
      b = await approvedNote('tbeta2', '返回检查')
    await zoomFit()
    await wire(a, 'tbeta1', 'drag')
    assert.equal(await n(p, '#wires .wire'), 1)
    const path = await p.getAttribute('#wires .wire', 'd')
    assert.match(path, /[CQ]/)
    const pt = await read(() => {
      const line = document.querySelector('#wires .wire')
      const center = line.getPointAtLength(line.getTotalLength() / 2).matrixTransform(line.getScreenCTM())
      return [center.x, center.y]
    })
    await p.mouse.click(...pt)
    await u.choose('断开连线')
    assert.equal((await read(snapshot)).e, 0)
    await p.keyboard.press('Control+z')
    assert.equal((await read(snapshot)).e, 1)
    await wire(a, 'tbeta1')
    assert.equal((await read(snapshot)).e, 1)
    await wire(a, 'tgamma3')
    await wire(b, 'talpha2')
    await wire(a, 'talpha3')
    await wire(a, 'talpha1', 'drag')
    assert.equal((await read(snapshot)).e, 5)
    assert.equal(await n(p, '#wires .wire'), 3)
    assert.equal(await n(p, '.localLinks .wire'), 2)
    assert.ok(
      await read(() =>
        $$('.localLinks .wire').every((path) => {
          const box = path.closest('.card').getBoundingClientRect(),
            r = path.getBoundingClientRect()
          return (
            r.left >= box.left - 1 && r.right <= box.right + 1 && r.top >= box.top && r.bottom <= box.bottom
          )
        })
      )
    )
    await click('#ccbeta [data-filter="0"]')
    assert.equal(await n(p, '#ccbeta .summary .in[data-bundle][data-count="2"]'), 1)
    assert.equal(await n(p, '#wires .wire'), 3)
    await click('[data-act=link]')
    assert.equal(await n(p, '[data-edge]'), 5)
    await click('[data-edge="0"]')
    assert.equal(await n(p, '#wires .wire'), 3)
    await click('[data-act=link]')
    await click('[data-cut="0"]')
    assert.equal(await n(p, '[data-edge]'), 4)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Control+z')
    assert.equal((await read(snapshot)).e, 5)
    await click('[data-edit="' + a + '"]')
    await click('#removeNote')
    await click('#modal .primary')
    assert.equal((await read(snapshot)).e, 1)
  }
)
scenario(
  'collapsed categories bundle real endpoints, branch at both ends and restore individual links',
  async (u) => {
    const { p, approvedNote, read, click, wire, zoomFit } = u
    const a = await approvedNote('talpha1', '第一路')
    const b = await approvedNote('talpha2', '第二路')
    const c = await approvedNote('tgamma2', '第三路')
    await zoomFit()
    await wire(a, 'tbeta1')
    await wire(b, 'tbeta2')
    await wire(a, 'tgamma1')
    await wire(c, 'tbeta2')
    const links = await read(() => w.e)
    assert.equal(links.length, 4)
    await click('#ccalpha [data-filter="2"]')
    await click('#ccbeta [data-filter="0"]')
    const output = '#ccalpha .summary[data-summary="2"] .out[data-bundle]'
    const input = '#ccbeta .summary[data-summary="0"] .in[data-bundle]'
    assert.equal(await p.getAttribute(output, 'data-count'), '2')
    assert.equal(await p.getAttribute(input, 'data-count'), '3')
    const diameter = (selector) =>
      p.locator(selector).evaluate((el) => parseFloat(getComputedStyle(el, '::before').width))
    assert.ok((await diameter(output)) > (await diameter('[data-out="' + c + '"]')))
    assert.ok((await diameter(input)) > (await diameter('[data-in=tgamma1]')))
    assert.equal(await n(p, '#wires .wire'), 3)
    assert.equal(await n(p, '#wires .wire[data-edges="0,1"]'), 1)
    for (const side of ['out', 'in']) {
      const widths = await p
        .locator('#wires [data-bus="' + side + '"]')
        .evaluateAll((lines) => lines.map((line) => Number(line.dataset.width)))
      assert.ok(
        widths.some((width) => width > 2.1),
        side + ' trunk should thicken near the shared port'
      )
    }
    await click('#ccalpha .summaryMain')
    await click('#ccbeta .summaryMain')
    assert.equal(await n(p, '#wires .wire'), 4)
    assert.deepEqual(await read(() => w.e), links)
  }
)

scenario('card and unit colors exclude all status colors, wires follow the visible source', async (u) => {
  const { p, approvedNote, read, group, wire, zoomFit } = u
  const a = await approvedNote('talpha1', '对外输出')
  await wire(a, 'tgamma1')
  const unit = await group('calpha', 'cbeta')
  await zoomFit()
  const palette = await read(() => {
    const probe = document.createElement('span')
    document.body.append(probe)
    const values = colors.map((color) => {
      probe.style.color = color
      return getComputedStyle(probe).color
    })
    probe.remove()
    return values
  })
  const statusColors = (id) =>
    p
      .locator('[data-card="' + id + '"] [data-filter] .dot')
      .evaluateAll((dots) => dots.map((dot) => getComputedStyle(dot).backgroundColor))
  const statuses = await statusColors('cgamma')
  assert.equal(new Set(statuses).size, 3)
  assert.ok(
    palette.every((color) => !statuses.includes(color)),
    JSON.stringify({ palette, statuses })
  )
  const pinColor = (selector) =>
    p.locator(selector).evaluate(async (el) => {
      const transitions = el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition)
      await Promise.allSettled(transitions.map((a) => a.finished))
      return getComputedStyle(el, '::before').backgroundColor
    })
  for (const id of [unit, 'calpha']) {
    if (id === 'calpha') await toggleUnit(u, unit)
    assert.deepEqual(await statusColors(id), statuses)
    const idx = await p.evaluate((id) => [...w.units, ...w.cs].find((c) => c.id === id).color, id)
    const path = p.locator('#wires .wire[data-wire="0"] + path')
    assert.equal(await path.evaluate((el) => getComputedStyle(el).stroke), palette[idx])
    assert.equal(await pinColor('[data-out="' + a + '"]'), palette[idx])
    assert.equal(await pinColor('[data-in=tgamma1]'), palette[await read(() => getCard('cgamma').color)])
  }
})

scenario('pan, zoom, drag, automatic layout, independent layout undo preserves later notes', async (u) => {
  const { p, read, click, move, drag, note, approvedNote, wire, zoomFit } = u
  const a = await approvedNote('talpha1', '起点')
  await wire(a, 'tgamma1')
  await zoomFit()
  const start = await read(coordinates)
  await move([610, 180], [555, 235])
  const pan = await read(coordinates)
  close(pan.cam.x - start.cam.x, -55)
  close(pan.cam.y - start.cam.y, 55)
  await p.mouse.move(770, 535)
  await p.mouse.wheel(0, 90)
  await p.waitForFunction((z) => cam.z < z, pan.cam.z)
  await drag('#ccalpha .name', -20, 87)
  const manual = await read(coordinates)
  assert.notDeepEqual(manual.nodes, start.nodes)
  await click('#layout')
  assert.notDeepEqual((await read(coordinates)).nodes, manual.nodes)
  await click('#layout')
  assert.equal(await p.isDisabled('#restore'), false)
  await note('tbeta1', '整理之后新写')
  await click('#restore')
  assert.deepEqual(await read(coordinates), manual)
  assert.ok((await read(snapshot)).notes.includes('整理之后新写'))
  assert.equal(await p.isDisabled('#restore'), true)
  await click('[data-act=plus]')
  await click('[data-act=one]')
  assert.equal((await read(coordinates)).cam.z, 1)
  await click('[data-act=minus]')
  assert.ok((await read(coordinates)).cam.z < 1)
  await p.keyboard.press('f')
  assert.ok((await read(coordinates)).cam.z > 0)
  assert.ok((await n(p, '#mini rect')) >= 4)
  const rect = await u.bounds('#mini')
  const beforeMap = await read(coordinates)
  await p.mouse.click(rect.x + rect.width * 0.8, rect.y + rect.height / 2)
  const afterMap = await read(coordinates)
  assert.notEqual(afterMap.cam.x, beforeMap.cam.x)
  assert.deepEqual(afterMap.nodes, beforeMap.nodes)
})

scenario(
  'marquee groups require names, edit remarks and symbols, expose only annotation outputs, expand and ungroup',
  async (u) => {
    const { p, read, click, move, approvedNote, wire, bounds, zoomFit, idle, choose } = u
    const a = await approvedNote('talpha1', '设计决策')
    const b = await approvedNote('tbeta1', '实现条件')
    await wire(a, 'tbeta3')
    await wire(b, 'tgamma1')
    await zoomFit()
    const c1 = await bounds('#ccalpha'),
      c2 = await bounds('#ccbeta')
    await click('[data-act=box]')
    await move(
      [c1.x - 14, Math.min(c1.y, c2.y) - 17],
      [c2.x + c2.width + 12, Math.max(c1.y + c1.height, c2.y + c2.height) + 15]
    )
    assert.equal(await read(() => picks.size), 2)
    await click('[data-act=group]')
    await click('#modal .primary')
    assert.ok(await p.isVisible('#ftitle'))
    await p.fill('#ftitle', '   ')
    await click('#modal .primary')
    assert.ok(await p.isVisible('#ftitle'))
    await p.fill('#ftitle', '界面与体验')
    await p.fill('#fmemo', '优先支持桌面')
    assert.equal(await n(p, '[data-symbol]'), 12)
    assert.equal(await n(p, '[data-symbol=chip]'), 0)
    await click('[data-symbol=book]')
    await click('#modal .primary')
    await idle()
    assert.equal(await n(p, '.card.unit'), 1)
    assert.equal(await n(p, '.card.unit [data-in]'), 6)
    assert.equal(await n(p, '.card.unit [data-out]'), 2)
    assert.equal(await n(p, '#wires .wire'), 1)
    assert.equal(await n(p, '.unit .port.internal'), 2)
    assert.equal(await read(() => units()[0].icon), 'book')
    assert.equal(await p.textContent('.unitmemo'), '优先支持桌面')
    await wire(a, 'tgamma2', 'drag')
    await wire(b, 'talpha2')
    assert.equal((await read(snapshot)).e, 4)
    assert.equal(await n(p, '#wires .wire'), 2)
    await click('.unit [data-editunit]')
    await p.fill('#ftitle', '更新单元')
    await p.fill('#fmemo', '回归测试')
    await p.fill('#femoji', '🌱')
    await click('#modal .primary')
    assert.equal(await p.textContent('.unit .appicon'), '🌱')
    assert.equal(await p.textContent('.unitmemo'), '回归测试')
    await click('.unit .name')
    assert.equal(await n(p, '#world'), 1)
    assert.equal(await n(p, '.unit.expanded .members .card'), 2)
    assert.equal(await n(p, '#wires .wire'), 4)
    assert.equal(await n(p, '.card:not(.unit)'), 3)
    assert.equal(await n(p, 'dialog[open]'), 0)
    const extents = await read(() => {
      const container = document.querySelector('.unit.expanded').getBoundingClientRect()
      return [0, 3].map((i) => {
        const path = document.querySelector('#wires [data-wire="' + i + '"]')
        const r = path.getBoundingClientRect()
        return [
          r.left - container.left,
          container.right - r.right,
          r.top - container.top,
          container.bottom - r.bottom
        ]
      })
    })
    assert.ok(
      extents.flat().every((x) => x >= -1),
      JSON.stringify(extents)
    )
    await click('.unitbar [data-unitmenu]')
    await choose('解除组合')
    assert.equal(await n(p, '.unit'), 0)
    assert.equal(await n(p, '.card'), 3)
    assert.equal(await n(p, '#wires .wire'), 4)
    assert.equal((await read(snapshot)).notes.length, 2)
  }
)
scenario(
  'collapsed and expanded unit drag, member grows or shrinks bounds live in four directions, reload persists',
  async (u) => {
    const { p, read, click, drag, group, bounds, zoomFit, idle, point } = u
    const g = await group('calpha', 'cbeta', '外壳', '🧶')
    const s = '.unit[data-card="' + g + '"]'
    await zoomFit()
    const collapsed = await bounds(s)
    await drag(s + ' > .head .name', 50, 45)
    const moved = await bounds(s)
    close(moved.x - collapsed.x, 50)
    close(moved.y - collapsed.y, 45)
    assert.equal(await n(p, '.unit.expanded'), 0)
    await click('[data-inside]')
    await zoomFit()
    let before = await bounds(s)
    const originalA = await bounds('#ccalpha')
    await drag(s + ' > .unitbar .name', 30, 44)
    const movedUnit = await bounds(s)
    close(movedUnit.x - before.x, 30)
    close(movedUnit.y - before.y, 44)
    const first = await bounds('#ccalpha')
    close(first.x - originalA.x, 30)
    close(first.y - originalA.y, 44)
    for (const [selector, fixed, dx, dy] of [
      ['#ccalpha', '#ccbeta', -52, -58],
      ['#ccbeta', '#ccalpha', 55, 52]
    ]) {
      const pre = await bounds(selector),
        still = await bounds(fixed)
      before = await bounds(s)
      const [x, y] = await point(selector + ' .name')
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x + dx, y + dy, { steps: 12 })
      const during = await bounds(s)
      assert.ok(during.width >= before.width + Math.abs(dx) - 2, JSON.stringify({ during, before }))
      assert.ok(during.height > before.height + 20, JSON.stringify({ during, before }))
      await p.mouse.up()
      await idle()
      const other = await bounds(fixed),
        changed = await bounds(selector)
      close(other.x, still.x)
      close(other.y, still.y)
      close(changed.x - pre.x, dx)
      close(changed.y - pre.y, dy)
      await drag(selector + ' .name', -dx * 0.75, -dy * 0.75)
      const shrunk = await bounds(s)
      assert.ok(shrunk.width < during.width && shrunk.height < during.height)
      const stillAgain = await bounds(fixed)
      close(stillAgain.x, still.x)
      close(stillAgain.y, still.y)
    }
    const positions = await read(() => ({ x: w.units[0].x, y: w.units[0].y, places: w.units[0].places }))
    await click('[data-inside]')
    await click('[data-inside]')
    await idle()
    assert.deepEqual(await read(() => w.units[0].places), positions.places)
    await p.reload()
    await u.ready()
    assert.equal(await n(p, '.expanded .card'), 2)
    assert.deepEqual(
      await read(() => ({ x: w.units[0].x, y: w.units[0].y, places: w.units[0].places })),
      positions
    )
    assert.equal(await p.textContent('.unitbar .appicon'), '🧶')
    await click('#ccalpha .appicon')
    await click('[data-symbol=star]')
    await click('#modal .primary')
    assert.equal(await read(() => getCard('calpha').icon), 'star')
  }
)
scenario(
  'shift selection, keyboard grouping, drag cancellation and member collision settlement',
  async (u) => {
    const { p, read, click, move, drag, bounds, point, zoomFit } = u
    const a = await bounds('#ccalpha'),
      b = await bounds('#ccbeta')
    await p.keyboard.down('Shift')
    await move([a.x - 11, a.y - 12], [b.x + 110, b.y + 90])
    await p.keyboard.up('Shift')
    assert.equal(await read(() => picks.size), 2)
    await p.keyboard.press('Control+g')
    await p.fill('#ftitle', '选中两张')
    await click('#modal .primary')
    assert.equal(await n(p, '.unit'), 1)
    assert.equal(await read(() => w.units[0].icon), 'bundle')
    await click('[data-inside]')
    await zoomFit()
    const orig = await bounds('.unit')
    const [x, y] = await point('#ccalpha .name')
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x - 54, y + 28, { steps: 5 })
    await p.keyboard.press('Escape')
    await p.mouse.up()
    const cancelled = await bounds('.unit')
    close(orig.x, cancelled.x)
    close(orig.y, cancelled.y)
    close(orig.width, cancelled.width)
    close(orig.height, cancelled.height)
    const second = await bounds('#ccbeta'),
      first = await bounds('#ccalpha')
    await drag('#ccalpha .name', second.x - first.x, second.y - first.y)
    const moved = await bounds('#ccalpha')
    assert.ok(
      moved.x + moved.width <= second.x ||
        second.x + second.width <= moved.x ||
        moved.y + moved.height <= second.y ||
        second.y + second.height <= moved.y
    )
  }
)

scenario('drag a card into a unit, detach from the header, undo and reload with links intact', async (u) => {
  const { p, approvedNote, wire, read, click, group, point, move, zoomFit, idle } = u
  const a = await approvedNote('tgamma1', '保留原有连线')
  await wire(a, 'talpha1')
  const unit = await group('calpha', 'cbeta')
  await zoomFit()
  await move(await point('#ccgamma > .head .name'), await point('.unit > .head .name'))
  assert.equal(await n(p, '#cards > .card'), 1)
  assert.equal(await read(() => w.units[0].members.includes('cgamma')), true)
  await toggleUnit(u, unit)
  assert.equal(await n(p, '.members > [data-card=cgamma]'), 1)
  await click('[data-detach=cgamma]')
  assert.equal(await n(p, '#cards > [data-card=cgamma]'), 1)
  assert.equal(await n(p, '[data-detach=cgamma]'), 0)
  assert.equal(await n(p, '#wires .wire'), 1)
  await click('[data-act=undo]')
  await idle()
  await p.reload()
  await u.ready()
  assert.equal(await n(p, '.members > [data-card=cgamma]'), 1)
  assert.equal(await n(p, '#wires .wire'), 1)
  assert.deepEqual(await read(() => w.e), [{ a, b: 'talpha1' }])
})

scenario(
  'nested unit controls cascade through every child and preserve local overrides after collapse',
  async (u) => {
    const { p, click, read, group, zoomFit, idle, approvedNote } = u
    await approvedNote('talpha1', '只有一个分支有批注')
    await click('[data-ignore-turn=tbeta1]')
    await click('[data-ignore-turn=tgamma1]')
    await zoomFit()
    const inner = await group('calpha', 'cbeta', '内层')
    await zoomFit()
    const outer = await group(inner, 'cgamma', '外层')
    const menu = (id) => '[data-unitmenu="' + id + '"]'
    const settings = () =>
      read(() =>
        Object.fromEntries([...w.units, ...w.cs].map((c) => [c.id, [[...c.show].sort(), !!c.hideIgnored]]))
      )
    const before = await settings()
    assert.equal(Object.keys(before).length, 5)
    await zoomFit()
    await click('.unit [data-filter="2"]')
    const expected = structuredClone(before)
    for (const value of Object.values(expected)) value[0] = [0, 1]
    assert.deepEqual(await settings(), expected)
    await click('[data-act=undo]')
    assert.deepEqual(await settings(), before)
    await click('[data-act=redo]')
    await menuAction(u, menu(outer), '隐藏忽略轮次')
    for (const value of Object.values(expected)) value[1] = true
    assert.deepEqual(await settings(), expected)
    await menuAction(u, menu(outer), '展开全部轮次')
    for (const value of Object.values(expected)) value[0] = [0, 1, 2]
    assert.deepEqual(await settings(), expected)
    assert.equal(await n(p, '[data-in=tbeta1], [data-in=tgamma1]'), 0)
    await click('.unit [data-filter="0"]')
    for (const value of Object.values(expected)) value[0] = [1, 2]
    await idle()
    await p.reload()
    await u.ready()
    assert.deepEqual(await settings(), expected)
    assert.equal(await n(p, '.unit .summary[data-summary="0"] .in[data-count="6"]'), 1)
    await toggleUnit(u, outer)
    assert.equal(await n(p, '.unit.expanded'), 1)
    assert.equal(await n(p, '[data-filter]'), 6)
    await click(menu(outer))
    assert.doesNotMatch(await p.locator('#menu').innerText(), /忽略轮次|收起(工作)?单元/)
    await p.keyboard.press('Escape')
    await menuAction(u, menu(inner), '显示忽略轮次')
    await click('.members > .unit .summaryMain')
    for (const id of [inner, 'calpha', 'cbeta']) expected[id] = [[0, 1, 2], false]
    assert.deepEqual(await settings(), expected)
    await toggleUnit(u, inner)
    assert.equal(await n(p, '.unit.expanded'), 2)
    assert.equal(await n(p, '[data-turn=tbeta1].ignored'), 1)
    assert.equal(await n(p, '#ccgamma .summary[data-summary="0"]'), 1)
    await toggleUnit(u, outer)
    assert.equal(await read(() => w.units.some((g) => g.expanded)), false)
    await toggleUnit(u, outer)
    assert.equal(await n(p, '.unit.expanded'), 1)
    assert.deepEqual(await settings(), expected)
  }
)

scenario('combine two units and create a local draft from a nested unit menu in either state', async (u) => {
  const { p, bridge, click, zoomFit, group, idle } = u
  const saveDraft = async (name) => {
    await p.fill('#ftitle', name)
    await p.fill('#fprompt', '仅在本地建立会话')
    await click('#modal form .primary')
    await idle()
    return p.evaluate((name) => w.cs.find((c) => c.local && c.name === name)?.id, name)
  }
  await menuAction(u, '#new', '新建本地草稿')
  const fourth = await saveDraft('第四张卡片')
  assert.ok(fourth)
  await zoomFit()
  const left = await group('calpha', 'cbeta', '左边')
  await zoomFit()
  const right = await group('cgamma', fourth, '右边')
  await zoomFit()
  const parent = await group(left, right, '总览')
  await toggleUnit(u, parent)
  const members = (id) =>
    p.evaluate(
      (id) =>
        w.units
          .find((g) => g.id === id)
          .members.slice()
          .sort(),
      id
    )
  const expected = ['calpha', 'cbeta']
  for (const expanded of [false, true]) {
    const labels = await menuAction(u, '[data-unitmenu="' + left + '"]', '新建会话')
    assert.equal(labels.includes('隐藏忽略轮次'), !expanded)
    const draft = await saveDraft(expanded ? '展开时添加' : '收起时添加')
    assert.ok(draft)
    expected.push(draft)
    assert.deepEqual(await members(left), expected.sort())
    assert.deepEqual(await members(parent), [left, right].sort())
    assert.equal(await n(p, '#cards > .card'), 1)
    if (!expanded) await toggleUnit(u, left)
    await zoomFit()
  }
  await p.reload()
  await u.ready()
  assert.deepEqual(await members(left), expected.sort())
  assert.deepEqual(bridge.opened, [])
})

scenario(
  'merge on refresh, no prompt duplication in storage, new turns unread, state survives hide/restore and workspace switch',
  async (u) => {
    const { p, read, click, bridge, workspace, choose, note, approvedNote, wire, idle, group } = u
    const a = await approvedNote('talpha1', '只在这个画布的批注')
    await wire(a, 'tbeta1')
    await click('[data-more=calpha]')
    await choose('重命名卡片')
    await p.fill('#ftitle', '名字仅存在织网')
    await click('#modal .primary')
    await click('[data-more=calpha]')
    await choose('隐藏卡片')
    assert.equal(await n(p, '.card'), 2)
    assert.equal((await read(snapshot)).e, 0)
    await idle()
    const stored = bridge.storage.get('canvas.v1.' + boards[0]).content
    assert.ok(
      !stored.includes('梳理首批访谈') && !stored.includes('研究与访谈') && !stored.includes('组件实现')
    )
    assert.ok(stored.includes('只在这个画布的批注'))
    await p.reload()
    await u.ready()
    assert.equal(await n(p, '.card'), 2)
    await click('#new')
    await choose('恢复隐藏卡片')
    await click('[data-show=calpha]')
    assert.equal((await read(snapshot)).e, 1)
    assert.equal(await p.textContent('#ccalpha .name'), '名字仅存在织网')
    await click('[data-more=calpha]')
    await choose('恢复原会话名')
    assert.equal(await p.textContent('#ccalpha .name'), '研究与访谈')
    await u.zoomFit()
    const gid = await group('calpha', 'cbeta')
    const pos = await read(coordinates)
    await workspace(1)
    assert.equal(await n(p, '.card'), 1)
    assert.equal(await n(p, '.unit'), 0)
    assert.deepEqual((await read(snapshot)).notes, [])
    await note('tbeta21', '第二个工作区')
    await workspace(0)
    assert.equal(await n(p, '.unit'), 1)
    assert.deepEqual(await read(coordinates), pos)
    assert.deepEqual((await read(snapshot)).notes, ['只在这个画布的批注'])
    bridge.live[0].reverse()
    bridge.live[0].at(-1).turns.unshift({ id: 'talpha0', prompt: '更早的一条提示词' })
    bridge.live[0].at(-1).turns.push({ id: 'talpha4', prompt: '新加入的提示词' })
    bridge.live[0].at(-1).name = '已经更新的原会话名'
    bridge.live[0].push({
      id: 'cnew',
      name: '新会话',
      source: 'chat',
      model: 'Claude',
      turns: [{ id: 'tnew', prompt: '新会话消息' }]
    })
    await click('#sync')
    await p.waitForFunction(() => !!getCard('cnew') && !busy)
    assert.equal(await read(() => getCard('calpha').name), '已经更新的原会话名')
    assert.equal(await read(() => group(locate('talpha1').t)), 2)
    assert.equal(await read(() => group(locate('talpha0').t)), 0)
    assert.equal(await read(() => group(locate('talpha4').t)), 0)
    assert.equal(await read(() => group(locate('tnew').t)), 0)
    assert.equal(await read(() => w.units[0].id), gid)
    assert.equal(await read(() => w.e[0].a), a)
    assert.equal((await read(snapshot)).e, 1)
    await workspace(1)
    assert.deepEqual((await read(snapshot)).notes, ['第二个工作区'])
    await workspace(0)
    assert.equal(await read(() => w.cs.length), 4)
  }
)
scenario(
  'empty workspace, draft management, search by note and prompt, undo/redo and escaped text',
  async (u) => {
    const { p, click, read, choose, workspace, idle, note } = u
    await workspace(2)
    assert.equal(await n(p, '.card'), 0)
    assert.ok(await p.isVisible('#empty'))
    await click('#new')
    await choose('新建本地草稿')
    await p.fill('#ftitle', '<b>本地</b>')
    await p.fill('#fprompt', '<img src=x onerror=alert(1)> 这个词可搜索')
    await click('#modal .primary')
    assert.equal(await n(p, '.prompt img, .card .name b'), 0)
    assert.equal(await n(p, '.card'), 1)
    assert.equal(await n(p, '.turn'), 1)
    const id = await read(() => w.cs[0].turns[0].id)
    await note(id, '用户批注 & "引号"')
    await click('.card [data-more]')
    await choose('新增草稿轮次')
    await p.fill('#fprompt', '第二轮')
    await click('#modal .primary')
    await idle()
    assert.equal(await n(p, '.turn'), 2)
    await p.keyboard.press('/')
    await p.fill('#modal input', '引号')
    assert.equal(await n(p, '[data-focus]'), 1)
    await click('.results [data-focus]')
    await click('#search')
    await p.fill('#modal input', '这个词')
    assert.equal(await n(p, '[data-focus]'), 1)
    await click('[data-focus]')
    await click('.card [data-more]')
    await choose('删除本地草稿')
    await click('#modal .primary')
    assert.equal(await n(p, '.card'), 0)
    await click('[data-act=undo]')
    assert.equal(await n(p, '.turn'), 2)
    await click('[data-act=redo]')
    assert.equal(await n(p, '.turn'), 0)
    await click('[data-act=undo]')
    await idle()
    await p.reload()
    await u.ready()
    assert.equal(await n(p, '.turn'), 2)
    assert.deepEqual((await read(snapshot)).notes, ['用户批注 & "引号"'])
  }
)
scenario(
  'workspace dropdown filtering, long threads, new session notification, help and reload recovery',
  async (u) => {
    const { p, read, click, idle, bridge } = u
    await click('#space')
    await p.fill('#workQuery', '长会话')
    assert.equal(await n(p, '.spaceChoice'), 1)
    await click('.spaceChoice')
    await p.waitForFunction(() => !busy && w.cs.length === 15)
    assert.equal(await n(p, '.card'), 15)
    assert.equal(await n(p, '#ccd0_ .turn'), 0)
    await click('#ccd0_ [data-filter="0"]')
    assert.equal(await n(p, '#ccd0_ .turn'), 123)
    assert.equal(await n(p, '.prompt a'), 0)
    await click('#search')
    await p.fill('#modal input', '第 123 项')
    assert.equal(await n(p, '#modal .result'), 1)
    await click('.result')
    await safeBounds(p, '[data-turn=td0_123]')
    await click('[data-act=help]')
    assert.ok(await p.isVisible('#modal'))
    await p.keyboard.press('Escape')
    await idle()
    bridge.live[3][0].turns.push({ id: 'extranew', prompt: '自动新增轮次' })
    await p.evaluate(() => window._post('agent.status.changed', {}))
    await p.waitForFunction(() => !!locate('extranew') && !busy)
    assert.equal(await n(p, '#ccd0_ .turn'), 124)
    bridge.failLoad = true
    await click('#sync')
    await p.waitForFunction(() => document.querySelector('#msg').textContent.includes('读取 Orca 会话失败'))
    assert.equal(await n(p, '.card'), 15)
    bridge.failLoad = false
    await click('#sync')
    await idle()
    assert.equal(await n(p, '.card'), 15)
  }
)
scenario('editor numbers, prompts and arrows require the exact native chat and turn', async (u) => {
  const { bridge, p, click, read } = u
  const request = { id: boards[0], card: 'calpha', turnId: 'talpha1' }
  const success = {
    opened: true,
    active: true,
    key: request.id,
    chat: true,
    cardId: request.card,
    located: true,
    turnId: request.turnId
  }
  for (const [selector, reply] of [
    ['.num[data-read=talpha1]', { opened: true, terminal: false }],
    ['.prompt[data-open=talpha1]', { ...success, cardId: 'other' }],
    ['.open[data-open=talpha1]', { ...success, turnId: 'stale' }],
    ['.prompt[data-open=talpha1]', { ...success, key: boards[1] }]
  ]) {
    bridge.navigationReply = () => reply
    await click(selector)
    await p.waitForFunction(() => !navigating)
    assert.deepEqual(bridge.opened.at(-1), request)
    assert.equal(await read(() => locate('talpha1').t.read), false)
    assert.equal(await n(p, '.card [aria-busy=true]'), 0)
  }
  bridge.navigationReply = () => success
  await click('.num[data-read=talpha1]')
  await p.waitForFunction(() => !navigating)
  assert.equal(await read(() => locate('talpha1').t.read), true)
  assert.match(await p.textContent('#msg'), /已定位到.*第 1 轮.*用时 \d+\.\d{2} 秒/)
  await click('.num[data-read=talpha1]', { modifiers: ['Alt'] })
  assert.equal(await read(() => locate('talpha1').t.read), false)
  assert.equal(bridge.opened.length, 5)
})

const waitForRead = (p) => p.waitForFunction(() => !navigating && !busy && !writing)
const storedRead = (bridge) =>
  JSON.parse(bridge.storage.get('canvas.v1.' + boards[0]).content)
    .cards.find((c) => c.id === 'calpha')
    .turns.some((t) => t.id === 'talpha1' && t.read)
async function startRead(u, selector = '.prompt[data-open=talpha1]') {
  const gate = Promise.withResolvers()
  u.bridge.navigationReply = async ({ id, card, turnId }) => {
    await gate.promise
    return { opened: true, active: true, key: id, chat: true, cardId: card, located: true, turnId }
  }
  await u.p.mouse.click(...(await u.point(selector)))
  await u.p.waitForFunction(() => !!navigating?.response)
  return gate.resolve
}

scenario(
  'review after Ctrl+Z and reimport resolves by stable ids and creates exactly one undo',
  async (u) => {
    const { p, click, read, bridge } = u
    await click('[data-ignore-turn=tbeta2]')
    const finish = await startRead(u)
    await p.keyboard.press('Control+z')
    await click('#sync')
    await u.idle()
    assert.equal(await n(p, '#cards [aria-busy=true]'), 3)
    await click('[data-read=talpha1]')
    assert.equal(bridge.opened.length, 1)
    finish()
    await waitForRead(p)
    assert.equal(await n(p, '[data-turn=talpha1].s1 [data-note]'), 1)
    assert.equal(await read(() => undo.length), 1)
    assert.ok(storedRead(bridge))
    await click('[data-read=talpha1]')
    await waitForRead(p)
    assert.equal(await read(() => undo.length), 1)
    await p.keyboard.press('Control+z')
    await u.idle()
    assert.equal(storedRead(bridge), false)
    await p.keyboard.press('Control+Shift+z')
    await u.idle()
    assert.ok(storedRead(bridge))
  }
)

scenario('review outlives an unloaded editor and updates both a new frame and a narrow panel', async (u) => {
  const { p, bridge } = u
  const side = await session(browser, bridge, { surface: 'panel', width: 370, height: 770 })
  try {
    const finish = await startRead(u)
    await p.reload()
    await u.ready()
    assert.equal(storedRead(bridge), false)
    finish()
    for (const page of [p, side.p]) await page.waitForFunction(() => !busy && locate('talpha1').t.read)
    assert.ok(storedRead(bridge))
    assert.equal(await n(p, '.s1 [data-note=talpha1]'), 1)
    await side.click('[data-mode="1"]')
    assert.equal(await n(side.p, '.s1 [data-jump=talpha1]'), 1)
    assert.ok(!bridge.storage.get('canvas.v1.' + boards[0]).content.includes('访谈'))
  } finally {
    await side.done()
  }
})

scenario(
  'review returns to a cached editor after missing both notifications; checks the displayed board',
  async (u) => {
    const { p, bridge, workspace } = u
    await workspace(1)
    const finish = await startRead(u, '.prompt[data-open=tbeta21]')
    await p.reload()
    await u.ready()
    await p.waitForFunction(() => !checking && !checkFrame)
    assert.equal(await u.read(() => w.id), boards[1])
    const before = await u.read(() => ({ ...cam }))
    bridge.muteBoard = true
    bridge.muteStorage = true
    finish()
    await p.waitForFunction(() => !busy)
    await waitForStorage(bridge, boards[1], 'tbeta21')
    assert.equal(await n(p, '.s0[data-turn=tbeta21]'), 1)
    // The host file belongs to workspace 0, the actual canvas to workspace 1.
    await p.evaluate(() => window._post('workspace.changed', { context: { workspaceId: 'host-0' } }))
    await p.waitForSelector('.s1[data-turn=tbeta21] [data-note]')
    assert.equal(await u.read(() => w.id), boards[1])
    assert.deepEqual(await u.read(() => cam), before)
    assert.equal(bridge.opened.length, 1)
    const loads = bridge.calls.filter((c) => c.name === 'board.load').length
    await p.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))
      document.dispatchEvent(new Event('visibilitychange'))
      window.dispatchEvent(new Event('focus'))
    })
    await p.waitForFunction(() => !checking && !checkFrame)
    assert.equal(bridge.calls.filter((c) => c.name === 'board.load').length, loads)
  }
)
async function waitForStorage(bridge, id, turn) {
  for (let n = 0; n < 150; n++) {
    const data = bridge.storage.get('canvas.v1.' + id)
    if (data && JSON.parse(data.content).cards.some((c) => c.turns.some((t) => t.id === turn && t.read)))
      return
    await new Promise((r) => setTimeout(r, 10))
  }
  assert.fail('worker did not commit the verified read')
}
scenario(
  'review storage notification before reply restores the exact turn once; late response is harmless',
  async (u) => {
    const { bridge, p } = u
    bridge.muteBoard = true
    bridge.holdReply = true
    const finish = await startRead(u)
    finish()
    await p.waitForSelector('.s1[data-turn=talpha1] [data-note]')
    assert.equal(typeof bridge.releaseReply, 'function')
    assert.equal(await u.read(() => undo.length), 1)
    assert.equal(await n(p, '#cards [aria-busy=true]'), 0)
    await p.keyboard.press('Control+z')
    await u.idle()
    bridge.releaseReply()
    await p.evaluate(() => window.dispatchEvent(new Event('focus')))
    await p.waitForFunction(() => !checking && !checkFrame)
    assert.equal(await n(p, '.s0[data-turn=talpha1]'), 1)
    assert.equal(storedRead(bridge), false)
    assert.equal(bridge.opened.length, 1)
  }
)
scenario('review can resume on visibility alone when both messages and the reply are missing', async (u) => {
  const { p, bridge } = u
  const finish = await startRead(u)
  await p.waitForFunction(() => !checking && !checkFrame)
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  bridge.muteBoard = bridge.muteStorage = bridge.holdReply = true
  finish()
  await waitForStorage(bridge, boards[0], 'talpha1')
  assert.equal(await n(p, '.s0[data-turn=talpha1]'), 1)
  await p.evaluate(() => {
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await p.waitForSelector('.s1[data-turn=talpha1] [data-note]')
  bridge.releaseReply()
  await waitForRead(p)
  assert.equal(await u.read(() => undo.length), 1)
  assert.equal(bridge.opened.length, 1)
})
scenario('review returning before native selection is confirmed keeps the turn unread', async (u) => {
  const { bridge, p } = u
  const gate = Promise.withResolvers()
  bridge.navigationReply = () => gate.promise
  await p.mouse.click(...(await u.point('.prompt[data-open=talpha1]')))
  await p.waitForFunction(() => !!navigating?.response)
  await p.evaluate(() => {
    window._post('workspace.changed', { context: { workspaceId: 'original' } })
    window.dispatchEvent(new Event('focus'))
  })
  await p.waitForFunction(() => !checking && !checkFrame)
  assert.equal(storedRead(bridge), false)
  gate.resolve({ opened: false, error: '工作树已切换' })
  await waitForRead(p)
  assert.equal(await n(p, '.s0[data-turn=talpha1]'), 1)
  assert.equal(await n(p, '#cards [aria-busy=true]'), 0)
  assert.match(await p.textContent('#msg'), /仍为未读/)
  assert.equal(storedRead(bridge), false)
})
scenario(
  'review storage.onDidChange catches commits after editor reload, without discarding an open draft',
  async (u) => {
    const { p, bridge } = u
    bridge.muteBoard = true
    const finish = await startRead(u)
    await p.reload()
    await u.ready()
    await u.click('#new')
    await u.choose('新建本地草稿')
    await p.locator('#modal input').first().fill('临时内容')
    finish()
    await p.waitForFunction(() => remoteChange > revision)
    assert.equal(await p.locator('#modal input').first().inputValue(), '临时内容')
    await p.keyboard.press('Escape')
    await p.waitForSelector('.s1[data-turn=talpha1] [data-note]')
    assert.equal(bridge.opened.length, 1)
  }
)
scenario('review completes in its original workspace with isolated history and status', async (u) => {
  const { p, bridge, workspace, read } = u
  const finish = await startRead(u)
  await workspace(1)
  await u.click('[data-ignore-turn=tbeta21]')
  const other = await read(snapshot)
  finish()
  await waitForRead(p)
  assert.ok(storedRead(bridge))
  assert.deepEqual(await read(snapshot), other)
  assert.equal(await read(() => undo.length), 1)
  assert.doesNotMatch(await p.textContent('#msg'), /已定位/)
  await workspace(0)
  assert.match(await p.textContent('#msg'), /已定位.*未批注/)
  assert.equal(await n(p, '[data-turn=talpha1].s1'), 1)
  await p.keyboard.press('Control+z')
  await u.idle()
  assert.equal(storedRead(bridge), false)
  await workspace(1)
  assert.equal(await n(p, '[data-turn=tbeta21].ignored.s0'), 1)
})

scenario('review respects an explicit Alt toggle back to unread and never downgrades notes', async (u) => {
  const { p, click, read, bridge } = u
  const finish = await startRead(u, '.open[data-open=talpha1]')
  for (let i = 0; i < 2; i++) await click('[data-read=talpha1]', { modifiers: ['Alt'] })
  await u.idle()
  finish()
  await waitForRead(p)
  assert.equal(storedRead(bridge), false)
  assert.equal(await read(() => undo.length), 2)
  await u.note('talpha1', '测试批注')
  await click('[data-read=talpha1]', { modifiers: ['Alt'] })
  await click('.prompt[data-open=talpha1]')
  await waitForRead(p)
  assert.equal(await n(p, '.s2 [data-note=talpha1]'), 1)
  assert.deepEqual((await read(snapshot)).notes, ['测试批注'])
})

scenario('review waits for drag cancellation and preserves adjacent checkpoints', async (u) => {
  const { p, read, bridge } = u
  await u.click('[data-ignore-turn=tbeta2]')
  const before = await read(coordinates)
  const finish = await startRead(u)
  const [x, y] = await u.point('[data-card=cbeta] .head .name')
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 62, y + 35, { steps: 6 })
  finish()
  await p.waitForFunction(() => navigating?.done)
  await p.keyboard.press('Escape')
  await p.mouse.up()
  await waitForRead(p)
  assert.deepEqual(await read(coordinates), before)
  assert.equal(await read(() => undo.length), 2)
  assert.ok(storedRead(bridge))
  await p.keyboard.press('Control+z')
  assert.equal(await n(p, '[data-turn=talpha1].s0'), 1)
  assert.equal(await n(p, '[data-turn=tbeta2].ignored'), 1)
})

scenario('review from a nested unit reveals only this path and keeps its input keyboard focus', async (u) => {
  const { p, click, read, group, zoomFit } = u
  await click('[data-read=tbeta1]', { modifiers: ['Alt'] })
  const inner = await group('calpha', 'cbeta')
  await zoomFit()
  const outer = await group(inner, 'cgamma')
  await zoomFit()
  await click('[data-card="' + outer + '"] [data-filter="1"]')
  await p.locator('[data-pin=talpha1]').press('Enter')
  await waitForRead(p)
  assert.equal(await n(p, '[data-pin=talpha1].s1:focus'), 1)
  assert.equal(await n(p, '[data-pin=talpha1] + .out'), 0)
  const visibility = () => [...w.cs, ...w.units].map((c) => c.show.includes(1))
  assert.deepEqual(await read(visibility), [true, false, false, true, true])
  assert.equal(await read(() => w.units.every((g) => g.controls[1] === false)), true)
  assert.equal(await p.textContent('[data-card="' + outer + '"] [data-filter="1"] b'), '2')
  await p.reload()
  await u.ready()
  assert.deepEqual(await read(visibility), [true, false, false, true, true])
  assert.equal(await n(p, '[data-pin=talpha1].s1'), 1)
})

scenario(
  'review keyboard path keeps search and ignore independent and submits a note exactly once',
  async (u) => {
    const { p, click, read, bridge } = u
    await p.keyboard.press('/')
    await p.locator('#modal input').fill('首批访谈')
    await click('[data-focus=talpha1]')
    await click('[data-ignore-turn=talpha1]')
    assert.deepEqual(bridge.opened, [])
    assert.equal(await n(p, '.s0.ignored[data-turn=talpha1]'), 1)
    await p.locator('.open[data-open=talpha1]').press('Space')
    await waitForRead(p)
    assert.equal(await n(p, '.s1.ignored [data-note=talpha1]:focus'), 1)
    await p.keyboard.press('Enter')
    await p.locator('#fnote').fill('测试输入')
    for (const options of [{ isComposing: true }, { repeat: true }])
      await p
        .locator('#fnote')
        .dispatchEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, ...options })
    assert.ok(await p.isVisible('#fnote'))
    await p.keyboard.press('Control+Enter')
    await u.idle()
    assert.deepEqual((await read(snapshot)).notes, ['测试输入'])
    assert.equal(await n(p, '.s2.ignored .port.out'), 0)
    await click('[data-turn=talpha1] [data-edit]')
    await click('#removeNote')
    await click('#modal form .primary')
    await u.idle()
    assert.equal(await n(p, '.s1.ignored[data-turn=talpha1]'), 1)
  },
  { width: 420, height: 760 }
)

scenario('review and an overlapping local save both survive the same revision', async (u) => {
  const { bridge, click, p, read } = u
  const finish = await startRead(u)
  bridge.hold = true
  await click('[data-ignore-turn=tbeta2]')
  await p.waitForFunction(() => !!writing)
  finish()
  await p.waitForFunction(() => navigating?.done)
  bridge.hold = false
  bridge.release()
  await waitForRead(p)
  assert.equal(await read(() => failure), '')
  assert.ok(storedRead(bridge))
  await p.reload()
  await u.ready()
  assert.equal(await n(p, '[data-turn=talpha1].s1'), 1)
  assert.equal(await n(p, '[data-turn=tbeta2].ignored'), 1)
})

scenario('review cannot overwrite a newer manual decision from another frame', async (u) => {
  const { bridge, p } = u
  const finish = await startRead(u)
  const other = await session(browser, bridge, { surface: 'panel' })
  try {
    for (let i = 0; i < 2; i++) {
      await other.click('[data-mode="' + i + '"]')
      await other.click('[data-read-turn=talpha1]', { modifiers: ['Alt'] })
      await other.idle()
    }
    finish()
    await waitForRead(p)
    await p.waitForFunction(() => !busy && remoteChange <= revision)
    assert.equal(storedRead(bridge), false)
    assert.equal(await n(p, '[data-turn=talpha1].s0'), 1)
    assert.equal(await n(p, '#cards [aria-busy=true]'), 0)
  } finally {
    await other.done()
  }
})

scenario(
  'review of the last visible turn retains zoom, position and focusing through a long category',
  async (u) => {
    const { p, bridge, click, read } = u
    bridge.live[0][0].turns = Array.from({ length: 50 }, (_, i) => ({
      id: 'tlong' + i,
      prompt: '合成轮次 ' + i
    }))
    await click('#sync')
    await p.waitForFunction(() => !busy && !!locate('tlong49'))
    await read(() => {
      const { c } = locate('tlong49')
      c.turns.slice(0, -1).forEach((t) => (t.read = true))
      c.show = [0, 2]
      render(true)
    })
    await u.idle()
    const link = '.prompt[data-open=tlong49]'
    await p.locator(link).hover()
    const old = await p.textContent('#zoomText')
    await p.mouse.wheel(0, 140)
    await p.waitForFunction((value) => $('#zoomText').textContent !== value, old)
    const zoom = await p.textContent('#zoomText')
    const before = await u.bounds(link)
    await click(link)
    await waitForRead(p)
    for (const key of [null, 'Control+z', 'Control+Shift+z']) {
      if (key) await p.keyboard.press(key)
      close((await u.bounds(link)).y, before.y)
      assert.equal(await p.textContent('#zoomText'), zoom)
    }
    assert.equal(await n(p, '.s1 [data-note=tlong49]'), 1)
  }
)

scenario(
  'navigation refused, unread restored, no demo modal or URL jump, storage failure retry',
  async (u) => {
    const { p, bridge, read, click, idle } = u
    bridge.failNav = true
    await click('[data-open=talpha1].prompt')
    await p.waitForFunction(() => !navigating)
    assert.equal(await read(() => group(locate('talpha1').t)), 0)
    assert.equal(await n(p, 'dialog[open]'), 0)
    assert.ok(!p.url().includes('#'))
    await idle()
    bridge.failNav = false
    bridge.failSave = true
    await click('[data-read=talpha2]', { modifiers: ['Alt'] })
    await p.waitForFunction(() => failure === 'error')
    assert.ok(await p.isVisible('#status'))
    bridge.failSave = false
    await click('#status')
    await p.waitForFunction(() => !failure && !writing)
    await p.reload()
    await u.ready()
    assert.equal(await read(() => group(locate('talpha2').t)), 1)
  }
)
scenario(
  'editor and panel share annotations and wires, camera independent, full editor opens selected workspace',
  async (u) => {
    const { p, bridge, approvedNote, wire, workspace } = u
    const other = await session(browser, bridge, { surface: 'panel', width: 365, height: 780 })
    try {
      assert.equal(await other.p.isVisible('#full'), true)
      assert.equal(await p.isVisible('#full'), false)
      const sideCam = await other.read(() => ({ ...cam }))
      const a = await approvedNote('talpha1', '跨页批注')
      await wire(a, 'tbeta1')
      await other.p.waitForFunction(() => w.e.length === 1)
      assert.deepEqual(await other.read(() => ({ ...cam })), sideCam)
      assert.deepEqual((await other.read(snapshot)).notes, ['跨页批注'])
      await other.workspace(1)
      await other.click('#full')
      await p.waitForFunction((id) => w.id === id && !busy, boards[1])
      const note = await u.note('tbeta21', '编辑器添加')
      await other.click('[data-mode="2"]')
      await other.click('[data-quick-edit="' + note + '"]')
      await other.p.fill('#fnote', '侧栏修改')
      await other.click('#modal .primary')
      await p.waitForFunction(() => locate('tbeta21').t.notes[0].text === '侧栏修改')
      assert.deepEqual((await u.read(snapshot)).notes, ['侧栏修改'])
      await workspace(0)
      assert.deepEqual((await u.read(snapshot)).notes, ['跨页批注'])
      await other.p.evaluate(() => window._post('workspace.changed', { context: { workspaceId: 'one' } }))
      bridge.active = 2
      await other.p.evaluate(() => window._post('workspace.changed', { context: { workspaceId: 'two' } }))
      await other.p.waitForFunction((id) => w.id === id && !busy, boards[2])
      assert.equal(await u.read(() => w.id), boards[0])
    } finally {
      await other.done()
    }
  }
)
const sidebar = { surface: 'panel', width: 352, height: 830 }
const taskRows = (p) =>
  p
    .locator('.taskRow')
    .evaluateAll((rows) =>
      rows.map((row) => [row.querySelector('span').textContent, row.querySelector('input').checked])
    )
async function addTask(p, text, mouse = false) {
  await p.fill('#taskInput', text)
  if (mouse) await p.click('#addTask')
  else await p.keyboard.press('Enter')
}
scenario(
  'tasks are separate from the canvas, drag, keys, check, cancel and undo survive workspace switches',
  async (u) => {
    const { p, bridge, workspace, idle, click } = u
    await idle()
    await p.fill('#taskInput', '   ')
    assert.ok(await p.isDisabled('#addTask'))
    await p.keyboard.press('Enter')
    assert.deepEqual(await taskRows(p), [])
    await p.keyboard.type('  f / h v  ')
    await p.keyboard.press('Enter')
    await addTask(p, '<b>核对</b>', true)
    await addTask(p, '回访')
    assert.equal(await n(p, '#taskList b,#modal[open]'), 0)
    await p.locator('.taskRow input').first().click()
    const start = [
      ['f / h v', true],
      ['<b>核对</b>', false],
      ['回访', false]
    ]
    assert.deepEqual(await taskRows(p), start)
    const first = await u.point('.taskHandle'),
      last = await u.point('#taskList > .taskBranch:last-child .taskHandle')
    await p.mouse.move(...first)
    await p.mouse.down()
    await p.mouse.move(...last, { steps: 7 })
    assert.ok(await p.isVisible('.taskGhost'))
    await p.keyboard.press('Escape')
    await p.mouse.up()
    assert.deepEqual(await taskRows(p), start)
    await u.move(first, last)
    const expected = [...start.slice(1), start[0]]
    assert.deepEqual(await taskRows(p), expected)
    await p.locator('.taskHandle').last().press('ArrowUp')
    await p.keyboard.press('Control+z')
    assert.deepEqual(await taskRows(p), expected)
    await click('#taskUndo')
    assert.deepEqual(await taskRows(p), start)
    await click('#taskRedo')
    await p.fill('#taskInput', '当前草稿')
    await workspace(1)
    assert.equal(await p.inputValue('#taskInput'), '')
    assert.deepEqual(await taskRows(p), [])
    await addTask(p, '其他任务')
    await workspace(0)
    assert.equal(await p.inputValue('#taskInput'), '当前草稿')
    assert.deepEqual(await taskRows(p), expected)
    assert.deepEqual(
      [...bridge.storage.keys()].sort(),
      boards
        .slice(0, 2)
        .map((id) => 'tasks.v1.' + id)
        .sort()
    )
    await p.reload()
    await u.ready()
    await idle()
    assert.deepEqual(await taskRows(p), expected)
    assert.equal(await p.textContent('#taskCount'), '1 / 3')
    await workspace(1)
    assert.deepEqual(await taskRows(p), [['其他任务', false]])
  },
  sidebar
)

scenario(
  'task menu edits, moves and removes; storage failure is recoverable with no lost input',
  async (u) => {
    const { p, click, bridge, idle, choose } = u
    await addTask(p, '查看笔记')
    await addTask(p, '同步')
    await click('[data-task-menu]')
    await choose('下移')
    await click('[data-task-menu]')
    await choose('编辑任务')
    await p.fill('#taskName', '同步卡片')
    await p.keyboard.press('Enter')
    await idle()
    assert.deepEqual(await taskRows(p), [
      ['同步卡片', false],
      ['查看笔记', false]
    ])
    bridge.failTasks = true
    await click('[data-task-menu]')
    await choose('删除任务')
    await click('#modal .primary')
    await idle()
    assert.equal((await taskRows(p)).length, 1)
    assert.ok(await p.isVisible('#taskProblem'))
    bridge.failTasks = false
    await click('#taskProblem')
    await idle()
    assert.equal(await p.isVisible('#taskProblem'), false)
    assert.deepEqual(bridge.storage.get('tasks.v1.' + boards[0]).rows, [{ text: '查看笔记', done: false }])
    await click('#taskUndo')
    assert.deepEqual(await taskRows(p), [
      ['同步卡片', false],
      ['查看笔记', false]
    ])
  },
  sidebar
)

scenario(
  'task conflicts prompt before replacing another panel and checking does not reorder tasks',
  async (u) => {
    const { bridge, p, idle, click } = u
    await addTask(p, '基础任务')
    await idle()
    const other = await session(browser, bridge, sidebar)
    try {
      await other.click('[data-task-menu]')
      await other.choose('编辑任务')
      await other.p.fill('#taskName', '第二个窗口')
      await click('.taskRow input')
      await idle()
      await other.p.keyboard.press('Enter')
      await other.p.waitForSelector('#taskProblem')
      await other.click('#taskProblem')
      await other.click('#modal .primary')
      await other.idle()
      assert.deepEqual(await taskRows(other.p), [['基础任务', true]])
      await addTask(other.p, '新任务')
      await p.waitForSelector('#taskList > .taskBranch:nth-child(2)')
      assert.deepEqual(await taskRows(p), [
        ['基础任务', true],
        ['新任务', false]
      ])
    } finally {
      await other.done()
    }
  },
  sidebar
)

scenario(
  'panel title locates the turn without reading in an existing or just-mounted editor',
  async (u) => {
    const { bridge, p, click } = u
    bridge.noLauncher = true
    await click('#full')
    await p.waitForSelector('#msg')
    assert.match(await p.textContent('#msg'), /标签栏/)
    bridge.noLauncher = false
    await p.fill('#quickSearch', '首批访谈')
    await p.keyboard.press('Enter')
    await p.waitForFunction(() => !openingCanvas)
    const editor = await session(browser, bridge)
    try {
      await editor.p.waitForSelector('.prompt[data-open=talpha1]:focus')
      assert.equal(await editor.read(() => locate('talpha1').t.read), false)
      await p.fill('#quickSearch', '')
      await click('[data-jump=tbeta1]')
      await editor.p.waitForSelector('.prompt[data-open=tbeta1]:focus')
      assert.deepEqual(bridge.opened, [])
      await editor.workspace(1)
      await p.waitForFunction((id) => w.id === id && !busy, boards[1])
      assert.equal(await n(p, '[data-jump=tbeta21]'), 1)
    } finally {
      await editor.done()
    }
  },
  sidebar
)

scenario(
  'panel arrow requires exact native identity, preserves pending tasks and initial editor layout',
  async (u) => {
    const { bridge, p, click, read, idle } = u
    const target = '[data-read-turn=talpha1]'
    const success = {
      opened: true,
      active: true,
      key: boards[0],
      chat: true,
      cardId: 'calpha',
      turnId: 'talpha1',
      located: true
    }
    for (const mismatch of [
      { located: false },
      { key: boards[1] },
      { cardId: 'other' },
      { turnId: 'stale' }
    ]) {
      bridge.navigationReply = () => ({ ...success, ...mismatch })
      await click(target)
      await waitForRead(p)
      assert.equal(await read(() => locate('talpha1').t.read), false)
    }
    let complete
    bridge.navigationReply = () =>
      new Promise((resolve) => {
        complete = resolve
      })
    await click(target)
    await p.waitForSelector(target + '[aria-busy=true]')
    await addTask(p, '待定位')
    await idle()
    complete(success)
    await waitForRead(p)
    assert.ok(storedRead(bridge))
    await click('[data-mode="1"]')
    assert.equal(await n(p, '.s1 [data-jump=talpha1]'), 1)
    assert.deepEqual(await taskRows(p), [['待定位', false]])
    const editor = await session(browser, bridge)
    try {
      assert.equal(await editor.read(() => new Set(w.cs.map((c) => [c.x, c.y].join())).size), 3)
      assert.equal(await n(editor.p, '.s1 [data-note=talpha1]'), 1)
    } finally {
      await editor.done()
    }
  },
  sidebar
)

for (const width of [250, 335, 410, 580, 770, 1040, 1360]) {
  scenario(
    'responsive controls, card, workspace picker ' + width,
    async (u) => {
      const { p, click } = u
      for (const sel of ['#space', '#layout', '#new', '#restore', '#search', '#tools', '#zoom', '#ccalpha'])
        await safeBounds(p, sel)
      await click('#space')
      await safeBounds(p, '#modal')
      assert.equal(await n(p, '.spaceChoice'), 4)
      await p.keyboard.press('Escape')
      await click('#new')
      await safeBounds(p, '#menu')
      await u.choose('新建本地草稿')
      await safeBounds(p, '#modal')
      await p.keyboard.press('Escape')
      await click('[data-act=help]')
      await safeBounds(p, '#modal')
    },
    { width, height: 800 }
  )
  scenario(
    'auxiliary panel toolbar, tasks, review and workspace picker ' + width,
    async ({ p, click }) => {
      for (const sel of [
        '#space',
        '#full',
        '#sync',
        '#taskInput',
        '#taskRedo',
        '#taskUndo',
        '#quickSearch',
        '#reviewModes',
        '#quickList [data-jump=talpha1]'
      ]) {
        await safeBounds(p, sel)
      }
      assert.equal(await p.isVisible('#view'), false)
      assert.equal(await n(p, '#cards .card'), 0)
      assert.equal(await p.evaluate(() => document.body.scrollWidth <= innerWidth), true)
      await click('#space')
      await safeBounds(p, '#modal')
      assert.equal(await n(p, '.spaceChoice'), 4)
      await p.keyboard.press('Escape')
    },
    { surface: 'panel', width, height: 800 }
  )
}

scenario('camera-only edits survive reload and resizing preserves the world-space center', async (u) => {
  const { read, p, click, move, idle } = u
  await move([344, 165], [411, 220])
  await click('[data-act=plus]')
  await p.waitForFunction(() => !!layoutStored && !viewing && !writing)
  const state = await read(coordinates)
  await p.reload()
  await u.ready()
  assert.deepEqual(await read(coordinates), state)
  const center = () => [(view.clientWidth / 2 - cam.x) / cam.z, (view.clientHeight / 2 - cam.y) / cam.z]
  const start = await read(center)
  await p.setViewportSize({ width: 1100, height: 720 })
  await p.waitForFunction(() => lastSize[0] === 1100)
  await idle()
  const before = await read(center)
  close(start[0], before[0])
  close(start[1], before[1])
  await p.reload()
  await u.ready()
  const after = await read(center)
  close(start[0], after[0])
  close(start[1], after[1])
})
scenario(
  'keyboard-only pins and Escape cancellation, change group icon, note draft remains during external update',
  async (u) => {
    const { p, read, approvedNote, click, idle } = u
    const a = await approvedNote('talpha1', '键盘输入')
    await p.locator('[data-out="' + a + '"]').press('Enter')
    assert.equal(await read(() => pending), a)
    await p.keyboard.press('Escape')
    assert.equal(await read(() => pending), '')
    await p.locator('[data-out="' + a + '"]').press('Space')
    await p.locator('[data-in="tbeta1"]').press('Enter')
    await idle()
    assert.equal((await read(snapshot)).e, 1)
    await click('[data-edit="' + a + '"]')
    await p.fill('#fnote', '进行中的编辑')
    await p.evaluate(() => window._post('agent.status.changed', {}))
    assert.equal(await p.inputValue('#fnote'), '进行中的编辑')
    await click('#modal .primary')
    assert.deepEqual((await read(snapshot)).notes, ['进行中的编辑'])
  }
)
scenario(
  'touchscreen pinch and pan, one-finger card drag, tap-to-wire',
  async (u) => {
    const { p, point, approvedNote, read } = u
    const cdp = await p.context().newCDPSession(p)
    const touch = async (type, points) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
    const orig = await read(coordinates)
    await touch('touchStart', [
      [440, 205],
      [590, 205]
    ])
    await touch('touchMove', [
      [410, 205],
      [620, 205]
    ])
    await touch('touchEnd', [])
    const pinch = await read(coordinates)
    assert.ok(pinch.cam.z > orig.cam.z)
    await touch('touchStart', [[700, 210]])
    await touch('touchMove', [[735, 235]])
    await touch('touchEnd', [])
    const pan = await read(coordinates)
    close(pan.cam.x - pinch.cam.x, 35)
    await u.zoomFit()
    const [x, y] = await point('#ccalpha .name')
    await touch('touchStart', [[x, y]])
    await touch('touchMove', [[x + 18, y - 31]])
    await touch('touchEnd', [])
    const moved = await read(coordinates)
    assert.notDeepEqual(orig.nodes, moved.nodes)
    const a = await approvedNote('talpha1', '触摸测试')
    await p.touchscreen.tap(...(await point('[data-out="' + a + '"]')))
    await p.touchscreen.tap(...(await point('[data-in=tbeta2]')))
    assert.equal((await read(snapshot)).e, 1)
    await cdp.detach()
  },
  { touch: true }
)
scenario(
  'overlapping edits prompt before resolving, no silent overwrite between panel and editor',
  async (u) => {
    const { p, bridge, click, read } = u
    const panel = await session(browser, bridge, { surface: 'panel', width: 1050, height: 780 })
    try {
      await click('[data-read=talpha1]', { modifiers: ['Alt'] })
      await panel.click('[data-read-turn=tbeta1]', { modifiers: ['Alt'] })
      await panel.p.waitForFunction(() => failure === 'conflict')
      assert.ok(await panel.p.isVisible('#status'))
      await panel.click('#status')
      await panel.click('#modal .primary')
      await panel.p.waitForFunction(() => !busy && !failure)
      assert.equal(await panel.read(() => group(locate('talpha1').t)), 1)
      assert.equal(await panel.read(() => group(locate('tbeta1').t)), 0)
      await click('[data-read=talpha2]', { modifiers: ['Alt'] })
      await panel.click('[data-read-turn=tbeta2]', { modifiers: ['Alt'] })
      await panel.p.waitForFunction(() => failure === 'conflict')
      await panel.click('#status')
      await panel.click('#keepLocal')
      await p.waitForFunction(() => group(locate('tbeta2').t) === 1)
      assert.equal(await read(() => group(locate('talpha2').t)), 0)
    } finally {
      await panel.done()
    }
  }
)
scenario(
  'same-card links never intersect text, many annotations can share separate inner tracks',
  async (u) => {
    const { p, approvedNote, wire, read } = u
    const a = await approvedNote('talpha1', '建议1'),
      b = await approvedNote('talpha1', '建议2'),
      c = await approvedNote('talpha2', '建议3')
    await wire(a, 'talpha3')
    await wire(b, 'talpha2')
    await wire(c, 'talpha1')
    assert.equal(await n(p, '#wires .wire'), 0)
    const result = await read(() => {
      const card = document.querySelector('#ccalpha').getBoundingClientRect()
      const svg = document.querySelector('.localLinks').getBoundingClientRect()
      const words = $$('#ccalpha .prompt, #ccalpha .num, #ccalpha .notebox').map((e) =>
        e.getBoundingClientRect()
      )
      const boxes = $$('.localLinks .wire')
      for (const path of boxes) {
        for (let i = 0; i <= path.getTotalLength(); i += 1) {
          const a = path.getPointAtLength(i),
            x = svg.left + a.x * cam.z,
            y = svg.top + a.y * cam.z
          if (x < card.left || x > card.right || y < card.top || y > card.bottom) return 'outside'
          if (words.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom)) return 'text'
        }
      }
      return [boxes.length, new Set(tracks.get('calpha').map((e) => e.slot)).size]
    })
    assert.deepEqual(result, [3, 3])
  }
)
scenario('seeded dense layout, sampled every five units, no blocked paths or duplicate lines', async (u) => {
  const measure = ({ amount = 10, edges = 14, rounds = 10 } = {}) => {
    let report = { paths: 0, collisions: 0, falls: 0, slowest: 0, total: 0, duplicate: 0, example: null }
    let seed = 1259
    function rnd(n) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return Math.floor((seed / 4294967296) * n)
    }
    const orig = copy(w.cs[0])
    w.cs = Array.from({ length: amount }, (_, i) => {
      const c = copy(orig)
      c.id = 'test' + i
      c.name = '会话 ' + (i + 1)
      c.color = i % 4
      c.turns.forEach((t, j) => {
        t.id = 'msg' + i + '-' + j
        t.notes = [{ id: 'anno' + i + '-' + j, text: '执行测试 ' + i + j, approved: true }]
      })
      return c
    })
    let old = solve
    solve = function (...args) {
      const p = old(...args)
      if (p.some((a, i) => i > 0 && a[0] !== p[i - 1][0] && a[1] !== p[i - 1][1])) report.falls++
      return p
    }
    for (let iter = 0; iter < rounds; iter++) {
      for (let [i, c] of w.cs.entries()) {
        c.x = rnd(520) * Math.floor(i % 4) + rnd(100)
        c.y = rnd(1080) - 400
      }
      w.e = []
      for (let i = 0; i < edges; i++) {
        const from = rnd(amount),
          to = (from + rnd(amount - 1) + 1) % amount
        let link = { a: 'anno' + from + '-' + rnd(3), b: 'msg' + to + '-' + rnd(3) }
        if (!w.e.some((e) => e.a === link.a && e.b === link.b)) w.e.push(link)
      }
      const t = performance.now()
      render()
      const time = performance.now() - t
      report.total += time
      report.slowest = Math.max(report.slowest, time)
      let rects = w.cs.map((c) => ({
        x: pos(c).x,
        y: pos(c).y,
        r: pos(c).x + width(c),
        b: pos(c).y + height(c),
        id: c.id
      }))
      let lines = $$('#wires .wire'),
        d = new Set(lines.map((p) => p.getAttribute('d')))
      report.duplicate += lines.length - d.size
      for (const line of lines) {
        const length = line.getTotalLength()
        report.paths++
        for (let l = 2; l < length; l += 5) {
          const { x, y } = line.getPointAtLength(l)
          let hit = rects.find((c) => x > c.x + 2 && x < c.r - 2 && y > c.y + 2 && y < c.b - 2)
          if (hit) {
            report.collisions++
            report.example ??= { d: line.getAttribute('d'), hit, point: [x, y] }
            break
          }
        }
      }
    }
    solve = old
    return report
  }
  const report = await u.p.evaluate(measure, { amount: 15, edges: 23, rounds: 8 })
  assert.equal(report.collisions, 0, JSON.stringify(report))
  assert.equal(report.falls, 0)
  assert.equal(report.duplicate, 0)
  assert.ok(report.paths > 170)
  const ms = await u.read(() => {
    const before = performance.now()
    for (let i = 0; i < 10; i++) route(true)
    return (performance.now() - before) / 10
  })
  console.log(
    'seeded geometry paths=' +
      report.paths +
      ', obstructed=' +
      report.collisions +
      ', mean preview=' +
      ms.toFixed(1) +
      ' ms'
  )
})

scenario(
  'task tree dates, hierarchy, impact, reorder, storage recovery and workspace isolation',
  async (u) => {
    const { p, idle, click, workspace, bridge } = u
    const item = (path, control) => p.locator('.taskRow[data-path="' + path + '"] ' + control)
    const date = async (days) => click('[data-days="' + days + '"]')
    const submit = async () => {
      await click('#modal .primary')
      await idle()
    }
    const child = async (path, name, days) => {
      await item(path, '[data-task-add]').click()
      await p.fill('#taskName', name)
      if (days !== undefined) await date(days)
      await submit()
    }
    const impacts = () => p.locator('#taskList .taskImpact').allTextContents()
    const numbers = () => p.locator('.taskNumber').allTextContents()
    const key = 'tasks.v1.' + boards[0]
    await idle()
    await click('#draftDue')
    await date(3)
    await submit()
    await addTask(p, '发布')
    await child('0', '准备')
    await child('0', '审校', 1)
    await item('0.1', '[data-task-add]').click()
    await p.fill('#taskName', '复查')
    await date(3)
    assert.equal(await p.textContent('#impactPreview'), '影响 1.2')
    await date(7)
    assert.equal(await p.textContent('#impactPreview'), '影响 1、1.2')
    await submit()
    assert.deepEqual(await numbers(), ['1.', '1.1.', '1.2.', '1.2.1.'])
    assert.deepEqual(await impacts(), ['影响 1、1.2'])
    assert.equal(await item('0.1.0', '[data-task-due]').getAttribute('data-level'), 'yellow')
    assert.equal(await item('0', '[data-task-due]').getAttribute('data-level'), 'red')
    const warning = await item('0.1.0', '.taskImpact').boundingBox()
    const deadline = await item('0.1.0', '[data-task-due]').boundingBox()
    assert.ok(warning.x >= deadline.x + deadline.width && warning.y < deadline.y + deadline.height)
    await item('0.1', '.taskHandle').press('ArrowUp')
    assert.deepEqual(await impacts(), ['影响 1、1.1'])
    await click('#taskUndo')
    await item('0.1', '[data-task-due]').click()
    await click('#clearDue')
    await submit()
    assert.deepEqual(await impacts(), ['影响 1'])
    await item('0', '[data-task-due]').click()
    await date(14)
    await submit()
    assert.deepEqual(await impacts(), [])
    assert.equal(await item('0', '[data-task-due]').getAttribute('data-level'), 'green')
    await click('#taskUndo')
    await item('0.1.0', 'input').check()
    assert.equal(await n(p, '#taskList :indeterminate'), 1)
    await item('0.1', '[data-task-fold]').click()
    await idle()
    assert.ok(bridge.storage.get(key).rows[0].children[1].collapsed)
    await workspace(1)
    assert.deepEqual(await numbers(), [])
    await workspace(0)
    await p.reload()
    await u.ready()
    await idle()
    assert.deepEqual(await numbers(), ['1.', '1.1.', '1.2.'])
    await item('0.1', '[data-task-fold]').click()
    assert.deepEqual(await impacts(), ['影响 1'])
    assert.equal(await item('0.1.0', 'input').isChecked(), true)
    assert.ok(await p.evaluate(() => taskList.scrollWidth <= taskList.clientWidth))
  },
  { ...sidebar, width: 320 }
)

scenario(
  'theme follows the panel and editor across reload without moving wire endpoints or resetting zoom',
  async (u) => {
    const { p, approvedNote, wire, zoomFit, bridge, read } = u
    const a = await approvedNote('talpha1', '输出')
    await zoomFit()
    await wire(a, 'tbeta1', 'drag')
    await wire(a, 'talpha2')
    const initial = await read(() => ({ ...cam }))
    const panel = await session(browser, bridge, sidebar)
    try {
      const choose = async (origin, id) => {
        await origin.click('#themeButton')
        await origin.click('[data-choose-theme="' + id + '"]')
        for (const frame of [panel.p, p])
          await frame.waitForFunction((expected) => document.documentElement.dataset.theme === expected, id)
      }
      assert.equal(await read(() => themeRoot.dataset.theme), 'dark')
      for (const theme of ['circuit', 'sketch', 'light']) {
        await choose(theme === 'sketch' ? u : panel, theme)
        const state = await read(() => {
          const paths = $$('.wire').map((e) => e.getAttribute('d'))
          const path = $('#wires .wire')
          const last = path.getPointAtLength(path.getTotalLength())
          const [x, y] = center($('[data-in=tbeta1]'))
          return {
            paths,
            error: Math.hypot(last.x - x, last.y - y),
            cam: { ...cam },
            font: parseFloat(getComputedStyle($('.prompt')).fontSize)
          }
        })
        assert.equal(state.paths.length, 2)
        assert.ok(state.error < 1.5)
        assert.deepEqual(state.cam, initial)
        assert.equal(await n(p, '.question [data-out]'), 0)
        if (theme === 'circuit') assert.ok(state.paths.every((d) => !/[CQ]/i.test(d)))
        if (theme === 'sketch') {
          assert.ok(state.font >= 18)
          assert.ok(state.paths.every((d) => /[CQ]/i.test(d)))
        }
      }
      await panel.p.reload()
      await panel.ready()
      assert.equal(await panel.read(() => themeRoot.dataset.theme), 'light')
      await choose(panel, 'dark')
      assert.equal(bridge.storage.get('appearance.theme.v1'), 'dark')
    } finally {
      await panel.done()
    }
  }
)
