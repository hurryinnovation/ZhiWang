'use strict'
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)]
const view = $('#view'),
  world = $('#world'),
  cards = $('#cards'),
  wires = $('#wires'),
  menu = $('#menu'),
  modal = $('#modal')
const icons = {
  sync: 'M4 11a8 8 0 0 1 14-5l2 3m0-6v6h-6M20 13a8 8 0 0 1-14 5l-2-3m0 6v-6h6',
  expand: 'M9 4H4v5m16 0V4h-5M4 15v5h5m6 0h5v-5M4 4l6 6m4 4 6 6',
  star: 'M12 2l3 6.4 7 1-5 5 .9 7-5.9-3.3L6 21.4l1-7-5-5 7-1z',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  chart: 'M4 4v16h16M8 16v-4m5 4V7m5 9v-6',
  flag: 'M5 22V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  spark: 'M10 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9zm9-1v6m-3-3h6',
  bundle: 'M3 8V4q0-1 1-1h4m8 0h4q1 0 1 1v4M3 16v4q0 1 1 1h4m8 0h4q1 0 1-1v-4M7 7h7v7H7zM10 17h7v-7',
  box: 'M4 8V4h4m3 0h2m3 0h4v4M4 11v2M4 16v4h4m3 0h2m3 0h4v-4m0-5v2',
  folder: 'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18',
  down: 'm6 9 6 6 6-6',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0zm-2 6 6 6',
  layout: 'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h3m3-6h-3v12h3',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  mouse: 'M4 3l16 9-7 1-3 7z',
  hand: 'M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6a1.6 1.6 0 0 1 3.2 0v7-4a1.6 1.6 0 0 1 3.2 0v6c0 10-11 10-14 5L3 13q-1-4 2-3l3 3z',
  undo: 'M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12h-2',
  redo: 'M15 4l5 5-5 5m5-5H10a6 6 0 0 0 0 12h2',
  fit: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  pen: 'M3 21l2-7L16 3q2-2 4 0l1 1q2 2 0 4L10 19zM14 5l5 5M5 14l5 5',
  db: 'M4 6a8 3.4 0 1 0 16 0 8 3.4 0 1 0-16 0m0 0v12a8 3.4 0 0 0 16 0V6M4 12a8 3.4 0 0 0 16 0',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  check: 'm5 12 5 5L20 7',
  note: 'M5 4h14q2 0 2 2v10q0 2-2 2h-9l-6 4v-4q-1 0-1-2V6q0-2 2-2zM8 9h8m-8 4h5',
  open: 'M6 18 18 6M7 6h11v11',
  more: 'M5 12h.2m6.7 0h.2m6.7 0h.2',
  x: 'M5 5l14 14M5 19 19 5',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM9 9a3 3 0 1 1 5 2.2q-2 1-2 3M12 17h.1',
  link: 'M9 15l6-6M7 12l-2 2a4 4 0 0 0 6 6l3-3m-4-10 3-3a4 4 0 0 1 6 6l-2 2',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  reset: 'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  list: 'M4 6h16M4 12h16M4 18h16',
  eye: 'M2 12Q12-4 22 12 12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'
}
function ic(k, size = 17) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (k === 'more' ? 3.5 : 1.8) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[k] +
    '"/></svg>'
  )
}
function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
const btn = (k, t, act = k) =>
  '<button class="ico" title="' + t + '" aria-label="' + t + '" data-act="' + act + '">' + ic(k) + '</button>'
const div = '<div class="sep"></div>'
$('#tools').innerHTML =
  btn('mouse', '选择与移动卡片 (V)') +
  btn('hand', '平移画布 (H)') +
  '<button data-act="box" class="labelBtn" title="框选卡片组合，也可按住 Shift 拖动">' +
  ic('box') +
  '框选组合</button>' +
  div +
  btn('undo', '撤销 (Ctrl Z)') +
  btn('redo', '重做 (Ctrl Shift Z)') +
  div +
  btn('link', '查看全部连线')
$('#zoom').innerHTML =
  btn('minus', '缩小') +
  '<button id="zoomText" class="mono" title="恢复 100%" data-act="one"></button>' +
  btn('plus', '放大') +
  div +
  btn('fit', '适应画布 (F)') +
  div +
  btn('help', '操作说明')
$('#restore').innerHTML = ic('undo') + '<span class="optional">撤销布局</span>'
$('#layout').innerHTML = ic('layout') + '<span class="optional">自动布局</span>'
$('#new').innerHTML = ic('plus') + '<span class="optional">添加卡片</span>'
$('#sync').innerHTML = ic('sync') + '<span class="optional">导入项目</span>'
$('#full').innerHTML = ic('expand') + '<span class="optional">整页打开</span>'
$('#full').hidden = true
$('#search').innerHTML = ic('search') + '<span>搜索会话与批注</span><span class="spacer"></span><kbd>/</kbd>'
$('#tip').innerHTML = ic('link', 14) + '批注右侧输出 → 轮次左侧输入　·　滚轮缩放，拖动空白平移'

const colors = ['#6b9ffd', '#b395ff', '#f4b467', '#4ad6b6'],
  symbols = ['layers', 'pen', 'db', 'code'],
  labels = ['未读', '未批阅', '已批阅']
const uid = () => crypto.randomUUID?.().replaceAll('-', '') || Math.random().toString(36).slice(2, 12),
  copy = (x) => JSON.parse(JSON.stringify(x))
let w = { cs: [], e: [], units: [], hidden: [], cam: null },
  cam = null,
  undo = [],
  redo = [],
  hand = false,
  chosen = '',
  pending = '',
  drag = null,
  timer,
  saveTimer,
  mm
const group = (t) => (t.notes.length ? 2 : t.read ? 1 : 0)
let selecting = false,
  picks = new Set()
const units = () => (w.units ??= []),
  unit = (id) => units().find((g) => g.id === id),
  getCard = (id) => w.cs.find((c) => c.id === id) || unit(id),
  owner = (c) => units().find((g) => g.members.includes(c?.id)),
  nodes = () => [...w.cs.filter((c) => !owner(c)), ...units()],
  visibleNode = (c) => owner(c) || c
function coord(c) {
  return { x: c.x, y: c.y }
}
// Layout undo preserves all edits made after the last automatic arrangement.
function saveLayout() {
  const target = w
  let positions = Object.fromEntries(nodes().map((c) => [c.id, coord(c)]))
  if (target.previous && JSON.stringify(positions) === target.previous.automatic) return
  target.previous = { cam: copy(cam), positions }
}
function restoreLayout() {
  let old = w.previous
  if (!old) return
  cancel()
  stopSelection()
  checkpoint()
  for (let c of nodes()) if (old.positions[c.id]) Object.assign(c, old.positions[c.id])
  cam = copy(old.cam)
  delete w.previous
  render()
  tell('已恢复自动布局前的视图和位置')
}
function expand(g) {
  if (!g || g.expanded) return
  g.expanded = true
  // 暴露有线的端点，保留其余分类的手动收起状态。
  for (let e of w.e)
    for (let id of [e.a, e.b]) {
      const item = locate(id)
      if (item && owner(item.c) === g) reveal(item.c, item.t)
    }
}
function toggleGroup(g) {
  cancel()
  stopSelection()
  checkpoint()
  chosen = g.id
  let opening = !g.expanded
  if (opening) expand(g)
  else g.expanded = false
  let before = el(g).getBoundingClientRect()
  render()
  let r = el(g).getBoundingClientRect(),
    area = view.getBoundingClientRect()
  if (opening && r.width > area.width - 36) {
    cam.z = Math.max(0.08, (area.width - 36) / width(g))
    update()
    r = el(g).getBoundingClientRect()
  }
  // 保持单元标题作锚点，只在展开区超出视口时适度移动画布。
  let x = before.left,
    y = before.top
  if (opening) {
    x = Math.min(x, Math.max(18, area.width - r.width - 24))
    y = Math.min(y, Math.max(area.top + 74, area.bottom - r.height - 62))
  }
  cam.x += Math.max(12, x) - r.left
  cam.y += Math.max(area.top + 65, y) - r.top
  update()
  save()
}
function selectUI() {
  const bar = $('#selection')
  view.classList.toggle('selecting', selecting)
  $('[data-act=box]').classList.toggle('active', selecting)
  bar.hidden = !selecting && !picks.size
  bar.innerHTML = `<span>${picks.size ? '已选 ' + picks.size + ' 张' : '拖框选择至少两张卡片'}</span><button class="primary" data-act="group" ${picks.size < 2 ? 'disabled' : ''}>${ic('bundle', 15)}组合</button>${btn('x', '取消框选', 'clear')}`
  $$('.card').forEach((node) => node.classList.toggle('marked', picks.has(node.dataset.card)))
}
function stopSelection() {
  selecting = false
  picks.clear()
  $('#selectRect').hidden = true
  selectUI()
}
const iconSet = {
  bundle: '分组',
  folder: '文件夹',
  layers: '图层',
  book: '笔记本',
  star: '星标',
  flag: '旗帜',
  pen: '设计',
  code: '代码',
  db: '数据',
  chart: '图表',
  note: '对话',
  spark: '灵感'
}
function glyph(key) {
  if (key?.startsWith('emoji:')) return esc(key.slice(6))
  return ic(Object.hasOwn(iconSet, key) ? key : 'bundle', 21)
}
function iconKey(c) {
  return c?.icon || (c && !c.members ? symbols[c.color] : 'bundle')
}
function iconButton(c) {
  return `<button class="appicon" title="更换图标" data-iconfor="${c.id}">${glyph(iconKey(c))}</button>`
}
function iconFields(c) {
  const key = iconKey(c)
  return `<label>图标</label><input type="hidden" name="glyph" id="ficon" value="${esc(key)}">
 <div class="iconChoices">${Object.entries(iconSet)
   .map(
     ([k, name]) =>
       `<button type="button" data-symbol="${k}" title="${name}" aria-label="${name}" aria-pressed="${k === key}">${glyph(k)}</button>`
   )
   .join('')}</div>
 <div class="row"><span id="iconSample">${glyph(key)}</span><input class="field" id="femoji" autocomplete="off" placeholder="或输入一个 Emoji，如 🌱" aria-label="自定义 Emoji" value="${key.startsWith('emoji:') ? esc(key.slice(6)) : ''}"></div>`
}
function setGlyph(key) {
  $('#ficon').value = key
  $('#iconSample').innerHTML = glyph(key)
  $$('.iconChoices button').forEach((b) =>
    b.setAttribute('aria-pressed', b.dataset.symbol === key ? 'true' : 'false')
  )
}
modal.addEventListener('input', (e) => {
  if (e.target.id !== 'femoji' || e.isComposing) return
  let s = e.target.value.trim(),
    first =
      typeof Intl.Segmenter === 'function'
        ? [...new Intl.Segmenter().segment(s)][0]?.segment
        : Array.from(s)[0]
  e.target.value = first || ''
  setGlyph(first ? 'emoji:' + first : 'bundle')
})
function chooseGlyph(c) {
  dialogBox('更换图标', `<small>${esc(c.name)}</small>` + iconFields(c), '保存', (data) => {
    checkpoint()
    c.icon = data.glyph
    render()
  })
}
function editGroup(g) {
  const members = g ? g.members.map(getCard) : nodes().filter((c) => picks.has(c.id) && !c.members)
  if (members.length < 2) return tell('请先选择至少两张会话卡片')
  dialogBox(
    g ? '编辑工作单元' : '组合为工作单元',
    `<small>仅在当前工作区生效，原会话和连线会保留。</small><div id="unitChoice">${members.map((c) => '<small>' + esc(c.name) + '</small>').join('')}</div>` +
      field('单元名称（必填）', 'title', g?.name || '') +
      field('备注（可选）', 'memo', g?.memo || '', true, false) +
      iconFields(g),
    g ? '保存' : '创建单元',
    (data) => {
      checkpoint()
      if (g) {
        g.name = data.title
        g.memo = data.memo
      } else {
        let x = Math.round(members.reduce((a, c) => a + c.x, 0) / members.length),
          y = Math.min(...members.map((c) => c.y))
        g = {
          id: uid(),
          name: data.title,
          memo: data.memo,
          color: 3,
          members: members.map((c) => c.id),
          x,
          y,
          home: { x, y }
        }
        units().push(g)
      }
      g.icon = data.glyph
      stopSelection()
      chosen = g.id
      render()
      let r = el(g).getBoundingClientRect()
      if (r.right < 20 || r.left > innerWidth - 20 || r.top > innerHeight - 60 || r.bottom < 80) fit()
      tell('单元端口已按会话汇总，原地展开可编辑内部连线')
    }
  )
}
function separate(g) {
  checkpoint()
  stopSelection()
  chosen = ''
  for (let id of g.members) {
    let c = getCard(id)
    if (g.expanded || g.places) {
      let local = g.expanded ? coordFromMember(c) : g.places[id]
      c.x = pos(g).x + local.x
      c.y = pos(g).y + local.y
    } else {
      c.x += g.x - g.home.x
      c.y += g.y - g.home.y
    }
  }
  w.units = units().filter((x) => x !== g)
  render()
  fit()
  save()
}
function columnsFor(g) {
  if (view.clientWidth < 640) return 1
  if (g.members.length === 2) {
    let [a, b] = g.members.map(getCard)
    const neighbours = (c) =>
      new Set(
        w.e.flatMap((e) => {
          let from = locate(e.a).c,
            to = locate(e.b).c
          if (from === c && owner(to) !== g) return ['out' + visibleNode(to).id]
          if (to === c && owner(from) !== g) return ['in' + visibleNode(from).id]
          return []
        })
      )
    let left = neighbours(a)
    if ([...neighbours(b)].some((id) => left.has(id))) return 1
  }
  return Math.min(g.members.length, Math.max(2, Math.ceil(Math.sqrt(g.members.length))))
}
const grip =
  '<svg class="grip" width="11" height="20" viewBox="0 0 11 20" fill="currentColor" aria-hidden="true">' +
  [4, 10, 16]
    .map((y) => '<circle cx="2.5" cy="' + y + '" r="1.4"/><circle cx="8.5" cy="' + y + '" r="1.4"/>')
    .join('') +
  '</svg>'
function groupHTML(g) {
  if (g.expanded) {
    const cols = columnsFor(g)
    return `<article data-card="${g.id}" class="card unit expanded ${chosen === g.id ? 'selected' : ''}" id="c${g.id}" style="left:${g.x}px;top:${g.y}px;--cols:${cols}">
 <div class="members">${g.members.map((id) => cardHTML(getCard(id))).join('')}</div>
 <div class="head unitbar row" title="拖动整个单元">${grip}${iconButton(g)}
 <div style="min-width:0;flex:1"><div class="name ell">${esc(g.name)}</div><div class="sub" title="${esc(g.memo || '')}">${g.members.length} 张卡片　·　${esc(g.memo || '工作单元')}</div></div>
 <button data-inside="${g.id}" class="fold">${ic('down', 15)}收起</button>
 <button class="ico" data-unitmenu="${g.id}" title="单元操作">${ic('more', 19)}</button></div></article>`
  }
  let internal = w.e.filter((e) => owner(locate(e.a).c) === g && owner(locate(e.b).c) === g).length
  let rows = g.members
    .map((id) => {
      let c = getCard(id),
        outs = c.turns.flatMap((t, i) => t.notes.map((n) => ({ n, i })))
      let html = `<div class="unitlabel" style="--tint:${colors[c.color]}"><i></i><span class="ell">${esc(c.name)}</span><span class="spacer"></span><small>${c.turns.length} 入 · ${outs.length} 出</small></div>`
      for (let j = 0; j < Math.max(c.turns.length, outs.length); j++) {
        let t = c.turns[j],
          o = outs[j]
        html += `<div class="pinrow"><div>${t ? port(t.id, false, '轮次输入') + `<button class="ell s${group(t)}" data-pin="${t.id}" title="${esc(t.prompt)}"><span class="mono">${String(j + 1).padStart(2, '0')}</span>${esc(t.prompt)}</button>` : ''}</div>
 <div>${o ? `<button class="ell" data-pin="${o.n.id}" title="${esc(o.n.text)}"><span class="mono">${String(o.i + 1).padStart(2, '0')}</span>${esc(o.n.text)}</button>` + port(o.n.id, true, '批注输出') : ''}</div></div>`
      }
      return html
    })
    .join('')
  return `<article class="card unit ${chosen === g.id ? 'selected' : ''}" id="c${g.id}" data-card="${g.id}" style="left:${g.x}px;top:${g.y}px">
 <div class="head row" title="拖动整个单元">${grip}${iconButton(g)}<div style="min-width:0;flex:1"><div class="name ell">${esc(g.name)}</div><div class="sub">工作单元<i></i>${g.members.length} 张卡片<i></i>${internal} 条内部连线</div></div><button class="ico" data-unitmenu="${g.id}" title="单元操作">${ic('more', 19)}</button></div>
 ${g.memo ? '<div class="unitmemo">' + esc(g.memo) + '</div>' : ''}
 <div class="pinhead"><span>IN · 轮次</span><span>批注 · OUT</span></div>${rows}
 <div class="unitfoot"><button data-inside="${g.id}">${ic('open', 16)}展开单元</button><button data-editunit="${g.id}">${ic('pen', 14)}编辑单元</button></div></article>`
}
function locate(id) {
  for (const c of w.cs)
    for (const t of c.turns) {
      let n = t.notes.find((n) => n.id === id)
      if (n || t.id === id) return { c, t, n }
    }
}
function tell(s, stay = false) {
  clearTimeout(timer)
  $('#msg').textContent = s
  $('#msg').hidden = !s
  if (!stay) timer = setTimeout(() => ($('#msg').hidden = true), 2600)
}
function checkpoint() {
  w.cam = cam
  undo.push(copy(w))
  if (undo.length > 50) undo.shift()
  redo = []
}
function replay(a, b) {
  if (!a.length) return
  b.push(copy(w))
  w = a.pop()
  cam = w.cam
  chosen = ''
  cancel()
  stopSelection()
  render()
}
function cancel() {
  if (drag?.type === 'move') {
    const d = drag
    drag = null
    view.classList.remove('dragging')
    if (d.changed) {
      if (d.previousRedo) redo = d.previousRedo
      const last = undo.pop()
      if (last) {
        w = last
        cam = w.cam
      }
    }
    render()
  }
  pending = ''
  drag = null
  $('#selectRect').hidden = true
  menu.hidden = true
  tell('')
  view.classList.remove('linking')
  $$('.picked').forEach((x) => x.classList.remove('picked'))
  $('#draft')?.remove()
}
function port(id, out, label) {
  return `<button type="button" class="port ${out ? 'out' : 'in'}" data-${out ? 'out' : 'in'}="${id}" title="${label}" aria-label="${label}"></button>`
}
// 将同卡连接映射为区间。无重叠的区间复用一条轨道。
const tracks = new Map()
function trackPlan(c) {
  const indices = new Map()
  let row = 0,
    links = [],
    used = []
  for (let t of c.turns)
    if (c.show.includes(group(t))) {
      indices.set(t.id, row++)
      for (let n of t.notes) indices.set(n.id, row++)
    }
  w.e.forEach((e, i) => {
    if (indices.has(e.a) && indices.has(e.b)) {
      let a = indices.get(e.a),
        b = indices.get(e.b)
      links.push({ i, e, lo: Math.min(a, b), hi: Math.max(a, b) })
    }
  })
  links.sort((a, b) => a.lo - b.lo || b.hi - a.hi)
  for (let l of links) {
    let slot = used.findIndex((end) => end < l.lo)
    if (slot === -1) slot = used.length
    used[slot] = l.hi
    l.slot = slot
  }
  tracks.set(c.id, links)
  return used.length ? 14 + used.length * 10 : 0
}
function cardHTML(c) {
  let extra = trackPlan(c)
  let content = c.turns
    .map((t, i) => {
      let s = group(t)
      if (!c.show.includes(s)) return ''
      return `<div class="turn s${s}" data-turn="${t.id}"><div class="question">
 ${port(t.id, false, '第 ' + (i + 1) + ' 轮输入')}
 <button class="num mono" data-read="${t.id}" title="${s === 2 ? '已批阅' : s ? '标为未读' : '标为已读'}" ${s === 2 ? 'disabled' : ''}>${String(i + 1).padStart(2, '0')}</button>
 <a class="prompt" data-open="${t.id}" href="#${t.id}" title="在 Orca 打开 ${esc(w.name)} · 第 ${i + 1} 轮&#10;${esc(t.prompt)}">${esc(t.prompt)}</a>
 ${s ? `<button class="addnote" data-note="${t.id}" title="添加批注" aria-label="添加批注">${ic('plus', 15)}</button>` : `<button class="open" data-open="${t.id}" title="在 Orca 工作区阅读此轮" aria-label="在 Orca 工作区阅读此轮">${ic('open', 16)}</button>`}
 </div>
 ${t.notes.map((n) => `<div class="note"><button class="notebox" data-edit="${n.id}" title="编辑批注">${ic('note', 14)}<span>${esc(n.text)}</span></button>${port(n.id, true, '批注输出')}</div>`).join('')}</div>`
    })
    .join('')
  return `<article class="card${extra ? ' hasLoops' : ''}${chosen === c.id ? ' selected' : ''}" id="c${c.id}" data-card="${c.id}" style="--extra:${extra}px;--accent:${colors[c.color]};left:${c.x}px;top:${c.y}px">
 <div class="head row">${owner(c) ? grip : ''}${iconButton(c)}
 <div style="min-width:0;flex:1"><div class="name ell" title="${esc(c.name)}">${esc(c.name)}</div><div class="sub">${esc(c.model)}<i></i>${c.turns.length} 轮对话${c.local ? '' : c.limited ? '<i></i>近期' : c.live ? '<i></i><span class="liveSession">已打开</span>' : '<i></i>历史'}</div></div>
 <button class="ico" data-more="${c.id}" title="会话操作">${ic('more', 19)}</button></div>
 <div class="group">${labels
   .map((name, i) => {
     let count = c.turns.filter((t) => group(t) === i).length,
       on = c.show.includes(i) && count
     return `<button class="tab s${i} ${on ? 'on' : ''}" data-filter="${i}" aria-pressed="${!!on}" ${count ? '' : 'disabled'}><i class="dot"></i>${name} <b>${count}</b></button>`
   })
   .join('')}</div>
 ${content || '<div class="moreempty">点击分类展开轮次</div>'}${extra ? '<svg class="localLinks"></svg>' : ''}</article>`
}
const W = 348,
  el = (c) => $('#c' + c.id),
  height = (c) => el(c).offsetHeight
const width = (c) => el(c).offsetWidth
const positions = new Map()
const pos = (c) => positions.get(c.id) || c
function box() {
  let cs = nodes()
  if (!cs.length) return { l: 0, r: 1, t: 0, b: 1 }
  return {
    l: Math.min(...cs.map((c) => pos(c).x)),
    r: Math.max(...cs.map((c) => pos(c).x + width(c))),
    t: Math.min(...cs.map((c) => pos(c).y)),
    b: Math.max(...cs.map((c) => pos(c).y + height(c)))
  }
}
// 展开产生的位移只影响显示。收起后，未拖动的相邻卡片回到原坐标。
function coordFromMember(c) {
  const node = el(c)
  return { x: node.offsetLeft, y: node.offsetTop }
}
// Member coordinates are relative to their group, in canvas units.
function memberPositions(g) {
  return Object.fromEntries(g.members.map((id) => [id, coordFromMember(getCard(id))]))
}
// 以单元左上角为原点存储成员位置。拖动时始终相对于按下时的快照计算，
// 并把最小坐标的变化反向补偿给外框，以保持未拖动成员的画布坐标不变。
function sizeUnit(g, places, origin = null) {
  const frame = el(g),
    area = frame.querySelector('.members')
  const pad = view.clientWidth < 640 ? { x: 37, top: 116, bottom: 40 } : { x: 50, top: 121, bottom: 50 }
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity
  for (let id of g.members) {
    const p = places[id],
      node = el(getCard(id))
    l = Math.min(l, p.x)
    r = Math.max(r, p.x + node.offsetWidth)
    t = Math.min(t, p.y)
    b = Math.max(b, p.y + node.offsetHeight)
  }
  const deltaX = l - pad.x,
    deltaY = t - pad.top
  if (origin) {
    g.x = origin.x + deltaX
    g.y = origin.y + deltaY
  }
  frame.style.width = r - l + 2 * pad.x + 'px'
  frame.style.height = b - t + pad.top + pad.bottom + 'px'
  area.classList.add('free')
  g.places = {}
  for (let id of g.members) {
    let node = el(getCard(id)),
      p = places[id]
    const x = p.x - deltaX,
      y = p.y - deltaY
    g.places[id] = { x, y }
    node.style.setProperty('--mx', x + 'px')
    node.style.setProperty('--my', y + 'px')
  }
}
function adjustContents(g) {
  if (!g.expanded || !g.places) return
  const places = copy(g.places),
    done = []
  for (let id of g.members.slice().sort((a, b) => places[a].y - places[b].y)) {
    const p = places[id],
      c = getCard(id)
    for (let top of done) {
      const a = places[top.id]
      if (p.x < a.x + width(top) + 32 && p.x + width(c) + 32 > a.x && p.y < a.y + height(top) + 32)
        p.y = a.y + height(top) + 48
    }
    done.push(c)
  }
  sizeUnit(g, places)
}
function spaceForUnits() {
  positions.clear()
  const placed = []
  for (let c of nodes().sort(
    (a, b) => Number(b.id === w.anchor) - Number(a.id === w.anchor) || a.x - b.x || a.y - b.y
  )) {
    let p = coord(c),
      cw = width(c),
      ch = height(c)
    positions.set(c.id, p)
    for (let k = 0; k <= placed.length; k++) {
      let hit = placed.find((n) => {
        let b = pos(n)
        return (
          p.x < b.x + width(n) + 38 &&
          p.x + cw + 38 > b.x &&
          p.y < b.y + height(n) + 38 &&
          p.y + ch + 38 > b.y
        )
      })
      if (!hit) break
      let b = pos(hit)
      if (hit.id === w.anchor) {
        const options = [
          { x: b.x - cw - 78, y: p.y },
          { x: b.x + width(hit) + 78, y: p.y },
          { x: p.x, y: b.y - ch - 64 },
          { x: p.x, y: b.y + height(hit) + 64 }
        ]
        const best = options.sort(
          (a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)
        )[0]
        Object.assign(p, best)
      } else if (Math.abs(c.x - hit.x) < W * 0.67) p.y = b.y + height(hit) + 72
      else p.x = b.x + width(hit) + 110
    }
    placed.push(c)
    position(c)
  }
}
function render(arrange = false) {
  $('#space').innerHTML = ic('folder', 18) + '<span>' + esc(w.name) + '</span>' + ic('down', 14)
  $('#space').title = '切换工作区 · ' + w.name
  tracks.clear()
  cards.innerHTML = nodes()
    .map((c) => (c.members ? groupHTML(c) : cardHTML(c)))
    .join('')
  units().forEach(adjustContents)
  spaceForUnits()
  $('#restore').disabled = !w.previous
  selectUI()
  emptyState()
  for (let k of ['undo', 'redo']) $('[data-act=' + k + ']').disabled = !(k === 'undo' ? undo : redo).length
  $('[data-act=mouse]').classList.toggle('active', !hand)
  $('[data-act=hand]').classList.toggle('active', hand)
  view.style.cursor = hand ? 'grab' : ''
  if (arrange || !cam) {
    if (arrange || !w.hasLayout) layout()
    fit(true)
  } else update()
  route()
  save()
}
function position(c) {
  el(c).style.left = pos(c).x + 'px'
  el(c).style.top = pos(c).y + 'px'
}
// 按有向连接分层，回边仅用于布线，避免环路导致层数无限增长。
function layout() {
  positions.clear()
  const cs = nodes(),
    ind = new Map(cs.map((c) => [c, new Set()])),
    out = new Map(cs.map((c) => [c, new Set()])),
    rank = new Map(cs.map((c) => [c, 0]))
  for (const e of w.e) {
    const a = visibleNode(locate(e.a)?.c),
      b = visibleNode(locate(e.b)?.c)
    if (!a || !b || a === b) continue
    ind.get(b).add(a)
    out.get(a).add(b)
  }
  const rest = new Set(cs),
    columns = []
  while (rest.size) {
    let c = [...rest].find((c) => ![...ind.get(c)].some((x) => rest.has(x))) || [...rest][0]
    rest.delete(c)
    let i = rank.get(c)
    ;(columns[i] ??= []).push(c)
    for (let next of out.get(c)) if (rest.has(next)) rank.set(next, Math.max(rank.get(next), i + 1))
  }
  let isolated = columns[0]?.filter((c) => !ind.get(c).size && !out.get(c).size) || []
  if (isolated.length > 1) {
    columns[0] = columns[0].filter((c) => !isolated.includes(c))
    if (!columns[0].length) columns.shift()
    const rows = Math.max(1, Math.round(Math.sqrt(isolated.length * 0.7)))
    while (isolated.length) columns.push(isolated.splice(0, rows))
  }
  const offsets = (c) =>
    [...ind.get(c)].reduce((a, x) => a + x.y + height(x) / 2, 0) / Math.max(1, ind.get(c).size)
  let cursor = 0
  columns.forEach((col, i) => {
    if (i) col.sort((a, b) => offsets(a) - offsets(b))
    const gap = 76
    let y = -(col.reduce((s, c) => s + height(c) + gap, 0) - gap) / 2
    for (let c of col) {
      c.x = cursor
      c.y = Math.round(y)
      y += height(c) + gap
      position(c)
    }
    cursor += Math.max(...col.map(width)) + 132
  })
  spaceForUnits()
}
function fit(first = false) {
  let b = box(),
    vw = view.clientWidth,
    vh = view.clientHeight,
    mobile = vw < 630
  const loops = units().some((g) => g.expanded)
  let z = Math.max(
    0.06,
    Math.min(
      1.08,
      (vw - (mobile ? 64 : 96)) / (b.r - b.l),
      (vh - (loops ? 198 : mobile ? 115 : 155)) / (b.b - b.t)
    )
  )
  if (first && nodes().length && (mobile || z < 0.72)) {
    const c = nodes()[0],
      p = pos(c)
    z = Math.max(0.08, Math.min(1, (vw - (mobile ? 32 : 80)) / width(c)))
    const top = mobile ? 67 : 84,
      bottom = mobile ? 60 : 85
    const start = vh - height(c) * z > top + bottom ? (vh - height(c) * z) / 2 : top
    cam = {
      x: (mobile || nodes().length === 1 ? (vw - width(c) * z) / 2 : 55) - p.x * z,
      y: start - p.y * z,
      z
    }
    update()
    return
  }
  cam = { x: vw / 2 - ((b.l + b.r) * z) / 2, y: vh / 2 - ((b.t + b.b) * z) / 2, z }
  update()
}
function update() {
  const { x, y, z } = cam
  world.style.transform = `translate(${x}px,${y}px) scale(${z})`
  let size = 22 * z
  while (size < 13) size *= 2
  view.style.backgroundSize = size + 'px ' + size + 'px'
  view.style.backgroundPosition = x + 'px ' + y + 'px'
  $('#zoomText').textContent = Math.round(z * 100) + '%'
  mini()
  clearTimeout(saveTimer)
  saveTimer = setTimeout(save, 170)
}
function mini() {
  let b = box(),
    { x, y, z } = cam,
    u = -x / z,
    v = -y / z,
    r = view.clientWidth / z,
    h = view.clientHeight / z
  const l = Math.min(b.l, u),
    t = Math.min(b.t, v),
    dx = Math.max(b.r, u + r) - l,
    dy = Math.max(b.b, v + h) - t
  let a = Math.min(146 / dx, 80 / dy),
    mx = (150 - dx * a) / 2 - l * a,
    my = (84 - dy * a) / 2 - t * a
  mm = { a, mx, my }
  $('#mini').innerHTML =
    `<g transform="translate(${mx} ${my}) scale(${a})">` +
    nodes()
      .map(
        (c) =>
          `<rect x="${pos(c).x}" y="${pos(c).y}" width="${width(c)}" height="${height(c)}" rx="22" fill="${colors[c.color]}" opacity=".55"/>`
      )
      .join('') +
    `<rect x="${u}" y="${v}" width="${r}" height="${h}" rx="16" fill="#7ca0ff0b" stroke="#829bcc" stroke-width="${1 / a}"/></g>`
}
function zoom(z, x = view.clientWidth / 2, y = view.clientHeight / 2) {
  z = Math.max(0.045, Math.min(z, 2.5))
  cam.x = x - ((x - cam.x) * z) / cam.z
  cam.y = y - ((y - cam.y) * z) / cam.z
  cam.z = z
  update()
}

// 在卡片外沿构造正交寻路网格，折弯、交叉与重叠走线分别计价。
function center(node) {
  const r = node.getBoundingClientRect(),
    o = world.getBoundingClientRect()
  return [
    Math.round((r.left + r.width / 2 - o.left) / cam.z),
    Math.round((r.top + r.height / 2 - o.top) / cam.z)
  ]
}
function clean(pts) {
  let path = []
  for (let p of pts) {
    let a = path.at(-2),
      b = path.at(-1)
    if (b && b[0] === p[0] && b[1] === p[1]) continue
    if (a && ((a[0] === b[0] && p[0] === a[0]) || (a[1] === b[1] && p[1] === a[1]))) path.pop()
    path.push(p)
  }
  return path
}
function rounded(pts) {
  let str = 'M' + pts[0]
  for (let i = 1; i < pts.length - 1; i++) {
    let p = pts[i],
      a = pts[i - 1],
      b = pts[i + 1],
      dx = a[0] - p[0],
      dy = a[1] - p[1],
      ex = b[0] - p[0],
      ey = b[1] - p[1],
      r = Math.min(28, (Math.abs(dx) + Math.abs(dy)) / 2, (Math.abs(ex) + Math.abs(ey)) / 2)
    str +=
      ' L' +
      [p[0] + Math.sign(dx) * r, p[1] + Math.sign(dy) * r] +
      ' Q' +
      p +
      ' ' +
      [p[0] + Math.sign(ex) * r, p[1] + Math.sign(ey) * r]
  }
  return str + ' L' + pts.at(-1)
}
// Search the rectilinear visibility grid. The Manhattan distance is a lower bound
// even when the chosen layout forces extra bends or a detour around another card.
function solve(A, B, obstacles, used, lane, curves, fast = false, limits = null) {
  const start = A[0] + 18,
    end = B[0] - 18,
    mid = Math.round((start + end) / 2) + lane
  let xs = [start, end],
    ys = [A[1], B[1]]
  if (start < end) xs.push(Math.max(start, Math.min(mid, end)))
  for (let [x, y, r, b] of obstacles) {
    xs.push(x - 6, r + 6)
    ys.push(y - 6, b + 6)
    if (!fast) {
      xs.push(x - 20, r + 20)
      ys.push(y - 20, b + 20)
    }
  }
  const sorted = (a, j) =>
    [...new Set(a)].filter((x) => !limits || (x >= limits[j] && x <= limits[j + 2])).sort((a, b) => a - b)
  xs = sorted(xs, 0)
  ys = sorted(ys, 1)
  const width = xs.length,
    total = width * ys.length,
    src = ys.indexOf(A[1]) * width + xs.indexOf(start),
    dest = ys.indexOf(B[1]) * width + xs.indexOf(end)
  const cost = new Float64Array(total * 2).fill(Infinity),
    prev = new Int32Array(total * 2).fill(-1)
  const q = []
  const better = (a, b) => a.f < b.f || (a.f === b.f && a.d > b.d)
  function enqueue(id, d, x, y) {
    const next = { id, d, f: d + Math.abs(x - end) + Math.abs(y - B[1]) }
    let i = q.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!better(next, q[parent])) break
      q[i] = q[parent]
      i = parent
    }
    q[i] = next
  }
  function dequeue() {
    const top = q[0],
      tail = q.pop()
    if (q.length) {
      let i = 0
      while (2 * i + 1 < q.length) {
        let child = 2 * i + 1
        if (child + 1 < q.length && better(q[child + 1], q[child])) child++
        if (!better(q[child], tail)) break
        q[i] = q[child]
        i = child
      }
      q[i] = tail
    }
    return top
  }
  let last = -1
  cost[src * 2] = 0
  enqueue(src * 2, 0, start, A[1])
  // During a drag only the obstacle clearance matters. Avoid spending the frame
  // ranking already separated lanes or sampling nearby curves.
  const steps = [1, -1, width, -width]
  while (q.length) {
    const { id, d } = dequeue()
    if (d > cost[id]) continue
    const i = id >> 1
    if (i === dest) {
      last = id
      break
    }
    const x = xs[i % width],
      y = ys[(i / width) | 0]
    for (let delta of steps) {
      const j = i + delta
      if (j < 0 || j >= total) continue
      const u = xs[j % width],
        v = ys[(j / width) | 0]
      if (x !== u && y !== v) continue
      const dir = +(x === u),
        to = j * 2 + dir
      const l = Math.min(x, u),
        r = Math.max(x, u),
        t = Math.min(y, v),
        b = Math.max(y, v)
      const dist = r - l + b - t
      let score = d + dist + (id % 2 !== dir ? 30 : 0) + (dir && j === dest ? 30 : 0)
      if (dir && end > start) score += Math.abs(mid - x) * dist * 0.002
      if (score >= cost[to]) continue
      let blocked = false
      for (let n = 0; n < obstacles.length; n++) {
        const o = obstacles[n]
        if (l < o[2] && r > o[0] && t < o[3] && b > o[1]) {
          blocked = true
          break
        }
      }
      if (blocked) continue
      if (!fast) {
        for (const [L, T, R, D] of used) {
          if (dir && L === R && Math.abs(L - x) < 10 && b > T && t < D) score += 105
          if (!dir && T === D && Math.abs(T - y) < 8 && r > L && l < R) score += 105
          if (dir && T === D && x > L && x < R && t < T && b >= T) score += 54
          if (!dir && L === R && y > T && y < D && l < L && r >= L) score += 54
        }
        for (const curve of curves) {
          if (curve.r < l || curve.l > r || curve.bottom < t || curve.top > b) continue
          let hits = 0
          for (const pt of curve.points)
            if (pt[0] >= l - 5 && pt[0] <= r + 5 && pt[1] >= t - 5 && pt[1] <= b + 5 && ++hits >= 7) break
          score += Math.min(144, hits * 22)
        }
      }
      if (score < cost[to]) {
        cost[to] = score
        prev[to] = id
        enqueue(to, score, u, v)
      }
    }
  }
  let points = []
  for (let n = last; n >= 0; n = prev[n]) {
    let i = n >> 1
    points.push([xs[i % width], ys[(i / width) | 0]])
  }
  points.reverse()
  if (!points.length) {
    if (fast) return solve(A, B, obstacles, used, lane, curves, false, limits)
    const detour = limits ? limits[3] : Math.max(...obstacles.map((o) => o[3]), A[1], B[1]) + 12
    points = [
      [start, A[1]],
      [start, detour],
      [end, detour],
      [end, B[1]]
    ]
  }
  points = clean([A, ...points, B])
  if (!fast)
    for (let i = 1; i < points.length; i++) {
      let [x, y] = points[i - 1],
        [u, v] = points[i]
      used.push([Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)])
    }
  return points
}
// 在实际端口坐标上采样多条三次曲线，优先采用净空充分且远离已有线束的路径。
function directCurve(A, B, obstacles, paths, fast = false) {
  const [x, y] = A,
    [u, v] = B,
    dx = u - x
  if (dx < 52) return null
  const start = x + 9,
    end = u - 21,
    span = end - start
  let best = null
  for (const [a, b] of fast
    ? [[0.46, 0.46]]
    : [
        [0.46, 0.46],
        [0.68, 0.24],
        [0.24, 0.68],
        [0.68, 0.68],
        [0.32, 0.32]
      ]) {
    const c = start + span * a,
      d = end - span * b,
      N = Math.min(180, Math.ceil((span + Math.abs(y - v)) / 10) + 8)
    let points = [],
      cost = 15 * (Math.abs(0.46 - a) + Math.abs(0.46 - b)),
      blocked = false
    for (let j = 0; j <= N; j++) {
      const t = j / N,
        k = 1 - t,
        px = k * k * k * start + 3 * k * k * t * c + 3 * k * t * t * d + t * t * t * end,
        py = y + (v - y) * t * t * (3 - 2 * t)
      if (
        obstacles.some(
          ([l, top, r, bot]) =>
            px > l &&
            px < r &&
            py > top &&
            py < bot &&
            !((x === r - 14 && y >= top && y <= bot) || (u === l + 14 && v >= top && v <= bot))
        )
      ) {
        blocked = true
        break
      }
      points.push([px, py])
      if (!fast && j > 2 && j < N - 2)
        for (let path of paths) {
          if (px < path.l - 14 || px > path.r + 14) continue
          for (let [p, q] of path.points)
            if (Math.abs(px - p) < 10 && Math.abs(py - q) < 11) {
              cost += 3
              break
            }
        }
    }
    if (!blocked && (!best || cost < best.cost))
      best = {
        cost,
        points,
        l: x,
        r: u,
        top: Math.min(y, v) - 5,
        bottom: Math.max(y, v) + 5,
        d: `M${x} ${y} H${start} C${c} ${y} ${d} ${v} ${end} ${v} H${u}`
      }
  }
  return best
}
function internalLines() {
  let count = 0
  for (let [id, links] of tracks) {
    if (!links.length) continue
    let c = getCard(id),
      node = el(c),
      svg = node.querySelector('.localLinks')
    let col = colors[c.color]
    svg.setAttribute('width', node.clientWidth)
    svg.setAttribute('height', node.clientHeight)
    let r = svg.getBoundingClientRect()
    const anchor = (item) => {
      let b = item.getBoundingClientRect()
      return [(b.left - r.left) / cam.z, (b.top + b.height / 2 - r.top) / cam.z]
    }
    let html = ''
    for (let { i, e, slot } of links) {
      const a = node.querySelector('[data-edit="' + e.a + '"]'),
        b = node.querySelector('[data-turn="' + e.b + '"] .num')
      let [x, y] = anchor(a),
        [u, v] = anchor(b),
        lane = 16 + slot * 10
      let d = rounded([
        [x - 5, y],
        [lane, y],
        [lane, v],
        [u - 6, v]
      ])
      let to = c.turns.indexOf(locate(e.b).t) + 1
      html += `<g><title>${esc(locate(e.a).n.text)} → 第 ${to} 轮</title>
 <path d="${d}" stroke="#1b202a" stroke-width="5" fill="none"/><path class="wire" d="${d}" data-wire="${i}"/><path d="${d}" fill="none" stroke="${col}" stroke-width="1.65" opacity=".93"/>
 <circle cx="${x - 5}" cy="${y}" r="2.7" fill="${col}"/><path d="M${u - 10} ${v - 3.4}l4 3.4-4 3.4" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/></g>`
      count++
    }
    svg.innerHTML = html
  }
  return count
}
function obstacle(node) {
  let r = node.getBoundingClientRect(),
    o = world.getBoundingClientRect()
  return [
    Math.round((r.left - o.left) / cam.z) - 14,
    Math.round((r.top - o.top) / cam.z) - 14,
    Math.round((r.right - o.left) / cam.z) + 14,
    Math.round((r.bottom - o.top) / cam.z) + 14
  ]
}
// Grouped ports retain the underlying note and prompt ids even when collapsed.
function route(fast = false) {
  const obstacles = $$('.card:not(.expanded),.unitbar').map(obstacle),
    used = [],
    counts = new Map(),
    curves = []
  let html = '',
    visible = internalLines()
  $$('.port.live').forEach((e) => e.classList.remove('live'))
  const connections = []
  for (let [i, e] of w.e.entries()) {
    const ac = locate(e.a).c,
      bc = locate(e.b).c
    const ga = owner(ac)
    if (ga && !ga.expanded && ga === owner(bc)) {
      for (let p of [$('[data-out="' + e.a + '"]'), $('[data-in="' + e.b + '"]')])
        p?.classList.add('internal')
      continue
    }
    if (ac === bc) continue
    let a = $('[data-out="' + e.a + '"]'),
      b = $('[data-in="' + e.b + '"]')
    if (!a || !b) continue
    let A = center(a),
      B = center(b)
    connections.push({ i, e, a, b, A, B, ac, bc })
  }
  connections.sort(
    (p, q) =>
      Number(p.B[0] <= p.A[0]) - Number(q.B[0] <= q.A[0]) ||
      p.A[0] - q.A[0] ||
      p.A[1] - q.A[1] ||
      p.B[1] - q.B[1]
  )
  for (let { i, e, a, b, A, B, ac, bc } of connections) {
    let pair = A[0] + '-' + B[0],
      count = counts.get(pair) || 0
    counts.set(pair, count + 1)
    let lane = [-10, 11, -28, 29, 0][count % 5]
    // 同单元的连接只使用成员之间的走线空间，外部节点不会把路径挤出单元。
    let localGroup = owner(ac),
      inner = localGroup && localGroup === owner(bc)
    let blockers = inner ? localGroup.members.map((id) => obstacle(el(getCard(id)))) : obstacles
    const bounds = inner ? obstacle(el(localGroup)) : null
    const limits = bounds ? [bounds[0] + 20, bounds[1] + 94, bounds[2] - 20, bounds[3] - 20] : null
    let curve = directCurve(A, B, blockers, curves, fast),
      d,
      col = colors[ac.color]
    if (curve) {
      d = curve.d
      curves.push(curve)
    } else d = rounded(solve(A, B, blockers, used, lane, curves, fast, limits))
    visible++
    for (let node of [a, b]) {
      node.style.setProperty('--pc', col)
      node.classList.add('live')
    }
    let [bx, by] = B
    html += `<g><title>${esc(ac.name)} → ${esc(bc.name)} · 第 ${bc.turns.indexOf(locate(e.b).t) + 1} 轮</title><path d="${d}" stroke="#11141b" stroke-width="6" fill="none"/><path class="wire" d="${d}" data-wire="${i}"/><path d="${d}" stroke="${col}" fill="none" opacity=".94" stroke-width="2.1"/><path d="M${bx - 20} ${by - 4}l6 4-6 4" stroke="${col}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></g>`
  }
  wires.innerHTML = html

  $('#info').innerHTML =
    `${units().length ? units().length + ' 单元 · ' : ''}<b>${w.cs.length}</b> 会话 · <b>${w.cs.reduce((a, c) => a + c.turns.length, 0)}</b> 轮 · <b>${visible === w.e.length ? visible : visible + '/' + w.e.length}</b> 连线`
  if (pending) markPending()
}
function choose(id) {
  chosen = id
  $$('.card').forEach((node) => node.classList.toggle('selected', node.dataset.card === id))
}
function markPending() {
  const p = $('[data-out="' + pending + '"]')
  if (!p) {
    cancel()
    return
  }
  p.classList.add('picked')
  view.classList.add('linking')
}
function connect(a, b) {
  cancel()
  if (!a || !b) return
  const src = locate(a),
    dst = locate(b)
  if (!src?.n || !dst || dst.t.id !== b) return tell('只能从批注输出连接到轮次输入')

  if (w.e.some((e) => e.a === a && e.b === b)) return tell('这条连线已存在')
  checkpoint()
  w.e.push({ a, b })
  render()
  let g = owner(src.c)
  if (g && !g.expanded && g === owner(dst.c)) tell('已添加内部连线，展开单元查看')
  else tell('已连接 · 保留当前布局')
}
function menuAt(x, y, options, title = '') {
  menu.innerHTML =
    (title ? '<small>' + esc(title) + '</small>' : '') +
    options
      .map(
        ([name, icon, fn, kind = ''], i) =>
          `<button class="${kind}" data-item="${i}">${ic(icon, 16)}<span class="ell">${esc(name)}</span></button>`
      )
      .join('')
  menu.hidden = false
  menu.style.maxWidth = 'min(320px,94vw)'
  menu.style.left = Math.max(5, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px'
  menu.style.top = Math.max(5, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px'
  menu.onclick = (e) => {
    let b = e.target.closest('[data-item]')
    if (!b) return
    menu.hidden = true
    options[+b.dataset.item][2]()
  }
}
function topbar(title) {
  return `<div class="top row"><h3 class="ell">${esc(title)}</h3><div class="spacer"></div><button type="button" class="ico" data-close title="关闭">${ic('x')}</button></div>`
}
function dialogBox(title, body, ok = '', submit = null, other = '') {
  if (modal.open) modal.close()
  modal.innerHTML =
    topbar(title) +
    `<form>${body}${ok ? `<footer>${other}<div class="spacer"></div><button type="button" class="plain" data-close>取消</button><button class="primary">${ok}</button></footer>` : ''}</form>`
  modal.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    let fields = new FormData(e.target)
    for (let [k, v] of fields)
      if (e.target.elements[k].required && !v.trim()) {
        e.target.elements[k].focus()
        return
      }
    modal.close()
    submit?.(Object.fromEntries([...fields].map(([k, v]) => [k, v.trim()])))
  }
  modal.showModal()
  modal.querySelector('input:not([type=hidden]),textarea')?.focus()
}
const field = (label, id, value = '', multi = false, req = true) =>
  `<label for="f${id}">${label}</label>${multi ? `<textarea rows="3" maxlength="1500"` : `<input maxlength="60" value="${esc(value)}"`} id="f${id}" class="field" name="${id}" ${req ? 'required' : ''}>${multi ? esc(value) + '</textarea>' : ''}`
function ask(title, msg, action, fn) {
  dialogBox(title, '<p>' + esc(msg) + '</p>', action, fn)
}
function reveal(c, t) {
  let i = group(t)
  if (!c.show.includes(i)) c.show.push(i)
}
function focusTurn(t) {
  const { c } = locate(t.id)
  expand(owner(c))
  reveal(c, t)
  chosen = c.id
  render()
  let row = $('[data-turn="' + t.id + '"]'),
    [x, y] = center(row),
    z = Math.min(1.08, (view.clientWidth - 44) / width(c))
  cam = { x: view.clientWidth / 2 - x * z, y: view.clientHeight / 2 - y * z, z }
  update()
}
function removeNote(id) {
  let { c, t } = locate(id)
  checkpoint()
  w.e = w.e.filter((e) => e.a !== id)
  w.parked = w.parked.filter((e) => e.a !== id)
  t.notes = t.notes.filter((n) => n.id !== id)
  reveal(c, t)
  render()
}
function noteEditor(id) {
  let { c, t, n } = locate(id)
  dialogBox(
    n ? '编辑批注' : '添加批注',
    `<small>${esc(c.name)} · 第 ${c.turns.indexOf(t) + 1} 轮</small><p>${esc(t.prompt)}</p>` +
      field('批注内容', 'note', n?.text || '', true),
    '保存批注',
    (data) => {
      checkpoint()
      t.read = true
      if (n) n.text = data.note
      else t.notes.push({ text: data.note, id: uid() })
      reveal(c, t)
      render()
      {
        const r = $('[data-turn="' + t.id + '"]')?.getBoundingClientRect()
        if (!r || r.bottom > innerHeight - 60 || r.top < 70) focusTurn(t)
      }
    },
    n ? '<button type="button" class="danger" id="removeNote">删除批注</button>' : ''
  )
  if (n)
    $('#removeNote').onclick = () =>
      ask('删除批注', '这条批注关联的连线也会移除。', '删除', () => removeNote(id))
}
function search() {
  dialogBox(
    '搜索当前工作区',
    '<input class="field" placeholder="会话、提示词或批注" autocomplete="off"><div class="results"></div>'
  )
  const input = modal.querySelector('input')
  input.oninput = () => {
    let q = input.value.trim().toLowerCase()
    $('.results').innerHTML =
      w.cs
        .flatMap((c) =>
          c.turns.map((t, i) => {
            let notes = t.notes.map((n) => n.text),
              str = [c.name, t.prompt, ...notes].join(' ').toLowerCase()
            if (!str.includes(q)) return ''
            return `<button type="button" class="result" data-focus="${t.id}"><small>${esc(c.name)} · 第 ${i + 1} 轮</small>${esc(notes.find((x) => q && x.toLowerCase().includes(q)) || t.prompt)}</button>`
          })
        )
        .join('') || '<p>未找到匹配轮次</p>'
  }
  input.oninput()
}
function edgeList() {
  dialogBox(
    '全部连线',
    `<small>选择一条连线，展开对应轮次并适应画布。</small><div class="results">${
      w.e
        .map((e, i) => {
          let a = locate(e.a),
            b = locate(e.b)
          return `<div class="row"><button type="button" class="result" data-edge="${i}"><small>${esc(a.c.name)} #${a.c.turns.indexOf(a.t) + 1} → ${esc(b.c.name)} #${b.c.turns.indexOf(b.t) + 1}</small>${esc(a.n?.text || a.t.prompt)}</button><button type="button" class="ico" title="断开" data-cut="${i}">${ic('trash')}</button></div>`
        })
        .join('') || '<p>尚无连线</p>'
    }</div>`
  )
}
function cut(i) {
  checkpoint()
  w.e.splice(i, 1)
  render()
  tell('已断开连线，可撤销')
}
function help() {
  dialogBox(
    '使用织网',
    `<p>每个 Orca 工作区都有独立画布。左上角切换画布，「导入项目」会重新读取本机 Orca 的项目和用户提示词。添加卡片也可新建本地草稿。批注、位置、别名与草稿保存在插件私有存储中。</p><p>点击分类展开或收起。蓝色为未读，橙色为未批阅，绿色为已批阅。点击提示词进入对应的 Orca 工作区，点轮次编号可切换已读状态。当前版本的原生聊天需在工作区内选择对应标签页。点击 ＋ 添加批注，点击批注可编辑或删除。</p><p>只有批注可以输出。从批注右侧拖到任意轮次的左侧端口（含本卡片），也可以依次点选两端。连线时保留手排位置。点击自动布局后，撤销布局可单独还原位置和视野。点击线可断开，折叠轮次会暂时隐藏连接。工具栏的链条图标可找回隐藏的线。</p><p>框选组合或按 Shift 拖框选择，Ctrl / ⌘ 点选增减。单元命名后可在外层端口接线，点展开单元可在原画布上编辑成员，拖动单元标题或边框可整体移动，拖动成员标题可独立移动，边框随成员范围自动伸缩。同卡连线显示在左侧轨道。单元菜单可解组。</p><p>点击单元或会话标题旁的图标，可选内置图标或输入自定义 Emoji。拖动标题移动卡片，空白处拖动画布。滚轮或双指缩放。空格拖动平移，F 适应画布，Esc 取消连线，Ctrl Z 撤销。</p>`
  )
}

for (let type of ['pointerover', 'pointerout'])
  view.addEventListener(type, (event) => {
    let wire = event.target.closest('.wire')
    if (!wire) return
    let edge = w.e[wire.dataset.wire]
    if (!edge) return
    for (let e of [
      document.querySelector('[data-edit="' + edge.a + '"]'),
      document.querySelector('.prompt[data-open="' + edge.b + '"]')
    ])
      e?.classList.toggle('trace', type === 'pointerover')
  })
function action(k) {
  switch (k) {
    case 'box':
      if (selecting) stopSelection()
      else {
        selecting = true
        hand = false
        choose('')
        render()
      }
      break
    case 'group':
      editGroup()
      break
    case 'clear':
      stopSelection()
      break

    case 'new':
      addMenu()
      break
    case 'sync':
      refresh()
      break
    case 'hidden':
      hiddenCards()
      break
    case 'hand':
    case 'mouse':
      stopSelection()
      hand = k === 'hand'
      render()
      break
    case 'undo':
      replay(undo, redo)
      break
    case 'redo':
      replay(redo, undo)
      break
    case 'link':
      edgeList()
      break
    case 'help':
      help()
      break
    case 'plus':
      zoom(cam.z * 1.2)
      break
    case 'minus':
      zoom(cam.z / 1.2)
      break
    case 'one':
      zoom(1)
      break
    case 'fit':
      fit()
      break
  }
}
$('#layout').onclick = () => {
  cancel()
  stopSelection()
  checkpoint()
  saveLayout()
  render(true)
  fit()
  w.previous.automatic = JSON.stringify(Object.fromEntries(nodes().map((c) => [c.id, coord(c)])))
  save()
  tell('已自动布局，可用「撤销布局」返回手排位置')
}
$('#restore').onclick = restoreLayout
$('#space').onclick = () => workspaces()
$('#new').onclick = () => addMenu()
$('#search').onclick = search
$('#sync').onclick = () => refresh()
$('#full').onclick = () => fullScreen()
$('#msg').onclick = cancel
document.addEventListener('click', (e) => {
  if (!ready || busy) return
  let b = e.target.closest('button,a,[data-wire]')
  if (!b) return
  const d = b.dataset
  if (selecting && b.closest('.card')) {
    e.preventDefault()
    return
  }
  if (e.detail === 0 && d.out) {
    const active = pending === d.out
    cancel()
    if (!active) {
      pending = d.out
      markPending()
      tell('请选择左侧输入端口 · Esc 取消', true)
    }
    return
  }
  if (e.detail === 0 && d.in && pending) {
    connect(pending, d.in)
    return
  }
  if (d.symbol) {
    $('#femoji').value = ''
    setGlyph(d.symbol)
    return
  }
  if (d.iconfor) {
    cancel()
    chooseGlyph(getCard(d.iconfor))
    return
  }
  if (d.inside) {
    toggleGroup(unit(d.inside))
    return
  }
  if (d.editunit) {
    editGroup(unit(d.editunit))
    return
  }
  if (d.unitmenu) {
    let g = unit(d.unitmenu),
      rect = b.getBoundingClientRect()
    cancel()
    menuAt(rect.left - 135, rect.bottom, [
      [g.expanded ? '收起单元' : '展开单元', 'open', () => toggleGroup(g)],
      ['名称与备注', 'pen', () => editGroup(g)],
      ['解除组合', 'layers', () => separate(g)]
    ])
    return
  }
  if (d.pin) {
    let { t } = locate(d.pin)
    focusTurn(t)
    return
  }
  if (d.close !== undefined) return b.closest('dialog').close()
  if (d.act) {
    if (!['plus', 'minus', 'one', 'fit'].includes(d.act)) cancel()
    action(d.act)
    return
  }
  if (d.filter !== undefined) {
    let c = getCard(b.closest('article').dataset.card),
      s = +d.filter
    checkpoint()
    c.show = c.show.includes(s) ? c.show.filter((v) => v !== s) : [...c.show, s]
    render()
    return
  }
  if (d.focus) {
    b.closest('dialog').close()
    focusTurn(locate(d.focus).t)
    return
  }
  if (d.note || d.edit) {
    cancel()
    noteEditor(d.note || d.edit)
    return
  }
  if (d.read) {
    cancel()
    toggleRead(d.read)
    return
  }
  if (d.open) {
    e.preventDefault()
    cancel()
    conversation(d.open)
    return
  }
  if (d.more) {
    cancel()
    let r = b.getBoundingClientRect()
    cardMenu(getCard(d.more), r.right - 160, r.bottom)
    return
  }
  if (d.wire !== undefined) {
    let i = +d.wire
    menuAt(e.clientX, e.clientY, [
      ['断开连线', 'x', () => cut(i), 'danger'],
      ['查看目标轮次', 'open', () => conversation(w.e[i].b)]
    ])
    return
  }
  if (d.cut !== undefined) {
    modal.close()
    cut(+d.cut)
    edgeList()
    return
  }
  if (d.edge !== undefined) {
    let edge = w.e[d.edge]
    modal.close()
    let g = owner(locate(edge.a).c)
    let target = g && g === owner(locate(edge.b).c) ? g : undefined
    if (target) expand(target)
    for (let id of [edge.a, edge.b]) {
      let { c, t } = locate(id)
      reveal(c, t)
    }
    render()
    fit()
    let j = document.querySelector('[data-wire="' + d.edge + '"]')
    j?.nextElementSibling.animate([{ strokeWidth: 6, stroke: 'white' }, { strokeWidth: 2 }], 1200)
    return
  }
})
document.addEventListener('pointerdown', (e) => {
  if (!menu.contains(e.target)) menu.hidden = true
})
function local(e) {
  let r = view.getBoundingClientRect()
  return [e.clientX - r.left, e.clientY - r.top]
}
function point(e) {
  let [x, y] = local(e)
  return [(x - cam.x) / cam.z, (y - cam.y) / cam.z]
}
function preview(e) {
  let a = $('[data-out="' + pending + '"]')
  if (!a) return
  let [x, y] = center(a),
    [u, v] = point(e),
    draft = $('#draft')
  if (!draft) {
    draft = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    draft.id = 'draft'
    draft.setAttribute('fill', 'none')
    draft.setAttribute('stroke', '#b4d5ff')
    draft.setAttribute('stroke-width', '2')
    draft.setAttribute('stroke-dasharray', '6 4')
    wires.append(draft)
  }
  let bend = Math.max(45, Math.abs(u - x) * 0.47)
  draft.setAttribute('d', `M${x} ${y} C${x + bend} ${y} ${u - bend} ${v} ${u} ${v}`)
}
let spaceKey = false,
  touches = new Map(),
  pinch = null
view.addEventListener('pointerdown', (e) => {
  if (!ready || busy || e.target.closest('#status')) return
  const t = e.target
  if (t.closest('.hud,#msg,#empty') || e.button === 2) return
  if (e.pointerType === 'touch') {
    touches.set(e.pointerId, local(e))
    if (touches.size === 2) {
      let [[x, y], [u, v]] = [...touches.values()]
      cancel()
      pinch = { x: (x + u) / 2, y: (y + v) / 2, d: Math.hypot(u - x, v - y) || 1 }
      return
    }
  }
  let [x, y] = local(e),
    article = t.closest('article'),
    out = t.closest('[data-out]'),
    input = t.closest('[data-in]')
  if (!pending && !spaceKey && e.button === 0 && (selecting || e.shiftKey || e.ctrlKey || e.metaKey)) {
    let add = e.ctrlKey || e.metaKey || e.shiftKey
    selecting = true
    hand = false
    choose('')
    if (article) {
      let c = getCard(article.dataset.card)
      if (c.members || owner(c)) {
        tell('暂不支持嵌套单元')
        return
      }
      if (picks.has(c.id)) picks.delete(c.id)
      else picks.add(c.id)
      selectUI()
      return
    }
    drag = { type: 'select', x, y, start: point(e), base: add ? [...picks] : [] }
    view.setPointerCapture(e.pointerId)
    e.preventDefault()
    selectUI()
    return
  }
  if (input && pending) {
    connect(pending, input.dataset.in)
    return
  }
  if (out) {
    let id = out.dataset.out,
      was = pending
    cancel()
    if (was === id) return
    pending = id
    markPending()
    drag = { type: 'wire', x, y }
    tell('点选目标轮次的左侧端口（含本卡片） · Esc 取消', true)
  } else if (t.closest('button,a,[data-wire]')) return
  else if (article && !hand && !spaceKey && e.button !== 1) {
    const c = getCard(article.dataset.card),
      parent = owner(c)
    choose(c.id)
    if (!t.closest('.head') && !c.members) return
    const root = parent || c
    drag = {
      type: 'move',
      c,
      root,
      parent,
      x,
      y,
      origin: coord(pos(root)),
      changed: false,
      title: !!(c.members && t.closest('.name')),
      places: parent ? memberPositions(parent) : null,
      pointer: e.pointerId
    }
  } else {
    if (!pending) choose('')
    drag = { type: 'pan', x, y, ox: cam.x, oy: cam.y }
    view.style.cursor = 'grabbing'
  }
  view.setPointerCapture(e.pointerId)
  e.preventDefault()
})
view.addEventListener('pointermove', (e) => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, local(e))
  if (pinch && touches.size === 2) {
    let [[x, y], [u, v]] = [...touches.values()],
      a = (x + u) / 2,
      b = (y + v) / 2,
      d = Math.hypot(u - x, v - y) || 1
    cam.x += a - pinch.x
    cam.y += b - pinch.y
    zoom((cam.z * d) / pinch.d, a, b)
    pinch = { x: a, y: b, d }
    return
  }
  if (!drag) {
    if (pending && e.pointerType === 'mouse') preview(e)
    return
  }
  let [x, y] = local(e),
    dx = x - drag.x,
    dy = y - drag.y
  if (drag.type === 'select') {
    let [a, b] = drag.start,
      [u, v] = point(e)
    let l = Math.min(a, u),
      t = Math.min(b, v),
      right = Math.max(a, u),
      bottom = Math.max(b, v)
    const rect = $('#selectRect')
    rect.hidden = false
    Object.assign(rect.style, {
      left: Math.min(x, drag.x) + 'px',
      top: Math.min(y, drag.y) + 'px',
      width: Math.abs(dx) + 'px',
      height: Math.abs(dy) + 'px'
    })
    picks = new Set(drag.base)
    for (let c of nodes())
      if (
        !c.members &&
        pos(c).x < right &&
        pos(c).x + width(c) > l &&
        pos(c).y < bottom &&
        pos(c).y + height(c) > t
      )
        picks.add(c.id)
    selectUI()
    return
  }
  if (drag.type === 'wire') {
    if (Math.hypot(dx, dy) > 4) preview(e)
  }
  if (drag.type === 'pan') {
    cam.x = drag.ox + dx
    cam.y = drag.oy + dy
    update()
  }
  if (drag.type === 'move' && drag.pointer === e.pointerId && (drag.changed || Math.hypot(dx, dy) > 3))
    moveItem(drag, dx, dy)
})
function moveItem(d, dx, dy) {
  if (!d.changed) {
    d.previousRedo = redo
    checkpoint()
    d.changed = true
    w.anchor = d.root.id
    view.classList.add('dragging')
    el(d.c).classList.add('dragging')
  }
  let x = Math.round(dx / cam.z),
    y = Math.round(dy / cam.z)
  if (d.parent) {
    let id = d.c.id,
      base = d.places[id]
    let next = { ...d.places, [id]: { x: base.x + x, y: base.y + y } }
    sizeUnit(d.parent, next, d.origin)
  } else {
    d.c.x = d.origin.x + x
    d.c.y = d.origin.y + y
  }
  spaceForUnits()
  route(true)
  mini()
}
function finishMember(d) {
  const g = d.parent,
    places = memberPositions(g),
    id = d.c.id,
    p = places[id]
  const others = g.members.filter((k) => k !== id).map(getCard)
  const hits = (q) =>
    others.some((c) => {
      const a = places[c.id]
      return (
        q.x < a.x + width(c) + 32 &&
        q.x + width(d.c) + 32 > a.x &&
        q.y < a.y + height(c) + 32 &&
        q.y + height(d.c) + 32 > a.y
      )
    })
  if (!hits(p)) return
  let candidates = []
  for (let c of others) {
    let q = places[c.id]
    candidates.push(
      { x: q.x - width(d.c) - 48, y: p.y },
      { x: q.x + width(c) + 48, y: p.y },
      { x: p.x, y: q.y - height(d.c) - 48 },
      { x: p.x, y: q.y + height(c) + 48 }
    )
  }
  let free = candidates
    .filter((q) => !hits(q))
    .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))
  if (free.length) {
    places[id] = free[0]
    sizeUnit(g, places, coord(g))
  }
}
function end(e) {
  touches.delete(e.pointerId)
  if (touches.size < 2) pinch = null
  if (!drag) return
  let d = drag
  drag = null
  let [x, y] = local(e)
  view.style.cursor = hand ? 'grab' : ''
  if (d.type === 'select') {
    $('#selectRect').hidden = true
    selectUI()
    return
  }
  if (d.type === 'move') {
    if (e.type === 'pointercancel') {
      drag = d
      cancel()
      return
    }
    if (d.changed || Math.hypot(x - d.x, y - d.y) > 3) {
      moveItem(d, x - d.x, y - d.y)
      if (d.parent) finishMember(d)
      view.classList.remove('dragging')
      render()
    } else if (d.title) toggleGroup(d.c)
    return
  }
  if (d.type === 'wire') {
    let b = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-in]')
    if (b) connect(pending, b.dataset.in)
    else if (Math.hypot(x - d.x, y - d.y) > 9) cancel()
  } else if (pending && Math.hypot(x - d.x, y - d.y) < 4) cancel()
  save()
}
window.addEventListener('pointerup', end)
window.addEventListener('pointercancel', end)
view.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (ready && !busy && !drag) zoom(cam.z * Math.exp(-e.deltaY * 0.0014), ...local(e))
  },
  { passive: false }
)
$('#map').onclick = (e) => {
  let r = $('#mini').getBoundingClientRect(),
    { a, mx, my } = mm
  cam.x = view.clientWidth / 2 - ((((e.clientX - r.left) * 150) / r.width - mx) / a) * cam.z
  cam.y = view.clientHeight / 2 - ((((e.clientY - r.top) * 84) / r.height - my) / a) * cam.z
  update()
}
window.addEventListener('keydown', (e) => {
  if (!ready || busy) return
  if (modal.open) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') modal.querySelector('form')?.requestSubmit()
    return
  }
  let k = e.key.toLowerCase()
  if (k === 'escape') {
    cancel()
    stopSelection()
    choose('')
    return
  }
  if ((e.ctrlKey || e.metaKey) && k === 'g' && picks.size >= 2) {
    e.preventDefault()
    editGroup()
    return
  }
  if (k === ' ' && e.target.tagName !== 'BUTTON') {
    spaceKey = true
    e.preventDefault()
    return
  }
  if ((e.ctrlKey || e.metaKey) && k === 'z') {
    e.preventDefault()
    action(e.shiftKey ? 'redo' : 'undo')
    return
  }
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (k === '/') {
    e.preventDefault()
    search()
  } else if (k === 'f') fit()
  else if (k === 'v' || k === 'h') action(k === 'v' ? 'mouse' : 'hand')
})
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') spaceKey = false
})
window.addEventListener('blur', () => {
  spaceKey = false
  touches.clear()
  pinch = null
})
window.addEventListener('pagehide', () => save())
window.addEventListener('resize', () => resizeBoard())
for (let d of [modal])
  d.addEventListener('click', (e) => {
    if (e.target === d) {
      let r = d.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close()
    }
  })
