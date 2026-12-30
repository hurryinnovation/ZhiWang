'use strict'
const assist = $('#assist'),
  taskList = $('#taskList'),
  taskInput = $('#taskInput'),
  quickSearch = $('#quickSearch')
const { localDay, taskDate, validDue, deadline, withChildren, readTasks } = ZhiwangTasks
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
      draftDue: '',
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
      Object.assign(state, { rows: readTasks(data.rows), rev: data.rev, past: [], future: [] })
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

// 每次只复制目标行与其祖先。路径是各层的同级序号，移动不会拆散子树。
const taskPath = (node) => node.closest('.taskRow').dataset.path.split('.').map(Number)
const taskNumber = (path) => path.map((i) => i + 1).join('.')
function taskImpact(parent, due) {
  if (!due || !parent.length) return ''
  // 已校验的 YYYY-MM-DD 可直接按日比较。逐级检查，未定日期的上级不截断路径。
  const numbers = [],
    details = []
  let siblings = activeSide.rows
  for (const [depth, index] of parent.entries()) {
    const item = siblings[index]
    if (item.due && due > item.due) {
      const number = taskNumber(parent.slice(0, depth + 1))
      numbers.push(number)
      details.push(`${number}. ${item.text}（${item.due}）`)
    }
    siblings = item.children
  }
  return numbers.length
    ? `<small class="taskImpact" title="晚于以下上级的截止日期&#10;${esc(details.join('\n'))}">影响 ${numbers.join('、')}</small>`
    : ''
}
const taskAt = (path, rows = activeSide.rows) =>
  path.reduce((parent, i) => parent.children[i], { children: rows })
function amendLevel(rows, path, edit) {
  if (!path.length) return edit(rows)
  const [index, ...rest] = path,
    next = rows.slice(),
    item = rows[index]
  next[index] = withChildren(item, amendLevel(item.children, rest, edit))
  return next
}
function amendTask(path, edit, selector, record = true) {
  const rows = amendLevel(activeSide.rows, path.slice(0, -1), (siblings) => {
    const next = siblings.slice(),
      i = path.at(-1)
    next[i] = edit(next[i])
    return next
  })
  changeTasks(rows, path, selector, record)
}
function markTask(item, done) {
  return { ...item, done, children: item.children.map((child) => markTask(child, done)) }
}
function partlyDone(item) {
  return item.done || item.children.some(partlyDone)
}
function subtaskCount(item) {
  return item.children.reduce((n, child) => n + 1 + subtaskCount(child), 0)
}

let taskDay = localDay(),
  midnightTimer
function showDue(button, due, done = false) {
  const draft = button.id === 'draftDue'
  if (!due) {
    button.removeAttribute('data-level')
    button.innerHTML = ic('calendar', 16)
    button.title = '设置截止日期'
  } else {
    const { level, left, date } = deadline(due, taskDay)
    button.dataset.level = done ? 'done' : level
    const short = draft ? Number(due.slice(5, 7)) + '/' + Number(due.slice(8)) : date
    button.innerHTML =
      ic('calendar', draft ? 15 : 13) +
      `<time datetime="${due}">${short}</time>` +
      (draft || done ? '' : `<span>${left}</span>`)
    button.title = `截止日期 ${due} · ${done ? '已完成' : left} · 点击修改`
  }
  button.setAttribute('aria-label', button.title)
}
function updateDates() {
  if (!activeSide) return
  showDue($('#draftDue'), activeSide.draftDue)
  for (const button of taskList.querySelectorAll('[data-task-due]')) {
    const item = taskAt(taskPath(button))
    showDue(button, item.due, item.done)
  }
}
function refreshDay() {
  const today = localDay()
  if (today !== taskDay) {
    taskDay = today
    updateDates()
    if (modal.open) modal.querySelector('#taskDue')?.oninput()
  }
  clearTimeout(midnightTimer)
  const next = new Date()
  next.setHours(24, 0, 0, 0)
  midnightTimer = setTimeout(refreshDay, Math.max(100, next.getTime() - Date.now() + 50))
}
for (const event of ['pageshow', 'focus']) window.addEventListener(event, refreshDay)
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshDay()
})

function taskDialog(title, context, name, due, confirm, accept, parent = []) {
  const presets = [
    [0, '今天'],
    [1, '明天'],
    [3, '3 天后'],
    [7, '7 天后'],
    [14, '14 天后']
  ]
  const text =
    name === null
      ? ''
      : `<label for="taskName">任务名称</label>
   <input class="field" id="taskName" name="task" required maxlength="120" autocomplete="off" placeholder="输入任务名称" value="${esc(name)}">`
  dialogBox(
    title,
    `${context ? '<div class="taskContext">' + esc(context) + '</div>' : ''}${text}
   <div class="dueHead"><label for="taskDue">截止日期</label><output id="duePreview" for="taskDue" aria-live="polite"></output></div>
   <div class="row"><input type="date" class="field" id="taskDue" min="0001-01-01" max="9999-12-31" name="due" value="${due}">
    <button class="plain" type="button" id="clearDue">清除日期</button></div>
   <div id="duePresets">${presets.map(([days, label]) => `<button type="button" data-days="${days}">${label}</button>`).join('')}</div>
   <output id="impactPreview" for="taskDue" aria-live="polite"></output>
   <div class="dueLegend"><small data-level="red">3 天内或逾期</small><small data-level="yellow">4–7 天</small><small data-level="green">超过 7 天</small></div>`,
    confirm,
    (data) => accept({ ...data, due: validDue(data.due) })
  )
  const input = $('#taskDue'),
    output = $('#duePreview')
  input.oninput = () => {
    const value = validDue(input.value),
      today = localDay(),
      status = value && deadline(value, today)
    output.textContent = status ? status.left : '未设置'
    output.dataset.level = status ? status.level : ''
    $('#impactPreview').innerHTML = taskImpact(parent, value)
    $('#clearDue').disabled = !input.value && !input.validity.badInput
    for (const preset of $$('#duePresets button')) {
      const day = taskDate(today + Number(preset.dataset.days))
      preset.title = day
      preset.setAttribute('aria-pressed', day === value)
    }
  }
  $('#duePresets').onclick = (e) => {
    const preset = e.target.closest('[data-days]')
    if (preset) {
      input.value = taskDate(localDay() + Number(preset.dataset.days))
      input.oninput()
    }
  }
  $('#clearDue').onclick = () => {
    input.value = ''
    input.oninput()
    input.focus()
  }
  input.oninput()
}
$('#draftDue').onclick = () => {
  const state = activeSide
  taskDialog('设置截止日期', state.draft.trim() || '新任务', null, state.draftDue, '确定', ({ due }) => {
    state.draftDue = due
    showDue($('#draftDue'), due)
    taskInput.focus()
  })
}
function taskRows(rows, parent = []) {
  return rows
    .map((item, i) => {
      const { text, done, children, due, collapsed } = item,
        hasChildren = children.length > 0
      const path = [...parent, i],
        number = taskNumber(path),
        name = esc(text)
      const complete = children.filter((c) => c.done).length
      const fold = hasChildren
        ? `<button data-task-fold aria-expanded="${!collapsed}" title="${collapsed ? '展开' : '收起'}子任务" aria-label="${collapsed ? '展开' : '收起'}子任务，已完成 ${complete} 项，共 ${children.length} 项">
     ${ic('down', 13)}${complete}/${children.length} 子任务</button>`
        : ''
      return `<li class="taskBranch">
     <div class="taskRow" data-path="${path.join('.')}">
       <button class="taskHandle" title="拖动或按 ↑ ↓ 在同级排序" aria-label="移动第 ${number} 项" aria-keyshortcuts="ArrowUp ArrowDown">${grip.replace('class="grip"', '')}</button>
       <div class="taskBody">
         <label${hasChildren ? ' title="同时勾选或取消全部子任务"' : ''}><input type="checkbox" ${done ? 'checked' : partlyDone(item) ? 'data-mixed' : ''}><small class="taskNumber mono">${number}.</small><span>${name}</span></label>
         ${due || fold ? `<div class="taskMeta">${due ? `<div class="taskSchedule"><button data-task-due></button>${taskImpact(parent, due)}</div>` : ''}${fold}</div>` : ''}
       </div>
       <button class="ico" data-task-add title="添加子任务" aria-label="为「${name}」添加子任务">${ic('subtask', 17)}</button>
       <button class="ico" data-task-menu aria-label="第 ${number} 项操作" title="任务操作">${ic('more', 16)}</button>
     </div>
     ${hasChildren && !collapsed ? `<ul class="subTasks" aria-label="${name}的子任务">${taskRows(children, path)}</ul>` : ''}
   </li>`
    })
    .join('')
}
function renderTasks() {
  const { rows, past, future } = activeSide,
    done = rows.filter((item) => item.done).length
  $('#taskCount').textContent = done + ' / ' + rows.length
  $('#taskCount').title = '顶层任务已完成 ' + done + ' 项，共 ' + rows.length + ' 项'
  $('#taskProgress').style.width = (rows.length ? (100 * done) / rows.length : 0) + '%'
  $('#taskUndo').disabled = !past.length
  $('#taskRedo').disabled = !future.length
  taskList.innerHTML = taskRows(rows) || '<li class="sideEmpty">还没有任务</li>'
  for (const input of taskList.querySelectorAll('[data-mixed]')) input.indeterminate = true
  taskDay = localDay()
  updateDates()
}
function finishTaskChange(path, selector = '.taskHandle') {
  renderTasks()
  activeSide.dirty = true
  saveTasks(activeSide)
  if (!path) return
  const row = taskList.querySelector('[data-path="' + path.join('.') + '"]')
  if (!row) return
  const control = selector && row.querySelector(selector)
  control?.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  $('#taskStatus').textContent = '第 ' + taskNumber(path) + ' 项，' + taskAt(path).text
}
function changeTasks(rows, path, selector, record = true) {
  const state = activeSide
  if (record) {
    state.past.push(state.rows)
    if (state.past.length > 50) state.past.shift()
    state.future = []
  }
  state.rows = rows
  finishTaskChange(path, selector)
}
function replayTasks(forward) {
  stopTaskDrag()
  const state = activeSide,
    from = forward ? state.future : state.past
  if (!from.length) return
  ;(forward ? state.past : state.future).push(state.rows)
  state.rows = from.pop()
  const current = document.activeElement.closest('.taskRow')
  finishTaskChange(current ? taskPath(current) : null)
  if (!$('#tasks').contains(document.activeElement)) taskInput.focus()
}
$('#taskUndo').onclick = () => replayTasks(false)
$('#taskRedo').onclick = () => replayTasks(true)
taskInput.oninput = () => {
  activeSide.draft = taskInput.value
  $('#addTask').disabled = !taskInput.value.trim()
}
const newTask = (text, due) => ({ text, done: false, due, children: [], collapsed: false })
$('#taskForm').onsubmit = (e) => {
  e.preventDefault()
  const text = taskInput.value.trim(),
    state = activeSide
  if (!text) return
  const item = newTask(text, state.draftDue)
  state.draftDue = ''
  changeTasks([...state.rows, item], [state.rows.length], null)
  taskInput.value = ''
  taskInput.oninput()
  taskInput.focus({ preventScroll: true })
}
taskList.onchange = (e) => {
  const input = e.target
  if (input.type !== 'checkbox') return
  amendTask(taskPath(input), (item) => markTask(item, input.checked), 'input')
}
function moveTask(path, to) {
  const parent = path.slice(0, -1),
    from = path.at(-1)
  if (from === to || to < 0 || to >= taskAt(parent).children.length) return
  const rows = amendLevel(activeSide.rows, parent, (siblings) => {
    const next = siblings.slice()
    next.splice(to, 0, next.splice(from, 1)[0])
    return next
  })
  changeTasks(rows, [...parent, to])
}
taskList.onkeydown = (e) => {
  const dy = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
  if (!dy || !(e.target.matches('.taskHandle') || e.altKey)) return
  e.preventDefault()
  const path = taskPath(e.target)
  moveTask(path, path.at(-1) + dy)
}
function addSubtask(path) {
  const item = taskAt(path)
  taskDialog(
    '添加子任务',
    '上级任务 · ' + taskNumber(path) + '. ' + item.text,
    '',
    '',
    '添加',
    ({ task, due }) => {
      const children = [...item.children, newTask(task, due)]
      const rows = amendLevel(activeSide.rows, path, () => children)
      // amendLevel 已复制所有祖先，展开新子项不会修改上一次快照。
      taskAt(path, rows).collapsed = false
      changeTasks(rows, [...path, children.length - 1], 'input')
    },
    path
  )
}
function editTask(path, dateOnly) {
  const item = taskAt(path)
  taskDialog(
    dateOnly ? '设置截止日期' : '编辑任务',
    dateOnly ? taskNumber(path) + '. ' + item.text : '',
    dateOnly ? null : item.text,
    item.due,
    '保存',
    ({ task = item.text, due }) => {
      if (task === item.text && due === item.due) return
      amendTask(
        path,
        (row) => ({ ...row, text: task, due }),
        dateOnly && due ? '[data-task-due]' : '[data-task-menu]'
      )
    },
    path.slice(0, -1)
  )
}
function deleteTask(path) {
  const item = taskAt(path),
    count = subtaskCount(item),
    parent = path.slice(0, -1),
    i = path.at(-1)
  const detail = count ? '同时删除全部 ' + count + ' 项下级任务。' : ''
  ask('删除任务', `「${item.text}」\n${detail}删除后可撤销。`, '删除', () => {
    const siblings = taskAt(parent).children.filter((_, k) => i !== k)
    const next = siblings.length ? [...parent, Math.min(i, siblings.length - 1)] : parent
    changeTasks(
      amendLevel(activeSide.rows, parent, () => siblings),
      next,
      '[data-task-menu]'
    )
    if (!next.length) taskInput.focus()
  })
}
taskList.onclick = (e) => {
  const button = e.target.closest('button')
  if (!button || button.classList.contains('taskHandle')) return
  const path = taskPath(button),
    i = path.at(-1)
  if (button.hasAttribute('data-task-fold')) {
    amendTask(path, (item) => ({ ...item, collapsed: !item.collapsed }), '[data-task-fold]', false)
    return
  }
  if (button.hasAttribute('data-task-add')) return addSubtask(path)
  if (button.hasAttribute('data-task-due')) return editTask(path, true)
  const rect = button.getBoundingClientRect(),
    siblings = taskAt(path.slice(0, -1)).children
  const options = [
    ['添加子任务', 'subtask', () => addSubtask(path)],
    ['设置截止日期', 'calendar', () => editTask(path, true)],
    ['编辑任务', 'pen', () => editTask(path, false)]
  ]
  if (i > 0) options.push(['上移', 'up', () => moveTask(path, i - 1)])
  if (i < siblings.length - 1) options.push(['下移', 'down', () => moveTask(path, i + 1)])
  options.push(['删除任务', 'trash', () => deleteTask(path), 'danger'])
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
    rect = row.querySelector('.taskRow').getBoundingClientRect(),
    path = taskPath(handle)
  taskDrag = {
    row,
    path,
    pointer: e.pointerId,
    from: path.at(-1),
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
  for (const [i, row] of [...d.row.parentElement.children].entries()) {
    const r = row.querySelector('.taskRow').getBoundingClientRect()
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
    const item = taskAt(d.path),
      count = subtaskCount(item)
    d.ghost.textContent = item.text + (count ? ' · 含 ' + count + ' 项子任务' : '')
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
  if (commit && d.target) moveTask(d.path, d.to)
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
