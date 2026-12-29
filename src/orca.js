'use strict'
const model = ZhiwangModel
const api = window.orca
let editor = false
const writer = uid()
const rpc = (name, input) => api.plugin.request(name, input, { timeoutMs: input?.turnId ? 45000 : 30000 })
let busy = false,
  ready = false,
  catalog = { spaces: [] },
  revision = 0
let saved = null,
  savedView = '',
  failure = '',
  writing = null,
  viewing = null
let lastSize = null,
  layoutStored = false,
  remoteChange = 0,
  waitingSpace = '',
  refreshPending = false
const histories = new Map()
const currentSpace = () => catalog.spaces.find((x) => x.id === w.id)

function showStatus() {
  const problem = failure
    ? failure === 'conflict'
      ? '另一页也有修改 · 选择要保留的版本'
      : '未保存 · 点击重试'
    : remoteChange > revision
      ? '另一页已更新 · 同步'
      : w.issues?.length
        ? w.issues.join('。')
        : ''
  const button = $('#status')
  button.hidden = !problem
  button.textContent = problem
  button.title = problem
}
function busyUI(value, label) {
  busy = value
  $('#loading').hidden = !value
  if (value) $('#loading').textContent = label || '正在读取 Orca 会话…'
  $('header').inert = value || !ready
  $('#view').setAttribute('aria-busy', String(value))
}
function emptyState() {
  const node = $('#empty')
  node.hidden = !!w.cs.length
  if (!node.hidden)
    node.innerHTML = w.hidden.length
      ? '当前画布的卡片已隐藏<small>批注和连线仍保存在织网中</small><button class="primary" data-act="hidden">恢复卡片</button>'
      : '这个工作区还没有对话<small>在 Orca 聊天后可刷新，也可以先写一张本地草稿</small><button class="plain" data-act="sync">刷新会话</button> <button class="primary" data-act="new">添加卡片</button>'
}
async function loadBoard(id) {
  let page = await rpc('board.load', { id }),
    text = page.chunk
  while (page.more) {
    page = await rpc('board.next', { token: page.more })
    text += page.chunk
  }
  return JSON.parse(text)
}
function serialized() {
  try {
    return model.serialize(w)
  } catch {
    failure = 'invalid'
    showStatus()
    return null
  }
}
async function writeEdits() {
  for (;;) {
    const content = serialized()
    if (!content || content === saved) return
    const result = await rpc('board.save', { id: w.id, rev: revision, content, writer })
    if (result.conflict) {
      failure = 'conflict'
      remoteChange = result.rev
      return
    }
    revision = result.rev
    saved = content
    layoutStored = true
    if (drag?.type === 'move') return
  }
}
async function writeView() {
  while (model.cameraOK(cam) && JSON.stringify(cam) !== savedView) {
    const point = { ...cam }
    await rpc('camera.save', { id: w.id, cam: { ...point, viewport: [view.clientWidth, view.clientHeight] } })
    savedView = JSON.stringify(point)
    if (drag) return
  }
}
function save() {
  clearTimeout(saveTimer)
  if (!ready || busy) return
  w.cam = cam
  // A new canvas also needs its initial node positions for a camera-only edit to survive.
  if (!layoutStored && w.cs.length && model.cameraOK(cam) && JSON.stringify(cam) !== savedView) saved = null
  if (!writing && !failure && !drag && saved !== serialized()) {
    writing = writeEdits()
      .catch(() => {
        failure = 'error'
      })
      .finally(() => {
        writing = null
        showStatus()
      })
  }
  if (!viewing && model.cameraOK(cam) && savedView !== JSON.stringify(cam)) {
    viewing = writeView()
      .catch(() => {
        if (!failure) failure = 'camera'
      })
      .finally(() => {
        viewing = null
        showStatus()
      })
  }
}
async function flush() {
  save()
  await Promise.all([writing, viewing])
  if (failure) {
    showStatus()
    return false
  }
  return true
}
function sourceStamp(source) {
  return JSON.stringify(source.cards.map((c) => [c.id, c.name, c.turns.map((t) => t.id)]))
}
function placeNewCards() {
  const added = nodes().filter((c) => c.fresh)
  if (!added.length) return
  const old = nodes().filter((c) => !c.fresh)
  const x = old.length ? Math.max(...old.map((c) => c.x)) + 520 : 0
  const y = old.length ? Math.min(...old.map((c) => c.y)) : 0
  added.forEach((c, i) => {
    c.x = x + 470 * Math.floor(i / 3)
    c.y = y + 300 * (i % 3)
    delete c.fresh
  })
}
async function switchSpace(id, opts = {}) {
  if (busy) {
    if (id) waitingSpace = id
    return
  }
  if (ready) {
    if (drag || modal.open) {
      waitingSpace = id || w.id
      return
    }
    if (!opts.discard && !(await flush())) return
    if (busy) return
    histories.set(w.id, { undo, redo, stamp: w.stamp, saved })
    cancel()
    stopSelection()
  }
  busyUI(true, opts.label)
  try {
    const projects = opts.catalog || (await rpc('projects.list'))
    if (!ready) {
      editor = projects.surface === 'editor'
      $('#full').hidden = editor
      if (editor) {
        await api.document.get()
        if (!id && !projects.requested) id = api.document.getViewState?.()?.space
      }
    }
    const list = projects.spaces
    const space =
      list.find((s) => s.id === (id || projects.requested)) || list.find((s) => s.active) || list[0]
    if (!space) throw new Error('empty')
    const { source, state, camera } = await loadBoard(space.id)
    let viewPoint = null
    if (model.cameraOK(camera)) {
      const [cw, ch] = camera.viewport || []
      viewPoint = { x: camera.x, y: camera.y, z: camera.z }
      if (Number.isFinite(cw) && Number.isFinite(ch)) {
        viewPoint.x += (view.clientWidth - cw) / 2
        viewPoint.y += (view.clientHeight - ch) / 2
      }
    }
    const next = model.restore(space, source, state.content, viewPoint)
    next.stamp = sourceStamp(source)
    next.hasLayout = !!state.content && !!JSON.parse(state.content).cards.length
    layoutStored = next.hasLayout
    const hist = histories.get(space.id)
    const reuse = hist?.stamp === next.stamp && hist.saved === model.serialize(next)
    if (opts.preserve && w.id === space.id && cam) next.cam = { ...cam }
    w = next
    if (editor) api.document.setViewState?.({ space: w.id })
    catalog = projects
    undo = reuse ? hist.undo : []
    redo = reuse ? hist.redo : []
    revision = state.rev
    failure = ''
    remoteChange = 0
    chosen = ''
    pending = ''
    hand = false
    placeNewCards()
    cam = w.cam
    render()
    w.cam = cam
    lastSize = [view.clientWidth, view.clientHeight]
    saved = model.serialize(w)
    savedView = JSON.stringify(cam)
    ready = true
    busyUI(false)
    showStatus()
    if (opts.report) {
      const count = list.reduce((n, s) => n + (s.summary?.cards || 0), 0)
      tell(
        '已同步 ' +
          projects.projects +
          ' 个项目 · ' +
          list.length +
          ' 个工作区' +
          (count ? ' · ' + count + ' 个会话' : '') +
          '，点左上角切换画布'
      )
    }
  } catch (err) {
    busyUI(false)
    const message =
      err.message === 'empty'
        ? '没有可用的本机工作区'
        : err.message.includes('画布版本')
          ? err.message
          : '读取 Orca 会话失败，请重试'
    if (ready) tell(message, true)
    else {
      $('#loading').hidden = false
      $('#loading').innerHTML =
        '<div>' + esc(message) + '<br><button class="primary" id="retry">重新连接</button></div>'
      $('#retry').onclick = () => switchSpace()
    }
  }
}
function refresh() {
  if (busy) return
  menu.hidden = true
  switchSpace(w.id, { preserve: true, report: true, label: '正在同步 Orca 项目和会话…' })
}
function resizeBoard() {
  if (!ready || busy || !cam || !view.clientWidth || !view.clientHeight) return
  if (drag) cancel()
  const next = [view.clientWidth, view.clientHeight]
  const cleanView = JSON.stringify(cam) === savedView
  if (lastSize && lastSize[0] && lastSize[1]) {
    cam.x += (next[0] - lastSize[0]) / 2
    cam.y += (next[1] - lastSize[1]) / 2
  }
  lastSize = next
  if (cleanView) savedView = JSON.stringify(cam)
  render()
}
function warningAction() {
  if (failure === 'conflict') {
    dialogBox(
      '两个页面都修改了画布',
      '<p>选择要保留的版本。使用另一页的版本会放弃这里尚未保存的操作。</p>',
      '使用另一页',
      () => switchSpace(w.id, { discard: true, preserve: true }),
      '<button type="button" class="plain" id="keepLocal">保留本页</button>'
    )
    $('#keepLocal').onclick = () => {
      modal.close()
      revision = remoteChange
      failure = ''
      save()
    }
  } else if (failure) {
    failure = ''
    save()
    showStatus()
  } else refresh()
}
$('#status').onclick = warningAction

async function fullScreen() {
  if (!ready || !(await flush())) return
  try {
    const result = await rpc('canvas.open', { id: w.id })
    if (result.opened) return
  } catch {}
  tell('从 Orca 标签栏「＋」选择「织网」，即可整页打开', true)
}
function toggleRead(id) {
  const { c, t } = locate(id)
  if (t.notes.length) return
  checkpoint()
  t.read = !t.read
  reveal(c, t)
  render()
  tell(t.read ? '已读 · 点击 ＋ 添加批注' : '已标为未读')
}
let navigating = false
async function navigate(card, turn) {
  if (navigating || busy) return
  if (card?.local && turn) {
    if (!turn.read) toggleRead(turn.id)
    return
  }
  const started = performance.now()
  navigating = true
  const source = w
  const request = { id: source.id, card: card?.id || null }
  const native = turn && card.source === 'chat'
  if (native) request.turnId = turn.id
  const destination = native
    ? '「' + card.name.slice(0, 32) + '」第 ' + (card.turns.indexOf(turn) + 1) + ' 轮'
    : ''
  const controls = native
    ? $$('[data-open="' + turn.id + '"],[data-pin="' + turn.id + '"],[data-read="' + turn.id + '"]')
    : []
  for (const el of controls) el.setAttribute('aria-busy', 'true')
  if (native) tell('正在 Orca 主窗口打开并定位' + destination + '…', true)
  try {
    if (!(await flush())) return tell('有修改尚未保存，请先处理画布提示', true)
    if (w !== source) return
    const result = await rpc('workspace.open', request)
    if (w !== source || (turn && (locate(turn.id)?.t !== turn || locate(turn.id)?.c !== card))) return
    if (result?.opened !== true) return tell(result?.error || '未能打开对应工作区，请刷新项目后重试', true)
    if (
      native &&
      (result.active !== true ||
        result.key !== source.id ||
        result.chat !== true ||
        result.cardId !== card.id ||
        result.located !== true ||
        result.turnId !== turn.id)
    ) {
      return tell('未能确认原聊天和目标轮次，请刷新会话后重试', true)
    }
    if (turn && !turn.read && (native || result.terminal)) {
      checkpoint()
      turn.read = true
      reveal(card, turn)
      render()
    }
    const seconds = ((performance.now() - started) / 1000).toFixed(2)
    tell(native ? 'Orca 已定位到' + destination + ' · 用时 ' + seconds + ' 秒' : '已打开 ' + w.name)
  } catch {
    if (w === source)
      tell(
        native ? '未确认聊天轮次，请保持 Orca 主窗口在前台再试' : '未能打开对应工作区，请刷新项目后重试',
        true
      )
  } finally {
    for (const el of controls) el.removeAttribute('aria-busy')
    navigating = false
    scheduleSync()
  }
}
function conversation(id) {
  const item = locate(id)
  if (item) navigate(item.c, item.t)
}

function workspaces() {
  menu.hidden = true
  const total = catalog.spaces.reduce((n, s) => n + (s.summary?.cards || 0), 0)
  const summary =
    catalog.projects +
    ' 个项目 · ' +
    catalog.spaces.length +
    ' 个工作区' +
    (total ? ' · ' + total + ' 个会话' : '')
  dialogBox(
    'Orca 工作区',
    '<small>' +
      esc(summary) +
      '</small><input class="field" id="workQuery" autocomplete="off" placeholder="搜索项目、工作区或分支"><div id="spaceList"></div>' +
      '<div class="sheetActions"><button type="button" class="primary" id="refreshAll">' +
      ic('sync', 16) +
      '导入项目</button>' +
      '<button type="button" class="plain" id="here">当前工作区</button><div class="spacer"></div>' +
      '<button type="button" class="plain" id="enter">进入 Orca ' +
      ic('open', 15) +
      '</button></div>' +
      (catalog.remote ? '<p>仅显示本机项目，已跳过 ' + catalog.remote + ' 个远程工作区。</p>' : '') +
      (catalog.truncated ? '<p>Orca 返回的项目列表已截断。</p>' : '')
  )
  const input = $('#workQuery'),
    list = $('#spaceList')
  input.oninput = () => {
    const query = input.value.trim().toLowerCase()
    list.innerHTML =
      catalog.spaces
        .filter((s) => [s.label, s.branch, s.name, s.project].join(' ').toLowerCase().includes(query))
        .map(
          (s) =>
            '<button type="button" class="spaceChoice" data-space="' +
            s.id +
            '" aria-current="' +
            (s.id === w.id) +
            '">' +
            ic(s.id === w.id ? 'check' : 'folder', 18) +
            '<span><b>' +
            esc(s.label) +
            '</b><small>' +
            esc(
              [
                s.branch,
                s.summary ? s.summary.cards + ' 个会话 · ' + s.summary.turns + ' 轮' : '按需载入',
                s.hidden ? 'Orca 中已隐藏' : ''
              ]
                .filter(Boolean)
                .join('　')
            ) +
            '</small></span>' +
            (s.active ? '<i>Orca 当前</i>' : '') +
            '</button>'
        )
        .join('') || '<p>未找到工作区</p>'
  }
  input.oninput()
  list.onclick = (e) => {
    const id = e.target.closest('[data-space]')?.dataset.space
    if (id) {
      modal.close()
      switchSpace(id, { catalog })
    }
  }
  $('#refreshAll').onclick = () => {
    modal.close()
    refresh()
  }
  $('#enter').onclick = () => {
    modal.close()
    navigate()
  }
  $('#here').onclick = () => {
    modal.close()
    switchSpace()
  }
}
function hiddenCards() {
  const cards = w.hidden
  if (!cards.length) return tell('没有隐藏的卡片')
  dialogBox(
    '恢复隐藏卡片',
    '<div class="results">' +
      cards
        .map(
          (c) =>
            '<button type="button" class="result" data-show="' +
            c.id +
            '">' +
            esc(c.name) +
            '<small>' +
            c.turns.length +
            ' 轮 · 恢复原有批注和连线</small></button>'
        )
        .join('') +
      '</div>'
  )
  $('.results').onclick = (e) => {
    const id = e.target.closest('[data-show]')?.dataset.show
    if (!id) return
    modal.close()
    checkpoint()
    const c = model.unhide(w, id)
    render()
    if (c?.turns.length) focusTurn(c.turns[0])
  }
}
function createCard(c, g) {
  if (c && !c.local) return
  dialogBox(
    c ? '新增草稿轮次' : '新建本地草稿',
    '<small>仅保存在此画布中，不会发送给 AI。轮次标题可打开所属工作区。</small>' +
      (c ? '' : field('卡片名称', 'title')) +
      field('提示词', 'prompt', '', true),
    c ? '添加轮次' : '创建卡片',
    (data) => {
      checkpoint()
      const t = { id: uid(), prompt: data.prompt, read: true, notes: [] }
      if (!c) {
        c = {
          id: uid(),
          name: data.title,
          color: w.cs.length % 4,
          x: 0,
          y: 0,
          local: true,
          source: 'draft',
          model: '本地草稿',
          turns: [],
          show: [0, 1, 2]
        }
        const b = box()
        if (nodes().length) {
          c.x = b.r + 132
          c.y = b.t
        }
        w.cs.push(c)
      }
      c.turns.push(t)
      reveal(c, t)
      if (g) {
        applyView(c, g.controls)
        g.members.push(c.id)
        chosen = g.id
        w.anchor = rootOf(g).id
        render()
        ensureInView(g.expanded ? c : g)
        tell('已在「' + g.name + '」中创建本地草稿')
        return
      }
      chosen = c.id
      focusTurn(t)
    }
  )
}
function addMenu() {
  const b = $('#new').getBoundingClientRect()
  menuAt(
    b.right - 228,
    b.bottom + 6,
    [
      ['从 Orca 导入会话', 'sync', refresh],
      ['新建本地草稿', 'pen', () => createCard()],
      ['进入此工作区', 'open', () => navigate()],
      ...(w.hidden.length ? [['恢复隐藏卡片 · ' + w.hidden.length, 'eye', hiddenCards]] : [])
    ],
    w.name
  )
}
function toggleIgnored(c) {
  changeView(c, { hideIgnored: !c.hideIgnored })
  tell((c.hideIgnored ? '已隐藏忽略轮次' : '已显示忽略轮次') + (c.members ? ' · 已同步全部下级' : ''))
}
function visibilityActions(c) {
  return [
    [
      c.hideIgnored ? '显示忽略轮次' : '隐藏忽略轮次',
      c.hideIgnored ? 'eye' : 'eyeOff',
      () => toggleIgnored(c)
    ],
    ['展开全部轮次', 'list', () => changeView(c, { 0: true, 1: true, 2: true })]
  ]
}
function unitMenu(g, rect) {
  cancel()
  menuAt(rect.left - 135, rect.bottom, [
    ['新建会话', 'plus', () => createCard(null, g)],
    ...(!g.expanded ? [['展开单元', 'open', () => toggleGroup(g)], ...visibilityActions(g)] : []),
    ['名称与备注', 'pen', () => editGroup(g)],
    ['解除组合', 'layers', () => separate(g)]
  ])
}
function cardMenu(c, x, y) {
  menuAt(x, y, [
    ['在 Orca 打开工作区', 'open', () => navigate(c)],
    ...(c.local ? [['新增草稿轮次', 'plus', () => createCard(c)]] : []),
    ...visibilityActions(c),
    [
      '只看已批注',
      'check',
      () => {
        checkpoint()
        c.show = [2]
        render()
      }
    ],
    [
      '重命名卡片',
      'pen',
      () =>
        dialogBox(
          '重命名卡片',
          '<small>名称只在这张画布上生效。</small>' + field('卡片名称', 'title', c.name),
          '保存',
          (d) => {
            checkpoint()
            c.name = d.title
            c.alias = c.local ? undefined : d.title
            render()
          }
        )
    ],
    ...(c.alias
      ? [
          [
            '恢复原会话名',
            'reset',
            () => {
              checkpoint()
              c.name = c.title
              delete c.alias
              render()
            }
          ]
        ]
      : []),
    ...(owner(c)
      ? []
      : [
          [
            '隐藏卡片',
            'eye',
            () => {
              checkpoint()
              model.hideCard(w, c)
              chosen = ''
              render()
              tell('已隐藏，可在「添加卡片」中恢复')
            }
          ],
          ...(c.local
            ? [
                [
                  '删除本地草稿',
                  'trash',
                  () =>
                    ask('删除草稿', '同时移除草稿关联的批注和连线，可以撤销。', '删除', () => {
                      checkpoint()
                      const ids = new Set(c.turns.flatMap((t) => [t.id, ...t.notes.map((n) => n.id)]))
                      for (const name of ['e', 'parked'])
                        w[name] = w[name].filter((e) => !ids.has(e.a) && !ids.has(e.b))
                      w.cs = w.cs.filter((item) => item !== c)
                      chosen = ''
                      render()
                    }),
                  'danger'
                ]
              ]
            : [])
        ])
  ])
}

// A worker notification only triggers a read. It never injects a new snapshot over a dialog or drag.
let timerSync
function scheduleSync() {
  clearTimeout(timerSync)
  timerSync = setTimeout(async () => {
    if (!ready || busy || drag || modal.open || writing || failure || pending || selecting || navigating)
      return
    if (waitingSpace) {
      const id = waitingSpace
      waitingSpace = ''
      await switchSpace(id, { preserve: id === w.id })
    } else if (remoteChange > revision) {
      await switchSpace(w.id, { preserve: true })
    } else if (refreshPending) {
      refreshPending = false
      try {
        const latest = await rpc('projects.list')
        const old = currentSpace(),
          fresh = latest.spaces.find((s) => s.id === w.id)
        if (!fresh) return
        if (old?.summary?.turns !== fresh.summary?.turns || old?.summary?.cards !== fresh.summary?.cards) {
          await switchSpace(w.id, { catalog: latest, preserve: true })
        } else catalog = latest
      } catch {
        /* Manual refresh remains available. */
      }
    }
  }, 350)
}
async function start() {
  if (!api?.plugin) {
    $('#loading').textContent = '请在 Orca 中打开「织网」插件'
    return
  }
  api.plugin.on('board.changed', (e) => {
    if (e.writer === writer || e.id !== w.id || e.rev <= revision) return
    remoteChange = Math.max(remoteChange, e.rev)
    showStatus()
    scheduleSync()
  })
  api.plugin.on('canvas.show', (e) => {
    if (editor && e.id !== w.id) {
      waitingSpace = e.id
      scheduleSync()
    }
  })
  let context
  api.on?.('workspace.changed', (e) => {
    const next = e.context?.workspaceId
    const moved = context && context !== next
    context = next
    if (moved && ready && !editor && !navigating && !busy && !modal.open && !drag) switchSpace()
  })
  for (const event of ['workspace.created', 'workspace.removed', 'agent.status.changed']) {
    api.on?.(event, () => {
      refreshPending = true
      scheduleSync()
    })
  }
  for (const event of ['focus', 'pointerup', 'keyup'])
    window.addEventListener(event, () => {
      if (remoteChange > revision || waitingSpace || refreshPending) scheduleSync()
    })
  modal.addEventListener('close', scheduleSync)
  await switchSpace()
}
start().catch(() => {
  $('#loading').hidden = false
  $('#loading').textContent = '连接失败，请在 Orca 中重新打开织网'
})
