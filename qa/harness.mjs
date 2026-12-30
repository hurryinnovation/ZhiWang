import { chromium } from 'playwright-core'
import { existsSync } from 'node:fs'
import { createStore, transfers } from '../src/worker.mjs'
import { key } from '../src/journal.mjs'
import assert from 'node:assert/strict'

export const appUrl = new URL('../src/index.html', import.meta.url).href
export async function launch() {
  const executablePath = [
    process.env.ZHIWANG_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].find((p) => p && existsSync(p))
  if (!executablePath) throw new Error('Set ZHIWANG_BROWSER to Chromium or Chrome executable')
  return chromium.launch({ executablePath, headless: true })
}
export const boards = ['A', 'B', 'C', 'D'].map((n) => key('w', n))
function sampleCard(prefix, name, prompts) {
  return {
    id: 'c' + prefix,
    name,
    source: 'chat',
    live: true,
    model: 'Codex',
    turns: prompts.map((prompt, i) => ({ id: 't' + prefix + (i + 1), prompt }))
  }
}
export function sampleSources() {
  const first = sampleCard('alpha', '研究与访谈', [
    '梳理首批访谈里的问题',
    '汇总三种导航路径，提炼用户最关心的三个功能，按照使用频次给出优先级及具体示例，分开列出未验证的观点和结论。',
    '整理本周评审要点'
  ])
  const second = sampleCard('beta', '交互设计', ['建立主画布草图', '整理交互细节', '辅助功能检查'])
  const third = sampleCard('gamma', '组件实现', ['搭建卡片与画布', '添加端口点击反馈', '复查缩放边界'])
  return [
    [first, second, third],
    [sampleCard('beta2', second.name, ['另一个工作区同名会话', '其余信息'])],
    [],
    Array.from({ length: 15 }, (_, i) =>
      sampleCard(
        'd' + i + '_',
        '测试卡片 ' + i,
        Array.from(
          { length: i === 0 ? 123 : 3 },
          (_, j) =>
            '工作项目 ' + i + ' 的第 ' + (j + 1) + ' 项 · ' + (j === 2 ? '<a onclick=bad()>链接</a>' : '')
        )
      )
    )
  ]
}
export function mockBridge() {
  const live = sampleSources(),
    storage = new Map(),
    calls = [],
    frames = new Map()
  const api = {
    storage: {
      get: async (k) => storage.get(k),
      set: async (k, v) => {
        storage.set(k, structuredClone(v))
        if (!state.muteStorage) api.panels.post('storage.changed', { key: k })
      }
    },
    panels: {
      post: (e, data) => {
        if (e === 'board.changed' && state.muteBoard) return
        for (const p of frames.values())
          if (!p.isClosed()) p.evaluate(([e, data]) => window._post(e, data), [e, data]).catch(() => {})
      }
    }
  }
  const store = createStore(api),
    pages = transfers()
  const state = {
    storage,
    live,
    calls,
    frames,
    active: 0,
    failNav: false,
    failLoad: false,
    failSave: false,
    hold: false,
    opened: []
  }
  async function request(caller, surface, name, args) {
    calls.push({ caller, surface, name, args })
    if (name === 'projects.list')
      return {
        surface,
        ...(surface === 'editor' && state.intent ? { intent: state.intent } : {}),
        ...(surface === 'panel' && state.selected ? { selected: state.selected } : {}),
        spaces: boards.map((id, i) => ({
          id,
          name: ['工作区一', '工作区二', '空白画布', '长会话'][i],
          project: '织网测试',
          label: '测试项目 / ' + ['工作区一', '工作区二', '空白画布', '长会话'][i],
          active: i === state.active,
          summary: { cards: live[i].length, turns: live[i].reduce((n, c) => n + c.turns.length, 0) }
        })),
        projects: 1,
        remote: 0
      }
    if (name === 'board.next') return pages.take(args.token, caller)
    const { id } = args
    assert.ok(boards.includes(id))
    if (name === 'board.status') return store.status(id, args.token)
    if (name === 'tasks.load') return store.readTasks(id)
    if (name === 'tasks.save') {
      if (state.failTasks) throw Error('Task store unavailable')
      return store.saveTasks(args)
    }
    if (name === 'board.load') {
      if (state.failLoad) throw Error('read failure')
      const src = live[boards.indexOf(id)]
      return pages.start(
        {
          source: { cards: src, issues: [] },
          state: await store.read(id),
          camera: storage.get(surface + id) || null
        },
        caller
      )
    }
    if (name === 'board.save') {
      if (state.failSave) throw Error('storage unavailable')
      if (state.hold)
        await new Promise((resolve) => {
          state.release = resolve
        })
      return store.save(args)
    }
    if (name === 'camera.save') {
      storage.set(surface + id, args.cam)
      return { saved: true }
    }
    if (name === 'workspace.open') {
      if (state.failNav) throw Error('navigation failed')
      const reply = await store.open(args, async ({ review, ...target }) => {
        state.opened.push(target)
        if (state.navigationReply) return state.navigationReply(target)
        if (!args.turnId) return { opened: true, terminal: false }
        return {
          opened: true,
          active: true,
          key: args.id,
          chat: true,
          cardId: args.card,
          located: true,
          turnId: args.turnId
        }
      })
      if (state.holdReply)
        await new Promise((resolve) => {
          state.releaseReply = resolve
        })
      return reply
    }
    if (name === 'canvas.open') {
      if (state.noLauncher) return { opened: false }
      state.intent = { ...args, token: 'test' + calls.length, until: Date.now() + 15000 }
      api.panels.post('canvas.show', state.intent)
      return { opened: true }
    }
    if (name === 'canvas.selected') {
      if (state.intent?.token === args.token) state.intent = null
      state.selected = id
      api.panels.post('canvas.selected', { id })
      return { selected: true }
    }
    throw Error('Unexpected method ' + name)
  }
  return Object.assign(state, { request, frameStorage: api.storage })
}
export async function session(browser, bridge = mockBridge(), opts = {}) {
  const surface = opts.surface || 'editor',
    caller = surface + '-' + (bridge.frames?.size || 0)
  const context = await browser.newContext({
    viewport: { width: opts.width || 1420, height: opts.height || 910 },
    locale: 'zh-CN',
    deviceScaleFactor: 1,
    hasTouch: !!opts.touch
  })
  const p = await context.newPage()
  p.setDefaultTimeout(3200)
  bridge.frames?.set(caller, p)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message + ' ' + e.stack?.slice(0, 180)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 120))
  })
  await p.exposeFunction('_request', (name, data) => bridge.request(caller, surface, name, data))
  await p.exposeFunction('_storageGet', (key) => bridge.frameStorage?.get(key))
  await p.exposeFunction('_storageSet', (key, value) => bridge.frameStorage?.set(key, value))
  await p.addInitScript(() => {
    const callbacks = {}
    const subscribe = (event, fn) => {
      ;(callbacks[event] ??= []).push(fn)
      return { dispose() {} }
    }
    window._post = (e, data) => {
      for (const fn of callbacks[e] || []) fn(data)
    }
    // Orca 1.4.324 provides a document object in the sidebar too. Only editors need its contents.
    window.orca = {
      storage: {
        get: window._storageGet,
        set: window._storageSet,
        onDidChange: (handler) => subscribe('storage.changed', handler)
      },
      document: {
        get: async () => ({ content: { kind: 'text', text: '' } }),
        getViewState: () => JSON.parse(sessionStorage.getItem('viewState') || 'null'),
        setViewState: (v) => sessionStorage.setItem('viewState', JSON.stringify(v))
      },
      on: subscribe,
      plugin: {
        request(name, data) {
          // Playwright can transfer undefined properties. Orca only accepts JSON inputs.
          if (data !== undefined)
            JSON.stringify(data, (key, value) => {
              if (value === undefined || (typeof value === 'number' && !Number.isFinite(value)))
                throw new TypeError('Non-JSON RPC field: ' + key)
              return value
            })
          return window._request(name, data)
        },
        on: subscribe
      }
    }
  })
  await p.goto(appUrl)
  const ready = async () => p.waitForFunction(() => typeof ready !== 'undefined' && ready && !busy)
  try {
    await ready()
  } catch (e) {
    const text = await p.locator('#loading').textContent()
    await context.close()
    throw Error('startup failed ' + text + ' ' + JSON.stringify(errors))
  }
  const read = (fn) => p.evaluate(fn)
  const click = async (s, options) => p.locator(s).first().click(options)
  const choose = async (text) => p.locator('#menu button').filter({ hasText: text }).first().click()
  const idle = async () => {
    await p.waitForFunction(
      () => !busy && !writing && !viewing && !activeSide?.writing && !activeSide?.loading
    )
  }
  const done = async () => {
    await idle()
    await context.close()
    assert.deepEqual(errors, [])
  }
  const bounds = async (s) => {
    let b = await p.locator(s).first().boundingBox()
    assert.ok(b, s + ' not visible')
    return b
  }
  const point = async (s) => {
    let { x, y, width, height } = await bounds(s)
    return [x + width / 2, y + height / 2]
  }
  const move = async (start, end, steps = 12) => {
    await p.mouse.move(...start)
    await p.mouse.down()
    await p.mouse.move(...end, { steps })
    await p.mouse.up()
  }
  const drag = async (s, dx, dy) => {
    let xy = await point(s)
    await move(xy, [xy[0] + dx, xy[1] + dy])
  }
  const zoomFit = async () => {
    await click('[data-act=fit]')
    await idle()
  }
  const workspace = async (i) => {
    await click('#space')
    await click('[data-space="' + boards[i] + '"]')
    await p.waitForFunction((id) => !busy && w.id === id, boards[i])
    await idle()
  }
  const note = async (turn, text, viaPrompt = false) => {
    if ((await p.locator('[data-note="' + turn + '"]').count()) === 0) {
      if (viaPrompt) await click('.prompt[data-open="' + turn + '"]')
      else await click('[data-read="' + turn + '"]', { modifiers: ['Alt'] })
      await p.waitForFunction(() => !navigating)
    }
    await click('[data-note="' + turn + '"]')
    await p.fill('#fnote', text)
    await click('#modal form .primary')
    await idle()
    return p.evaluate((id) => locate(id).t.notes.at(-1).id, turn)
  }
  const approvedNote = async (turn, text) => {
    const id = await note(turn, text)
    assert.equal(await p.locator('[data-out="' + id + '"]').count(), 0)
    await click('[data-approve="' + id + '"]')
    await idle()
    return id
  }
  const wire = async (a, b, method = 'click') => {
    const endpoint = '[data-out="' + a + '"]',
      dest = '[data-in="' + b + '"]'
    if (method === 'drag') await move(await point(endpoint), await point(dest))
    else {
      await click(endpoint)
      await click(dest)
    }
    await idle()
  }
  const group = async (a, b, name = '方案组', emoji = '') => {
    await p.keyboard.down('Control')
    for (const id of [a, b]) await click('[data-card="' + id + '"] > .head .name')
    await p.keyboard.up('Control')
    await click('[data-act=group]')
    await p.fill('#ftitle', name)
    await p.fill('#fmemo', '工作单元备注')
    if (emoji) await p.fill('#femoji', emoji)
    await click('#modal form .primary')
    await idle()
    return read(() => w.units.at(-1).id)
  }
  return {
    p,
    context,
    bridge,
    errors,
    ready,
    read,
    click,
    choose,
    idle,
    done,
    bounds,
    point,
    move,
    drag,
    zoomFit,
    workspace,
    note,
    approvedNote,
    wire,
    group
  }
}
