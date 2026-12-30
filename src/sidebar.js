'use strict'
const assist = $('#assist'),
  taskList = $('#taskList'),
  taskInput = $('#taskInput'),
  quickSearch = $('#quickSearch')
const sideStates = new Map()
let taskDrag, activeSide

function setupPanel() {
  document.body.classList.add('panel')
  view.hidden = true
  assist.hidden = false
  assist.prepend($('#status'))
  document.body.append($('#msg'), $('#loading'))
  api.plugin.on('tasks.changed', ({ id, rev, writer: origin }) => {
    const state = sideStates.get(id)
    if (!state || origin === writer || rev <= state.rev) return
    state.remote = Math.max(state.remote, rev)
    syncTasks(state)
  })
  modal.addEventListener('close', () => syncTasks(activeSide))
  window.addEventListener('blur', () => stopTaskDrag())
  window.addEventListener('resize', () => stopTaskDrag())
}
function activateSidebar(id) {
  if (activeSide?.id === id) return
  stopTaskDrag()
  if (!sideStates.has(id)) {
    sideStates.set(id, {
      id,
      rows: [],
      past: [],
      future: [],
      draft: '',
      query: '',
      mode: 0,
      limit: 100,
      rev: -1,
      remote: 0,
      dirty: false,
      problem: '',
      writing: null,
      loading: false
    })
  }
  activeSide = sideStates.get(id)
  taskInput.value = activeSide.draft
  $('#addTask').disabled = !activeSide.draft.trim()
  quickSearch.value = activeSide.query
  taskList.scrollTop = $('#quickList').scrollTop = 0
  renderTasks()
  taskStatus()
  syncTasks(activeSide)
}
function taskStatus() {
  const state = activeSide
  if (!state) return
  const missing = state.rev < 0
  for (const el of [taskList, $('#taskForm')]) el.inert = missing
  const problem = $('#taskProblem')
  problem.hidden = !state.problem
  problem.textContent =
    state.problem === 'conflict'
      ? '另一页也修改了任务，点击选择版本'
      : missing
        ? '未能读取任务，点击重试'
        : '任务尚未保存，点击重试'
}
async function syncTasks(state) {
  if (!state || state.remote <= state.rev || state.loading || state.writing || state.problem) return
  if (state === activeSide && state.rev >= 0 && (modal.open || taskDrag || !menu.hidden)) return
  state.loading = true
  try {
    const data = await rpc('tasks.load', { id: state.id })
    if (data.rev > state.rev && !state.dirty && !state.writing) {
      if (state === activeSide && state.rev >= 0 && (modal.open || taskDrag || !menu.hidden)) return
      Object.assign(state, { rows: data.rows, rev: data.rev, past: [], future: [] })
      if (state === activeSide) renderTasks()
    }
  } catch {
    state.problem = 'error'
  } finally {
    state.loading = false
    if (state === activeSide) taskStatus()
    if (state.remote > state.rev && !state.dirty && !state.problem) queueMicrotask(() => syncTasks(state))
  }
}
function saveTasks(state) {
  if (state.writing || state.problem || !state.dirty) return
  state.writing = (async () => {
    while (state.dirty) {
      const rows = state.rows
      const result = await rpc('tasks.save', { id: state.id, rev: state.rev, rows, writer })
      if (result.conflict) {
        state.remote = Math.max(state.remote, result.rev)
        state.problem = 'conflict'
        return
      }
      state.rev = result.rev
      state.dirty = rows !== state.rows
    }
  })()
    .catch(() => {
      state.problem = 'error'
    })
    .finally(() => {
      state.writing = null
      if (state === activeSide) taskStatus()
      syncTasks(state)
    })
}
$('#taskProblem').onclick = () => {
  const state = activeSide
  if (state.problem === 'conflict') {
    const rev = state.remote
    dialogBox(
      '任务清单有新版本',
      '<p>选择另一页会放弃这里尚未保存的任务修改。画布、批注和连线不受影响。</p>',
      '使用另一页',
      () => {
        state.problem = ''
        state.dirty = false
        syncTasks(state)
      },
      '<button id="keepTasks" type="button" class="plain">保留本页</button>'
    )
    $('#keepTasks').onclick = () => {
      modal.close()
      state.rev = rev
      state.problem = ''
      saveTasks(state)
      taskStatus()
    }
  } else {
    state.problem = ''
    taskStatus()
    if (state.dirty) saveTasks(state)
    else syncTasks(state)
  }
}

function sidebarKey(e) {
  if (e.isComposing || e.keyCode === 229) return
  const k = e.key.toLowerCase()
  if (taskDrag) {
    if (k === 'escape') stopTaskDrag()
    return
  }
  if (k === 'escape' && !menu.hidden) {
    menu.hidden = true
    syncTasks(activeSide)
    return
  }
  if (e.target === taskInput || e.target === quickSearch) {
    if (k === 'escape') {
      e.preventDefault()
      if (e.target.value) {
        e.target.value = ''
        e.target.oninput()
      } else e.target.blur()
    } else if (k === 'enter') {
      if (e.repeat || e.target === quickSearch) e.preventDefault()
      if (!e.repeat && e.target === quickSearch) $('#quickList [data-jump]')?.click()
    }
    return
  }
  if ((e.ctrlKey || e.metaKey) && k === 'z' && $('#tasks').contains(e.target)) {
    e.preventDefault()
    replayTasks(e.shiftKey)
  } else if (k === '/') {
    e.preventDefault()
    quickSearch.focus()
  } else if (e.altKey && k === '1') {
    e.preventDefault()
    fullScreen()
  }
}

$('#taskTitle').insertAdjacentHTML('afterbegin', ic('tasks', 18))
$('#reviewTitle').insertAdjacentHTML('afterbegin', ic('note', 17))
$('#quickField').insertAdjacentHTML('afterbegin', ic('search', 16))
$('#taskUndo').innerHTML = ic('undo', 16)
$('#taskRedo').innerHTML = ic('redo', 16)
$('#addTask').innerHTML = ic('plus', 18)

// 任务历史使用不可变清单，勾选、编辑和拖动都只产生一步记录。
function renderTasks() {
  const { rows, past, future } = activeSide,
    done = rows.filter((item) => item.done).length
  $('#taskCount').textContent = done + ' / ' + rows.length
  $('#taskCount').title = '已完成 ' + done + ' 项，共 ' + rows.length + ' 项'
  $('#taskProgress').style.width = (rows.length ? (100 * done) / rows.length : 0) + '%'
  $('#taskUndo').disabled = !past.length
  $('#taskRedo').disabled = !future.length
  taskList.innerHTML =
    rows
      .map(
        ({ text, done }, i) => `<li class="taskRow" data-index="${i}">
   <button class="taskHandle" title="拖动排序，或按 ↑ ↓ 移动" aria-label="移动第 ${i + 1} 项" aria-keyshortcuts="ArrowUp ArrowDown">${grip.replace('class="grip"', '')}</button>
   <label><input type="checkbox" ${done ? 'checked' : ''}><span>${esc(text)}</span></label>
   <button class="ico" data-task-menu aria-label="第 ${i + 1} 项操作" title="编辑、移动或删除">${ic('more', 16)}</button>
 </li>`
      )
      .join('') || '<li class="sideEmpty">' + (activeSide.rev < 0 ? '正在读取任务…' : '还没有任务') + '</li>'
}
function finishTaskChange(index, selector = '.taskHandle') {
  renderTasks()
  const state = activeSide
  state.dirty = true
  saveTasks(state)
  const row = taskList.children[index]
  if (!row) return
  const control = selector && row.querySelector(selector)
  control?.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  $('#taskStatus').textContent = '第 ' + (index + 1) + ' 项，' + activeSide.rows[index].text
}
function changeTasks(rows, index, selector) {
  const state = activeSide
  state.past.push(state.rows)
  if (state.past.length > 50) state.past.shift()
  state.rows = rows
  state.future = []
  finishTaskChange(index, selector)
}
function replayTasks(forward) {
  stopTaskDrag()
  const state = activeSide,
    from = forward ? state.future : state.past
  if (!from.length) return
  ;(forward ? state.past : state.future).push(state.rows)
  state.rows = from.pop()
  const current = document.activeElement.closest('.taskRow')
  finishTaskChange(current ? Math.min(+current.dataset.index, state.rows.length - 1) : -1)
  if (!$('#tasks').contains(document.activeElement)) taskInput.focus()
}
$('#taskUndo').onclick = () => replayTasks(false)
$('#taskRedo').onclick = () => replayTasks(true)
taskInput.oninput = () => {
  activeSide.draft = taskInput.value
  $('#addTask').disabled = !taskInput.value.trim()
}
$('#taskForm').onsubmit = (e) => {
  e.preventDefault()
  const text = taskInput.value.trim(),
    { rows } = activeSide
  if (!text) return
  changeTasks([...rows, { text, done: false }], rows.length, null)
  taskInput.value = ''
  taskInput.oninput()
  taskInput.focus({ preventScroll: true })
}
taskList.onchange = (e) => {
  const input = e.target
  if (input.type !== 'checkbox') return
  const i = +input.closest('li').dataset.index
  changeTasks(
    activeSide.rows.map((item, k) => (i === k ? { ...item, done: input.checked } : item)),
    i,
    'input'
  )
}
function moveTask(from, to) {
  const rows = activeSide.rows.slice()
  if (from === to || to < 0 || to >= rows.length) return
  rows.splice(to, 0, rows.splice(from, 1)[0])
  changeTasks(rows, to)
}
taskList.onkeydown = (e) => {
  if (taskDrag) return
  const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
  if (!dy || !(e.target.matches('.taskHandle') || e.altKey)) return
  e.preventDefault()
  const i = +e.target.closest('li').dataset.index
  moveTask(i, i + dy)
}
taskList.onclick = (e) => {
  const button = e.target.closest('[data-task-menu]')
  if (!button) return
  const i = +button.closest('li').dataset.index,
    { rows } = activeSide,
    item = rows[i],
    rect = button.getBoundingClientRect()
  const options = [
    [
      '编辑任务',
      'pen',
      () =>
        dialogBox(
          '编辑任务',
          `<label for="taskName">任务名称</label><input class="field" id="taskName" name="task" required maxlength="120" value="${esc(item.text)}">`,
          '保存',
          ({ task }) => {
            if (task !== item.text)
              changeTasks(
                rows.map((r, k) => (k === i ? { ...r, text: task } : r)),
                i,
                '[data-task-menu]'
              )
          }
        )
    ]
  ]
  if (i > 0) options.push(['上移', 'up', () => moveTask(i, i - 1)])
  if (i < rows.length - 1) options.push(['下移', 'down', () => moveTask(i, i + 1)])
  options.push([
    '删除任务',
    'trash',
    () =>
      ask('删除任务', item.text, '删除', () => {
        changeTasks(
          rows.filter((_, k) => i !== k),
          Math.min(i, rows.length - 2),
          '[data-task-menu]'
        )
        if (rows.length === 1) taskInput.focus()
      }),
    'danger'
  ])
  menuAt(rect.right - 188, rect.bottom + 3, options)
  menu.querySelector('button').focus({ preventScroll: true })
}

// 手柄捕获指针。拖动期间只显示插入线，放开时一次性提交顺序。
// 避免触摸拖动生成兼容鼠标事件，吞掉放开后的第一次点击。其他区域仍可滚动。
taskList.addEventListener(
  'touchstart',
  (e) => {
    if (e.target.closest('.taskHandle')) e.preventDefault()
  },
  { passive: false }
)
taskList.onpointerdown = (e) => {
  const handle = e.target.closest('.taskHandle')
  if (!handle || !e.isPrimary || e.button !== 0 || taskDrag) return
  const row = handle.closest('li'),
    rect = row.getBoundingClientRect()
  taskDrag = {
    row,
    pointer: e.pointerId,
    from: +row.dataset.index,
    x: e.clientX,
    y: e.clientY,
    start: e.clientY,
    rect
  }
  handle.setPointerCapture(e.pointerId)
}
function positionTask() {
  const d = taskDrag,
    area = taskList.getBoundingClientRect()
  d.ghost.style.top = d.rect.top + d.y - d.start + 'px'
  d.target?.classList.remove('before', 'after')
  d.target = null
  d.to = d.from
  if (d.x < area.left - 12 || d.x > area.right + 12 || d.y < area.top - 26 || d.y > area.bottom + 26) return
  const scroll = Math.max(0, 20 - (area.bottom - d.y)) - Math.max(0, 20 - (d.y - area.top))
  if (scroll) {
    const before = taskList.scrollTop
    taskList.scrollTop += Math.sign(scroll) * Math.min(10, Math.ceil(Math.abs(scroll) / 2))
    if (before !== taskList.scrollTop) d.frame = requestAnimationFrame(positionTask)
  }
  const y = Math.max(area.top, Math.min(area.bottom, d.y))
  for (const row of taskList.children) {
    const r = row.getBoundingClientRect(),
      i = +row.dataset.index
    if ((i < d.from && y < r.top + 0.65 * r.height) || (i > d.from && y > r.top + 0.35 * r.height)) {
      d.target = row
      d.to = i
      if (i < d.from) break
    }
  }
  d.target?.classList.add(d.to < d.from ? 'before' : 'after')
}
taskList.onpointermove = (e) => {
  const d = taskDrag
  if (!d || e.pointerId !== d.pointer) return
  d.x = e.clientX
  d.y = e.clientY
  if (!d.ghost) {
    if (Math.abs(d.y - d.start) < 4) return
    d.row.classList.add('moving')
    document.body.classList.add('sorting')
    d.ghost = document.createElement('div')
    d.ghost.className = 'taskGhost'
    d.ghost.setAttribute('aria-hidden', 'true')
    d.ghost.textContent = activeSide.rows[d.from].text
    d.ghost.style.left = d.rect.left + 'px'
    d.ghost.style.width = d.rect.width + 'px'
    document.body.append(d.ghost)
  }
  cancelAnimationFrame(d.frame)
  positionTask()
}
function stopTaskDrag(commit = false) {
  const d = taskDrag
  if (!d) return
  taskDrag = null
  cancelAnimationFrame(d.frame)
  const handle = d.row.querySelector('.taskHandle')
  if (handle.hasPointerCapture(d.pointer)) handle.releasePointerCapture(d.pointer)
  d.ghost?.remove()
  document.body.classList.remove('sorting')
  d.row.classList.remove('moving')
  d.target?.classList.remove('before', 'after')
  if (commit && d.target) moveTask(d.from, d.to)
  syncTasks(activeSide)
}
taskList.onpointerup = (e) => {
  if (e.pointerId === taskDrag?.pointer) stopTaskDrag(true)
}
taskList.onpointercancel = taskList.onlostpointercapture = (e) => {
  if (e.pointerId === taskDrag?.pointer) stopTaskDrag()
}

// 辅助栏只管理索引。定位不改变阅读状态，阅读沿用原来的成功确认流程。
const modes = ['未读', '未批注', '最近批注']
$('#reviewModes').innerHTML = modes
  .map((label, i) => `<button class="s${i}" data-mode="${i}">${label}<b></b></button>`)
  .join('')
function renderReview() {
  const state = activeSide,
    q = state.query.trim().toLowerCase(),
    items = [[], [], []]
  for (const c of w.cs)
    c.turns.forEach((t, i) => {
      if (t.ignored) return
      const hit = !q || c.name.toLowerCase().includes(q) || t.prompt.toLowerCase().includes(q)
      if (t.notes.length) {
        for (const n of t.notes) if (hit || n.text.toLowerCase().includes(q)) items[2].push({ c, t, i, n })
      } else if (hit) items[group(t)].push({ c, t, i })
    })
  items[2].reverse().sort((a, b) => (b.n.editedAt || 0) - (a.n.editedAt || 0))
  const mode = state.mode
  $$('#reviewModes button').forEach((b, i) => {
    b.querySelector('b').textContent = items[i].length
    b.setAttribute('aria-pressed', mode === i)
  })
  $('#quickList').innerHTML =
    items[mode]
      .slice(0, state.limit)
      .map(
        ({ c, t, n, i }) => `<div class="quickRow s${mode}">
   <button data-jump="${n?.id || t.id}" title="在画布定位 · ${esc(n?.text || t.prompt)}">
     <span class="ell">${esc(n?.text || t.prompt)}</span>
     <small class="ell"><i class="dot"></i>${esc(c.name)} · 第 ${i + 1} 轮</small>
   </button>
   ${
     n
       ? `<button class="ico" data-quick-edit="${n.id}" title="编辑批注" aria-label="编辑批注">${ic('pen', 15)}</button>`
       : `<button class="ico" data-read-turn="${t.id}" title="打开并阅读此轮 · Alt 点击切换已读状态" aria-label="打开并阅读此轮">${ic('open', 17)}</button>`
   }
 </div>`
      )
      .join('') ||
    '<div class="sideEmpty">' +
      (q ? '此分类下没有匹配项' : ['没有未读轮次', '没有待批注的轮次', '还没有批注'][mode]) +
      '</div>'
  if (items[mode].length > state.limit)
    $('#quickList').insertAdjacentHTML('beforeend', '<button data-more-results>显示更多</button>')
  if (navigating) showNavigation()
}
$('#reviewModes').onclick = (e) => {
  const b = e.target.closest('[data-mode]')
  if (!b) return
  activeSide.mode = +b.dataset.mode
  activeSide.limit = 100
  renderReview()
  $('#quickList').scrollTop = 0
}
$('#quickList').onclick = (e) => {
  const button = e.target.closest('button')
  if (!button || busy || !ready) return
  const { jump, quickEdit, readTurn, moreResults } = button.dataset
  if (moreResults !== undefined) {
    activeSide.limit += 100
    renderReview()
  } else if (jump) fullScreen(jump)
  else if (quickEdit) noteEditor(quickEdit)
  else if (readTurn) {
    if (e.altKey) toggleRead(readTurn)
    else conversation(readTurn)
  }
}
quickSearch.oninput = () => {
  activeSide.query = quickSearch.value
  activeSide.limit = 100
  renderReview()
  $('#quickList').scrollTop = 0
}
