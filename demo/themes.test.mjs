// 四套主题使用同一份合成画布。测真实控件、连线命中与重载，不访问个人数据。
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { launch } from './browser.mjs'

let browser
before(async () => {
  browser = await launch()
})
after(async () => browser?.close())

async function board(t, phone = false, init) {
  const p = await browser.newPage({
    offline: true,
    locale: 'zh-CN',
    viewport: phone ? { width: 320, height: 680 } : { width: 1440, height: 900 },
    isMobile: phone,
    hasTouch: phone
  })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  t.after(async () => {
    await p.close()
    assert.deepEqual(errors, [])
  })
  p.setDefaultTimeout(5000)
  if (init) await p.addInitScript(init)
  await p.goto(new URL('Threadboard.html', import.meta.url).href)
  return p
}

const themes = ['dark', 'light', 'circuit', 'sketch']
const selected = (p) => p.getAttribute('html', 'data-theme')
const switchTo = async (p, id) => {
  await p.click('#themeButton')
  await p.click(`[data-choose-theme="${id}"]`)
  assert.equal(await selected(p), id)
  assert.equal(await p.isVisible('#themePicker'), false)
}

test('默认深色，键盘切换不改布局、缩放、历史或草稿，所有工作区与刷新共用偏好', async (t) => {
  const p = await board(t)
  assert.equal(await selected(p), 'dark')
  await p.click('[data-task-fold]')
  await p.click('[data-act="plus"]')
  await p.locator('.taskRow input').last().click()
  await p.fill('#taskInput', '临时输入')
  await p.fill('#quickSearch', '搜索')
  const snapshot = () => p.evaluate(() => JSON.stringify([cam, w, undo, redo, sideFor()]))
  await p.evaluate(() => save())
  const before = await snapshot()
  await p.locator('#themeButton').press('Enter')
  await p.waitForSelector('[data-choose-theme="dark"]:focus')
  assert.deepEqual(
    (await p.locator('.themeLabel').allTextContents()).map((x) => x.trim()),
    ['深色', '浅色', '电路', '手绘']
  )
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Enter')
  assert.equal(await selected(p), 'light')
  assert.equal(await p.evaluate(() => document.activeElement.id), 'themeButton')
  assert.equal(await snapshot(), before)
  for (const theme of ['circuit', 'sketch']) {
    await switchTo(p, theme)
    assert.equal(await snapshot(), before)
    assert.equal(await p.inputValue('#taskInput'), '临时输入')
    assert.equal(await p.inputValue('#quickSearch'), '搜索')
  }
  await p.click('#space')
  await p.click('#menu [title="播客工作室"]')
  assert.equal(await selected(p), 'sketch')
  await p.reload()
  assert.equal(await selected(p), 'sketch')
  await p.click('#chatTab')
  await p.locator('#themeButton').press('Space')
  await p.waitForSelector('[data-choose-theme=sketch]:focus')
  await p.keyboard.press('Escape')
  assert.ok(await p.isVisible('#detail[open]'))
  assert.equal(await selected(p), 'sketch')
  await switchTo(p, 'dark')
  assert.ok(await p.isVisible('#detail[open]'))
  await p.reload()
  assert.equal(await selected(p), 'dark')
})

test('四套主题覆盖顶栏、侧栏、会话、菜单和日期弹窗，截止标签保留颜色含义与可读对比度', async (t) => {
  const p = await board(t)
  const swatches = []
  for (const id of themes) {
    await switchTo(p, id)
    await p.click('#chatTab')
    await p.locator('[data-task-menu]').first().click()
    const menuColor = await p.locator('#menu').evaluate((el) => getComputedStyle(el).backgroundColor)
    await p.click('#menu [title="设置截止日期"]')
    const sample = await p.evaluate(() => {
      const bg = (s) => getComputedStyle(document.querySelector(s)).backgroundColor
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
      function rgb(css) {
        ctx.clearRect(0, 0, 1, 1)
        ctx.fillStyle = css
        ctx.fillRect(0, 0, 1, 1)
        return [...ctx.getImageData(0, 0, 1, 1).data]
      }
      const lum = (values) =>
        values
          .slice(0, 3)
          .map((x) => x / 255)
          .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
          .reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i] * v, 0.05)
      const panel = rgb(bg('#assist'))
      const labels = [...document.querySelectorAll('[data-task-due]')].map((button) => {
        const s = getComputedStyle(button),
          ink = rgb(s.color),
          [r, g, b, a] = rgb(s.backgroundColor)
        const fg = lum(ink),
          back = lum([r, g, b].map((c, i) => (c * a + panel[i] * (255 - a)) / 255))
        return [button.dataset.level, Math.max(fg / back, back / fg), ink.slice(0, 3)]
      })
      return {
        swatches: ['header', '#assist', '#detail', '#modal', '#view', '.card'].map(bg),
        scheme: getComputedStyle(document.querySelector('#taskDue')).colorScheme,
        labels
      }
    })
    assert.equal(sample.scheme, id === 'dark' ? 'dark' : 'light')
    assert.deepEqual(
      sample.labels.map(([level]) => level),
      ['red', 'yellow', 'green']
    )
    for (const [level, contrast, [r, g, b]] of sample.labels) {
      assert.ok(contrast >= 4.5, `${id} ${level} 文字对比度 ${contrast}`)
      if (level === 'red') assert.ok(r > g && r > b)
      if (level === 'yellow') assert.ok(r > g && g > b)
      if (level === 'green') assert.ok(g > r && g > b)
    }
    swatches.push([...sample.swatches, menuColor])
    await p.keyboard.press('Escape')
    await p.click('#goCanvas')
  }
  for (let i = 0; i < swatches[0].length; i++) {
    assert.ok(new Set(swatches.map((sample) => sample[i])).size >= 3)
  }
})

test('电路是正交折线，手绘使用平滑笔画，缩放与重新绘制保持端点及线形', async (t) => {
  const p = await board(t)
  // 用已确认的批注补一条同卡连线。
  const [a, b] = await p.evaluate(() => [w.cs[0].turns[1].notes[0].id, w.cs[0].turns[0].id])
  await p.click(`[data-out="${a}"]`)
  await p.click(`[data-in="${b}"]`)
  assert.equal(await p.locator('.localLinks .wire').count(), 1)
  const expected = await p.evaluate(() => w.e)
  for (const id of themes) {
    await switchTo(p, id)
    const info = await p.evaluate(async () => {
      // 对比端口最终的填色，排除刚接好线时尚未结束的过渡帧。
      const animations = document.getAnimations().filter((a) => a instanceof CSSTransition)
      await Promise.allSettled(animations.map((animation) => animation.finished))
      const wires = [...document.querySelectorAll('#wires .wire')]
      const paths = [...document.querySelectorAll('.wire')].map((el) => el.getAttribute('d'))
      const endpointsMatch = wires.every((el) => {
        const e = w.e[el.dataset.wire],
          src = endpoints.get(e.a),
          dst = endpoints.get(e.b)
        return (
          [src, dst].every((port, i) => {
            const point = el.getPointAtLength(i ? el.getTotalLength() : 0),
              [x, y] = center(port)
            return Math.hypot(point.x - x, point.y - y) <= (port.dataset.count ? 38 : 1)
          }) &&
          getComputedStyle(el.nextElementSibling).stroke === getComputedStyle(src, ':before').backgroundColor
        )
      })
      const size = (s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)
      return { paths, endpointsMatch, fonts: ['.card .prompt', '.card .notebox', '.taskRow label'].map(size) }
    })
    assert.equal(info.paths.length, expected.length)
    assert.ok(info.endpointsMatch, id)
    if (id === 'circuit') {
      for (const d of info.paths) {
        assert.doesNotMatch(d, /[QC]/)
        const points = d
          .slice(1)
          .split(' L')
          .map((x) => x.split(',').map(Number))
        assert.ok(points.every(([x, y], i) => !i || x === points[i - 1][0] || y === points[i - 1][1]))
      }
    }
    if (id === 'sketch') {
      assert.ok(info.paths.every((d) => d.includes(' Q')))
      assert.ok(info.fonts.every((n, i) => n >= [18, 17, 15][i]))
    }
    await p.click('[data-act="plus"]')
    await p.click('[data-act="minus"]')
    await p.evaluate(() => route())
    assert.deepEqual(
      await p.locator('.wire').evaluateAll((paths) => paths.map((el) => el.getAttribute('d'))),
      info.paths
    )
    const point = await p.evaluate(() => {
      for (const wire of document.querySelectorAll('#wires .wire')) {
        const location = wire.getPointAtLength(wire.getTotalLength() / 2).matrixTransform(wire.getScreenCTM())
        if (document.elementFromPoint(location.x, location.y) === wire) return [location.x, location.y]
      }
    })
    assert.ok(point, id)
    await p.mouse.click(...point)
    await p.click('#menu [title="断开连线"]')
    assert.equal(await p.evaluate(() => w.e.length), expected.length - 1)
    await p.click('[data-act="undo"]')
    assert.deepEqual(await p.evaluate(() => w.e), expected)
  }
  await p.click('.unit .unitfoot [data-inside]')
  await p.click('[data-act="fit"]')
  for (const id of themes) {
    await switchTo(p, id)
    assert.equal(await p.locator('.expanded').count(), 1)
    assert.equal(await p.locator('.wire').count(), expected.length)
    assert.equal(await p.locator('.turn .question .out').count(), 0)
    assert.ok(
      await p.evaluate(() =>
        [...document.querySelectorAll('.members.free>.card')].every((el) => {
          const box = el.getBoundingClientRect(),
            parent = el.closest('.members').parentElement.getBoundingClientRect()
          return (
            box.top > parent.top &&
            box.left > parent.left &&
            box.bottom < parent.bottom &&
            box.right < parent.right
          )
        })
      )
    )
  }
})

test('手机上从顶栏和抽屉都能切换，选择器不越界，日期与子任务可操作', async (t) => {
  const p = await board(t, true)
  for (const [width, id] of [
    [320, 'circuit'],
    [390, 'sketch'],
    [430, 'light']
  ]) {
    await p.setViewportSize({ width, height: 720 })
    await p.tap('#themeButton')
    const check = async () => {
      const rect = await p.locator('#themePicker').boundingBox()
      assert.ok(rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= 720)
    }
    await check()
    await p.tap(`[data-choose-theme="${id}"]`)
    await p.tap('#showAssist')
    await p.tap('#drawerTheme')
    await check()
    await p.keyboard.press('Escape')
    assert.equal(await selected(p), id)
    assert.ok(await p.isVisible('#assist'))
    await p.locator('[data-task-add]').first().tap()
    await p.fill('#taskName', '新增任务 ' + width)
    await p.tap('[data-days="7"]')
    await p.tap('#modal .primary')
    assert.ok(await p.evaluate(() => taskList.scrollWidth <= taskList.clientWidth))
    await p.tap('#drawerTheme')
    await p.tap('[data-choose-theme=dark]')
    assert.ok(await p.isVisible('#assist'))
    assert.equal(await selected(p), 'dark')
    await p.tap('#hideAssist')
    assert.ok(await p.evaluate(() => $('header').scrollWidth <= $('header').clientWidth))
  }
})

test('损坏的主题名回退到深色，存储不可用时仍可临时使用主题与清单', async (t) => {
  const p = await board(t)
  await p.evaluate(() => localStorage.setItem(THEME_KEY, '__proto__'))
  await p.reload()
  assert.equal(await selected(p), 'dark')
  const blocked = await board(t, false, () => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('storage disabled')
      }
    })
  })
  await switchTo(blocked, 'circuit')
  await blocked.fill('#taskInput', '仅在本页查看')
  await blocked.keyboard.press('Enter')
  assert.equal(await blocked.locator('.taskRow label span').last().textContent(), '仅在本页查看')
  assert.ok(await blocked.isVisible('#temporary'))
  await blocked.reload()
  assert.equal(await selected(blocked), 'dark')
})
