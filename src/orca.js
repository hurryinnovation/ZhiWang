'use strict'
const model = ZhiwangModel
const api = window.orca
let editor = false
let openingCanvas = false,
  editorIntent = null,
  lastIntent = ''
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
const changes = new Map()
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
  assist.inert = value || !ready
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
    const nav = navigating?.id === w.id ? navigating : null
    const result = await rpc('board.save', {
      id: w.id,
      rev: revision,
      content,
      writer,
      cancelReview: nav?.cancelled === true
    })
    if (result.conflict) {
      // A concurrent save may race our own worker's read. Finish that read
      // first, then render/save the outstanding edit against its new revision.
      if (nav?.response) {
        const reply = await nav.response.catch(() => null)
        if (model.located(nav, reply) && !reply.review?.conflict && reply.review?.rev === result.rev) return
      }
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
  if (editor && !layoutStored && w.cs.length && model.cameraOK(cam) && JSON.stringify(cam) !== savedView)
    saved = null
  if (!writing && !failure && !drag && saved !== serialized()) {
    writing = writeEdits()
      .catch(() => {
        failure = 'error'
      })
      .finally(() => {
        writing = null
        finishNavigation()
        if (checkRequested) requestBoardCheck()
        showStatus()
      })
  }
  if (editor && !viewing && model.cameraOK(cam) && savedView !== JSON.stringify(cam)) {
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
  while (writing || viewing) await Promise.all([writing, viewing])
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
    if (navigating?.id === w.id) navigating.origin = w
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
        editorIntent ??= projects.intent
        if (!id) id = editorIntent?.id || api.document.getViewState?.()?.space
      } else {
        if (assist.hidden) setupPanel()
        if (!id) id = projects.selected
      }
    }
    const list = projects.spaces
    const space = list.find((s) => s.id === id) || list.find((s) => s.active) || list[0]
    if (!space) throw new Error('empty')
    const { source, state, camera } = await loadBoard(space.id)
    let viewPoint = null
    if (editor && model.cameraOK(camera)) {
      const [cw, ch] = camera.viewport || []
      viewPoint = { x: camera.x, y: camera.y, z: camera.z }
      if (Number.isFinite(cw) && Number.isFinite(ch)) {
        viewPoint.x += (view.clientWidth - cw) / 2
        viewPoint.y += (view.clientHeight - ch) / 2
      }
    }
    const next = model.restore(space, source, state.content, viewPoint)
    next.stamp = sourceStamp(source)
    const board = state.content && JSON.parse(state.content)
    next.hasLayout = !!board?.cards.length && !board.needsLayout
    next.needsLayout = !editor && !next.hasLayout
    layoutStored = next.hasLayout && !next.cs.some((c) => c.fresh)
    const hist = histories.get(space.id)
    const reuse = hist?.stamp === next.stamp && hist.saved === model.serialize(next)
    if (opts.preserve && w.id === space.id && cam) next.cam = { ...cam }
    const switched = w.id !== next.id
    w = next
    if (editor) api.document.setViewState?.({ space: w.id })
    else activateSidebar(w.id)
    catalog = projects
    undo = reuse ? hist.undo : []
    redo = reuse ? hist.redo : []
    revision = state.rev
    failure = ''
    // A detached editor may finish reading just as its replacement loads.
    remoteChange = changes.get(w.id) || 0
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
    if (editor && (switched || editorIntent)) applyCanvasIntent()
    requestBoardCheck()
    if (remoteChange > revision || waitingSpace) scheduleSync()
    if (hist?.notice) {
      tell(...hist.notice)
      delete hist.notice
    } else if (navigating?.id === w.id && navigating.destination) {
      tell('正在 Orca 主窗口打开并定位' + navigating.destination + '…', true)
    } else if (opts.report) {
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
  } finally {
    finishNavigation()
  }
}
function refresh() {
  if (busy) return
  menu.hidden = true
  switchSpace(w.id, { preserve: true, report: true, label: '正在同步 Orca 项目和会话…' })
}
function resizeBoard() {
  if (!editor || !ready || busy || !cam || !view.clientWidth || !view.clientHeight) return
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
  if (editorIntent) scheduleSync()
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

function applyCanvasIntent() {
  const intent = editorIntent
  if (intent && (intent.id !== w.id || busy || !view.clientWidth || !view.clientHeight)) return
  editorIntent = null
  lastIntent = intent?.token || lastIntent
  rpc('canvas.selected', { id: w.id, token: intent?.token || '' }).catch(() => tell('侧栏工作区同步失败'))
  if (!intent?.target) return
  const item = locate(intent.target)
  if (!item) return tell('未找到对应轮次，请刷新会话')
  cancel()
  stopSelection()
  focusTurn(item.t)
  const control = item.n
    ? cards.querySelector('[data-edit="' + item.n.id + '"]')
    : cards.querySelector('[data-turn="' + item.t.id + '"] .prompt')
  control?.focus({ preventScroll: true })
}

async function fullScreen(target = '') {
  if (openingCanvas || !ready || busy) return
  openingCanvas = true
  try {
    if (!(await flush())) return
    const result = await rpc('canvas.open', { id: w.id, target })
    if (result.opened) return
  } catch {
    return tell('打开失败，请从 Orca 标签栏「＋」选择「织网」', true)
  } finally {
    openingCanvas = false
  }
  tell('从标签栏「＋」选择「织网」，或在工作区根目录放置「织网.zhiwang」后重试', true)
}
function toggleRead(id) {
  const { c, t } = locate(id)
  if (t.notes.length) return tell('已有批注，删除最后一条批注后可切换阅读状态')
  if (navigating?.id === w.id && navigating.turnId === id) navigating.cancelled = true
  setRead(w, c, t, !t.read)
  tell(t.read ? '已读 · 未批注，点击 ＋ 添加批注' : '已标为未读')
}
let navigating = null
function showNavigation() {
  for (const link of $$('#cards [aria-busy=true],#quickList [aria-busy=true]'))
    link.removeAttribute('aria-busy')
  if (navigating?.id !== w.id || !navigating.native) return
  const id = navigating.turnId
  for (const link of $$(
    '#cards [data-open="' +
      id +
      '"],#cards [data-pin="' +
      id +
      '"],#cards [data-read="' +
      id +
      '"],[data-read-turn="' +
      id +
      '"]'
  ))
    link.setAttribute('aria-busy', 'true')
}

function finishNavigation() {
  const nav = navigating
  if (!nav?.done || busy) return
  const active = nav.id === w.id
  if (active && (drag || writing)) return
  navigating = null
  showNavigation()
  scheduleSync()
  const history = histories.get(nav.id)
  const notice = (message, stay = false) => {
    if (active) tell(message, stay)
    else if (history) history.notice = [message, stay]
  }
  // Undo, cancelled moves and importing can replace the whole object graph.
  // Resolve the original turn again in the workspace that initiated the click.
  const space = active ? w : nav.origin
  if (!space) return
  const card = space.cs.find((c) => c.id === nav.card)
  const turn = card?.turns.find((t) => t.id === nav.turnId)
  const review = nav.result?.review
  if (nav.error) {
    const hint =
      nav.native && turn && group(turn) === 0 ? ' · 仍为未读，可按住 Alt 点击卡片编号手动标为已读' : ''
    return notice(nav.error + hint, true)
  }
  if (review?.conflict) {
    if (active) {
      remoteChange = Math.max(remoteChange, review.rev)
      showStatus()
    }
    return notice('已定位，另一页已修改画布，请同步后核对阅读状态', true)
  }
  const committed = Number.isSafeInteger(review?.rev)
  if (active && committed && review.rev === revision + 1) {
    revision = review.rev
    saved = saved && model.markLocated(saved, nav.id, nav.card, nav.turnId)
  }
  if (nav.turnId && (!turn || turn.prompt !== nav.prompt || card.source !== nav.source)) {
    if (active && committed) save()
    return notice('原轮次已变化，未更新阅读状态', true)
  }
  if (!active && review?.failed) return notice('已定位，阅读状态保存失败，请重试', true)
  const changed =
    nav.mark &&
    !nav.cancelled &&
    !review?.cancelled &&
    (active || committed) &&
    (nav.native || nav.result.terminal) &&
    setRead(space, card, turn, true)
  if (!active && changed) history.saved = model.serialize(space)
  if (active && committed && !changed) save()
  notice(
    nav.native
      ? 'Orca 已定位到' + nav.destination + ' · 用时 ' + nav.seconds + ' 秒' + (changed ? ' · 未批注' : '')
      : '已打开 ' + space.name
  )
}

async function navigate(card, turn) {
  if (busy) return
  if (navigating) return tell('正在定位上一次点击的轮次，请稍候…')
  if (card?.local && turn) {
    if (!turn.read) toggleRead(turn.id)
    return
  }
  const started = performance.now()
  const native = !!turn && card.source === 'chat'
  const request = { id: w.id, card: card?.id || null }
  if (native) request.turnId = turn.id
  const nav = {
    ...request,
    started,
    native,
    turnId: turn?.id,
    source: card?.source,
    prompt: turn?.prompt,
    mark: !!turn && group(turn) === 0,
    destination: native
      ? '「' + card.name.slice(0, 32) + '」第 ' + (card.turns.indexOf(turn) + 1) + ' 轮'
      : ''
  }
  navigating = nav
  showNavigation()
  if (native) tell('正在 Orca 主窗口打开并定位' + nav.destination + '…', true)
  try {
    // The worker only needs the sparse overlay, including newly imported cards.
    if (native && nav.mark && !layoutStored) saved = null
    if (!(await flush())) {
      nav.error = '有修改尚未保存，请先处理画布提示'
      return
    }
    if (w.id !== nav.id || busy) {
      nav.error = '画布已切换，请重新打开轮次'
      return
    }
    if (native && nav.mark && !nav.cancelled) {
      nav.token = uid()
      request.review = { rev: revision, writer, token: nav.token }
    }
    nav.response = rpc('workspace.open', request)
    const result = await nav.response
    if (nav.done || navigating !== nav) return
    if (result?.opened !== true) nav.error = result?.error || '未能打开对应工作区，请刷新项目后重试'
    else if (native && !model.located(request, result))
      nav.error = '未能确认原聊天和目标轮次，请刷新会话后重试'
    else nav.result = result
    nav.seconds = ((performance.now() - started) / 1000).toFixed(2)
  } catch {
    if (nav.done || navigating !== nav) return
    nav.error = native
      ? '未确认聊天轮次，请保持 Orca 主窗口在前台再试'
      : '未能打开对应工作区，请刷新项目后重试'
  } finally {
    if (navigating === nav && !nav.done) {
      nav.done = true
      finishNavigation()
    }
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

// A tab may be recreated, or kept hidden without receiving the worker's post.
// Compare the open canvas revision, independent of the workspace hosting the file.
let checkRequested = false,
  checking = false,
  checkFrame = 0
function requestBoardCheck() {
  checkRequested = true
  if (!ready || busy || writing || checking || checkFrame || document.hidden) return
  checkFrame = requestAnimationFrame(checkBoard)
}
async function checkBoard() {
  checkFrame = 0
  if (!ready || busy || writing || checking || document.hidden) return
  checkRequested = false
  checking = true
  const id = w.id,
    nav = navigating?.id === id ? navigating : null
  try {
    const { rev, receipt } = await rpc('board.status', { id, token: nav?.token || '' })
    if (w.id !== id || !Number.isSafeInteger(rev) || rev <= revision) return
    if (busy || writing) {
      checkRequested = true
      return
    }
    if (
      nav?.token &&
      navigating === nav &&
      !nav.done &&
      !nav.cancelled &&
      receipt?.token === nav.token &&
      model.located(nav, receipt.result) &&
      receipt.result.review?.rev === rev &&
      rev === revision + 1
    ) {
      nav.result = receipt.result
      nav.seconds = ((performance.now() - nav.started) / 1000).toFixed(2)
      nav.done = true
      finishNavigation()
      return
    }
    observeRevision(id, rev)
  } catch {
    // A failed check is not evidence of a read. The next activation can retry.
  } finally {
    checking = false
    if (checkRequested) requestBoardCheck()
  }
}
function observeRevision(id, rev) {
  changes.set(id, Math.max(changes.get(id) || 0, rev))
  if (id !== w.id || rev <= revision) return
  remoteChange = Math.max(remoteChange, rev)
  showStatus()
  scheduleSync()
}
function watchBoard() {
  // Subscribe before the first load so a commit during board.load is noticed.
  api.storage?.onDidChange?.(({ key }) => {
    if (key === 'canvas.v1.' + w.id) requestBoardCheck()
  })
  window.addEventListener('pageshow', requestBoardCheck)
  window.addEventListener('focus', requestBoardCheck)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) requestBoardCheck()
  })
  // The parent window may stay visible while Orca hides just this frame.
  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) requestBoardCheck()
    }).observe(document.documentElement)
  }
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
    } else if (editorIntent) {
      applyCanvasIntent()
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
  watchBoard()
  await watchTheme()
  api.plugin.on('board.changed', (e) => {
    if (e.writer !== writer) observeRevision(e.id, e.rev)
    else if (navigating?.id === e.id && e.rev > revision) requestBoardCheck()
  })
  api.plugin.on('canvas.show', (e) => {
    if (!editor || e.token === lastIntent || e.until < Date.now()) return
    editorIntent = e
    waitingSpace = e.id === w.id ? '' : e.id
    scheduleSync()
  })
  api.plugin.on('canvas.selected', (e) => {
    if (editor || !ready || (e.id === w.id && !busy)) return
    waitingSpace = e.id
    scheduleSync()
  })
  let context
  api.on?.('workspace.changed', (e) => {
    const next = e.context?.workspaceId
    const moved = context && context !== next
    context = next
    if (editor) requestBoardCheck()
    if (moved && ready && !editor && !openingCanvas && !navigating && !busy && !modal.open && !drag)
      switchSpace()
  })
  for (const event of ['workspace.created', 'workspace.removed', 'agent.status.changed']) {
    api.on?.(event, () => {
      refreshPending = true
      scheduleSync()
    })
  }
  for (const event of ['focus', 'pointerup', 'keyup'])
    window.addEventListener(event, () => {
      if (remoteChange > revision || waitingSpace || refreshPending || editorIntent) scheduleSync()
      if (!editor && activeSide?.remote > activeSide?.rev) syncTasks(activeSide)
    })
  modal.addEventListener('close', scheduleSync)
  await switchSpace()
}
start().catch(() => {
  $('#loading').hidden = false
  $('#loading').textContent = '连接失败，请在 Orca 中重新打开织网'
})
