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
  calendar:
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 14h2m3 0h1m3 0h1M7 17h2m3 0h1',
  subtask: 'M5 4v8a3 3 0 0 0 3 3h3m5-5v10m-5-5h10',
  palette:
    'M12 3a9 9 0 1 0 0 18c2.6 0 3.4-1.6 2.2-3.4-.8-1.3-.1-2.6 1.6-2.6H18a4 4 0 0 0 4-4c0-4-4.8-8-10-8ZM7 13a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0ZM9 8.5a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0ZM13.8 7a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0ZM18 10a.7.7 0 1 1-1.4 0 .7.7 0 1 1 1.4 0Z',
  moon: 'M20.5 14.5A9 9 0 0 1 9.5 3.5a9 9 0 1 0 11 11Z',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  chip: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',

  tasks: 'm3 6 2 2 4-5M12 6h9M3 15l2 2 4-5M12 15h9',
  up: 'm6 15 6-6 6 6',
  closedEye: 'M2.5 9Q12 19 21.5 9M5.8 11.8 3.5 15M12 14v4M18.2 11.8l2.3 3.2',
  eyeOff: 'M3 3l18 18M10 5c5-1 9 2 12 7l-2.5 3M6 6c-2 1.5-3.1 3.4-4 6 4 6 9 8 15 5M10 10a3 3 0 0 0 4 4',
  detach: 'M13 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h7M10 12h11m-4-4 4 4-4 4',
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
$('#full').innerHTML = ic('expand') + '<span class="optional">打开画布</span>'
$('#full').hidden = true
$('#search').innerHTML = ic('search') + '<span>搜索会话与批注</span><span class="spacer"></span><kbd>/</kbd>'
$('#tip').innerHTML = ic('check', 15) + '确认批注可输出　·　闭眼忽略整轮　·　拖动标题加入单元'
const colors = Array.from({ length: 8 }, (_, i) => 'var(--node-' + i + ')'),
  symbols = ['layers', 'pen', 'db', 'code'],
  labels = ['未读', '未批注', '已批注']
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
const canOutput = (t, n) => !!n?.approved && !t.ignored
function activeEdge(e) {
  const src = locate(e.a)
  return !!src && canOutput(src.t, src.n)
}
let selecting = false,
  picks = new Set()
// 成员只记录一条父关系。自动布局使用根节点，显示、接线和筛选使用当前可见节点。
const units = () => (w.units ??= []),
  unit = (id) => units().find((g) => g.id === id),
  getCard = (id) => w.cs.find((c) => c.id === id) || unit(id),
  owner = (c) => units().find((g) => g.members.includes(c?.id)),
  nodes = () => [...w.cs, ...units()].filter((c) => !owner(c)),
  children = (g) => (g ? g.members.map(getCard) : nodes()),
  leaves = (g) => (g.members ? children(g).flatMap(leaves) : [g])
function lineage(c) {
  const parents = []
  for (let g = owner(c); g; g = owner(g)) parents.unshift(g)
  return parents
}
const rootOf = (c) => lineage(c)[0] || c
const visibleNode = (c) => lineage(c).find((g) => !g.expanded) || c
const levelOf = (c) => lineage(c).length
function collapse(g) {
  if (!g?.members) return
  g.expanded = false
  for (const child of children(g)) collapse(child)
}
function expand(g) {
  if (g) g.expanded = true
}
function openParents(c) {
  lineage(c).forEach(expand)
}
// 单元指令只写本次明确操作的字段，传给所有后代（含未渲染的子树）。
// 展开 / 收起本身不执行同步，成员之后的局部操作因此可以独立保留。
function applyView(node, patch, recursive = true) {
  if (!patch) return
  const show = node.show ?? [0, 1, 2]
  node.show = [0, 1, 2].filter((k) => patch[k] ?? show.includes(k))
  if (patch.hideIgnored !== undefined) node.hideIgnored = patch.hideIgnored
  if (!node.members) return
  node.controls = { ...node.controls, ...patch }
  if (recursive) for (const child of children(node)) applyView(child, patch)
}
function changeView(node, patch) {
  cancel()
  checkpoint()
  applyView(node, patch)
  render()
  if (node.members) tell('已应用到「' + node.name + '」及其全部下级')
}
function unitColor(members, parent) {
  const taken = new Set([...members, parent].filter(Boolean).map((n) => n.color))
  const pool = [4, 5, 6, 7, 3, 2, 1, 0]
  return (
    pool.find((i) => !taken.has(i) && !units().some((g) => g.color === i)) ??
    pool.find((i) => !taken.has(i)) ??
    4
  )
}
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
function toggleGroup(g) {
  cancel()
  stopSelection()
  checkpoint()
  chosen = g.id
  let opening = !g.expanded
  if (opening) expand(g)
  else collapse(g)
  let before = el(g).getBoundingClientRect()
  render()
  let r = el(g).getBoundingClientRect(),
    area = view.getBoundingClientRect()
  if (opening && (r.width > area.width - 36 || r.height > area.height - 148)) {
    cam.z = Math.max(0.065, Math.min(cam.z, (area.width - 36) / width(g), (area.height - 148) / height(g)))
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
  bar.innerHTML = `<span>${picks.size ? '已选 ' + picks.size + ' 项' : '同层框选卡片或单元'}</span><button class="primary" data-act="group" ${picks.size < 2 ? 'disabled' : ''}>${ic('bundle', 15)}组合</button>${btn('x', '取消框选', 'clear')}`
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
  const members = g ? children(g) : [...picks].map(getCard).filter(Boolean)
  if (!g && members.length < 2) return tell('请先选择至少两张卡片或单元')
  const parent = g ? owner(g) : owner(members[0])
  if (!g && members.some((c) => owner(c) !== parent)) return tell('只能组合同一层级内的项目')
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
        const places = parent
          ? memberPositions(parent)
          : Object.fromEntries(members.map((c) => [c.id, coord(pos(c))]))
        const x = Math.min(...members.map((c) => places[c.id].x)),
          y = Math.min(...members.map((c) => places[c.id].y))
        const ids = members.map((c) => c.id)
        g = {
          id: uid(),
          name: data.title,
          memo: data.memo,
          color: unitColor(members, parent),
          members: ids,
          show: [0, 1, 2],
          hideIgnored: false,
          x,
          y
        }
        for (const c of members) collapse(c)
        if (parent) {
          const at = parent.members.findIndex((id) => ids.includes(id))
          applyView(g, parent.controls, false)
          parent.members = parent.members.filter((id) => !ids.includes(id))
          parent.members.splice(at, 0, g.id)
          parent.places = places
          for (const id of ids) delete places[id]
          places[g.id] = { x, y }
        }
        units().push(g)
      }
      g.icon = data.glyph
      stopSelection()
      chosen = g.id
      w.anchor = rootOf(g).id
      render()
      ensureInView(g)
      tell('收起时汇总端口，展开后保留各成员的显示设置')
    }
  )
}
function ensureInView(c) {
  const r = el(c)?.getBoundingClientRect()
  if (!r || r.left < 0 || r.right > innerWidth || r.top < view.offsetTop || r.bottom > innerHeight) fit()
}
function separate(g) {
  checkpoint()
  stopSelection()
  chosen = ''
  const parent = owner(g),
    members = children(g),
    outer = parent ? memberPositions(parent) : null
  const origin = parent ? outer[g.id] : pos(g),
    offset = g.expanded ? memberPositions(g) : g.places
  if (parent) {
    parent.members.splice(parent.members.indexOf(g.id), 1, ...g.members)
    parent.places = outer
    delete outer[g.id]
  }
  for (const [i, c] of members.entries()) {
    const local = offset?.[c.id] || { x: (i % 2) * (W + 92), y: Math.floor(i / 2) * 360 }
    const p = { x: origin.x + local.x, y: origin.y + local.y }
    if (parent) outer[c.id] = p
    else Object.assign(c, p)
  }
  w.units = units().filter((x) => x !== g)
  w.anchor = rootOf(members[0]).id
  render()
  fit()
  save()
  tell('已解除这一层组合，下级单元保留')
}
const grip =
  '<svg class="grip" width="11" height="20" viewBox="0 0 11 20" fill="currentColor" aria-hidden="true">' +
  [4, 10, 16]
    .map((y) => '<circle cx="2.5" cy="' + y + '" r="1.4"/><circle cx="8.5" cy="' + y + '" r="1.4"/>')
    .join('') +
  '</svg>'
const bundles = new Map(),
  endpoints = new Map()
function sections(node) {
  node.show ??= [0, 1, 2]
  node.hideIgnored ??= false
  const all = leaves(node).flatMap((c) => c.turns.map((t, i) => ({ t, i, c, status: group(t) })))
  const allowed = all.filter((row) => !node.hideIgnored || !row.t.ignored)
  const visible = allowed.filter((row) => node.show.includes(row.status))
  const byType = labels.map((_, k) => allowed.filter((row) => row.status === k))
  const folded = byType.map((rows, k) => (node.show.includes(k) ? [] : rows))
  return { visible, byType, folded, hidden: all.length - allowed.length }
}
function filters(node, parts) {
  return (
    '<div class="group">' +
    labels
      .map((label, k) => {
        const count = parts.byType[k].length,
          on = !!count && node.show.includes(k)
        return `<button class="tab s${k} ${on ? 'on' : ''}" data-filter="${k}" aria-pressed="${on}" ${count ? '' : 'disabled'} title="${on ? '汇总' : '展开'}${label}轮次${node.members ? ' · 同步全部下级' : ''}"><i class="dot"></i>${label} <b>${count}</b></button>`
      })
      .join('') +
    '</div>'
  )
}
function outputRows(rows) {
  return rows.flatMap(({ c, t, i }) => t.notes.filter((n) => canOutput(t, n)).map((n) => ({ c, t, i, n })))
}
function bundlePort(node, k, ids, out) {
  if (!ids.length) return ''
  const kind = out ? 'out' : 'in',
    key = node.id + '-' + k + '-' + kind
  const label = labels[k] + ' · ' + ids.length + ' 个' + (out ? '批注输出' : '轮次输入')
  bundles.set(key, ids)
  const diameter = Math.min(24, 10 + Math.log2(ids.length) * 3.8)
  return `<button class="port ${kind} aggregate" data-bundle="${key}" data-count="${ids.length}" style="--diameter:${diameter.toFixed(2)}px" title="${label}，点击选择" aria-label="${label}"></button>`
}
function summaries(node, parts) {
  return parts.folded
    .map((rows, k) => {
      if (!rows.length) return ''
      const inputs = rows.map((r) => r.t.id),
        outputs = outputRows(rows).map((r) => r.n.id)
      return `<div class="summary s${k}" data-summary="${k}">
     ${bundlePort(node, k, inputs, false)}
     <button class="summaryMain" data-unfold="${k}" title="展开${labels[k]}轮次${node.members ? ' · 同步全部下级' : ''}">
      ${ic('down', 13)}<i class="dot"></i>${labels[k]}<span class="spacer"></span>
      <span class="count">${inputs.length} 入</span><span class="count">${outputs.length} 出</span>
     </button>${bundlePort(node, k, outputs, true)}</div>`
    })
    .join('')
}
function hiddenNote(node, parts) {
  return parts.hidden
    ? `<button class="hiddenNote" data-unhide="${node.id}" title="显示忽略轮次">${ic('eye', 14)} 已隐藏 ${parts.hidden} 个忽略轮次</button>`
    : ''
}
function detachButton(c) {
  return owner(c)
    ? `<button class="ico detach" data-detach="${c.id}" aria-label="脱离单元" title="移到上一层，保留连线">${ic('detach', 17)}</button>`
    : ''
}
function nodeHTML(node) {
  return node.members ? groupHTML(node) : cardHTML(node)
}
function groupHTML(g) {
  g.color ??= 3
  const all = leaves(g)
  const internal = w.e.filter(
    (e) => activeEdge(e) && all.includes(locate(e.a).c) && all.includes(locate(e.b).c)
  ).length
  const desc = children(g).filter((c) => c.members).length
  const stats =
    (desc ? desc + ' 子单元 · ' : '') +
    all.length +
    ' 会话' +
    (internal ? ' · ' + internal + ' 条内部连线' : '')
  const header = `<div class="head row ${g.expanded ? 'unitbar' : ''}" title="拖动整个单元">${grip}${iconButton(g)}
   <div style="min-width:0;flex:1"><div class="name ell">${esc(g.name)}</div>
    <div class="sub" title="${esc(g.memo || '工作单元')}">${stats}${g.expanded && g.memo ? '　·　' + esc(g.memo) : ''}</div></div>
   ${g.expanded ? `<button data-inside="${g.id}" class="fold">${ic('down', 15)}收起</button>` : ''}
   ${detachButton(g)}<button class="ico" data-unitmenu="${g.id}" aria-label="单元操作" title="单元操作">${ic('more', 19)}</button></div>`
  const start = `<article data-card="${g.id}" class="card unit ${g.expanded ? 'expanded' : ''} ${chosen === g.id ? 'selected' : ''}" id="c${g.id}" style="--accent:${colors[g.color]};left:${g.x}px;top:${g.y}px">`
  if (g.expanded) {
    return (
      start + header + '<div class="members free">' + children(g).map(nodeHTML).join('') + '</div></article>'
    )
  }
  const parts = sections(g)
  const rows = all
    .map((c) => {
      const turns = parts.visible.filter((row) => row.c === c)
      if (!turns.length) return ''
      const outputs = outputRows(turns)
      let html = `<div class="unitlabel" style="--tint:${colors[c.color]}"><i></i><span class="ell">${esc(c.name)}</span><span class="spacer"></span><small>${turns.length} 入 · ${outputs.length} 出</small></div>`
      for (const { t, i, status } of turns) {
        const number = String(i + 1).padStart(2, '0')
        const notes = t.notes
          .filter((n) => canOutput(t, n))
          .map(
            (n) =>
              `<div><button class="ell s2" data-pin="${n.id}" title="${esc(n.text)}"><span class="mono">${number}</span>${esc(n.text)}</button>${port(n.id, true, '第 ' + number + ' 轮批注输出')}</div>`
          )
          .join('')
        html += `<div class="pinrow${t.ignored ? ' ignored' : ''}">
       <div>${port(t.id, false, '第 ' + number + ' 轮输入')}<button class="ell s${status}" data-pin="${t.id}" title="${esc(t.prompt)}"><span class="mono">${number}</span>${esc(t.prompt)}</button></div>
       <div class="pinOutputs">${notes}</div></div>`
      }
      return html
    })
    .join('')
  return (
    start +
    header +
    (g.memo ? '<div class="unitmemo">' + esc(g.memo) + '</div>' : '') +
    filters(g, parts) +
    summaries(g, parts) +
    (rows ? '<div class="pinhead"><span>IN · 轮次</span><span>批注 · OUT</span></div>' + rows : '') +
    hiddenNote(g, parts) +
    `<div class="unitfoot"><button data-inside="${g.id}">${ic('open', 16)}展开单元</button><button data-editunit="${g.id}">${ic('pen', 14)}编辑单元</button></div></article>`
  )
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
function checkpoint(space = w) {
  let stack = undo
  if (space === w) {
    w.cam = cam
    redo = []
  } else {
    const history = histories.get(space.id)
    stack = history.undo
    history.redo = []
  }
  stack.push(copy(space))
  if (stack.length > 50) stack.shift()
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
  if (navigating?.done) queueMicrotask(finishNavigation)
  $('#dropHint').hidden = true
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
function trackPlan(c, parts) {
  const indices = new Map(),
    pairs = new Map(),
    used = []
  let row = 0
  // 折叠后共享一条物理行，连接的逻辑目标仍是原始批注和轮次。
  for (const rows of parts.folded) {
    if (!rows.length) continue
    for (const { t } of rows) {
      indices.set(t.id, row)
      for (const n of t.notes) if (canOutput(t, n)) indices.set(n.id, row)
    }
    row++
  }
  for (const { t } of parts.visible) {
    indices.set(t.id, row++)
    for (const n of t.notes) {
      if (canOutput(t, n)) indices.set(n.id, row)
      row++
    }
  }
  w.e.forEach((e, i) => {
    if (!indices.has(e.a) || !indices.has(e.b)) return
    const a = indices.get(e.a),
      b = indices.get(e.b),
      key = a + '-' + b
    if (!pairs.has(key)) pairs.set(key, { i, e, indices: [], lo: Math.min(a, b), hi: Math.max(a, b) })
    pairs.get(key).indices.push(i)
  })
  const links = [...pairs.values()].sort((a, b) => a.lo - b.lo || b.hi - a.hi)
  for (const l of links) {
    let slot = used.findIndex((end) => end < l.lo)
    if (slot === -1) slot = used.length
    used[slot] = l.hi
    l.slot = slot
  }
  tracks.set(c.id, links)
  return used.length ? 14 + used.length * 10 : 0
}
function noteHTML(t, n, withPort = true) {
  const enabled = canOutput(t, n),
    approve = enabled ? '关闭输出并暂存连线' : '确认批注并开启输出'
  const ignore = t.ignored ? '恢复此轮' : '忽略整个轮次'
  return `<div class="note"><button class="notebox" data-edit="${n.id}" title="编辑批注">${ic('note', 14)}<span>${esc(n.text)}</span></button>
 <div class="decisions">
 <button data-approve="${n.id}" aria-label="${approve}" title="${approve}" aria-pressed="${enabled}">${ic('check', 16)}</button>
 <button data-ignore="${n.id}" aria-label="${ignore}" title="${ignore}" aria-pressed="${!!t.ignored}">${ic('x', 14)}</button>
 </div>${enabled && withPort ? port(n.id, true, '批注输出') : ''}</div>`
}
function ignoreButton(t) {
  const label = t.ignored ? '恢复此轮' : '忽略此轮'
  return `<button class="ignoreTurn" data-ignore-turn="${t.id}" title="${label}" aria-label="${label}" aria-pressed="${!!t.ignored}">${ic(t.ignored ? 'eye' : 'closedEye', 17)}</button>`
}
function reviewNote(id, ignore) {
  const { t, n } = locate(id)
  checkpoint()
  if (ignore) t.ignored = !t.ignored
  else {
    n.approved = !canOutput(t, n)
    t.ignored = false
  }
  render()
  if (ignore) tell(t.ignored ? '已忽略整轮 · 点击睁眼图标可恢复' : '已恢复此轮')
  else if (!n.approved && w.e.some((e) => e.a === id)) tell('已暂停输出，重新确认可恢复连线')
}
function cardHTML(c) {
  const parts = sections(c),
    extra = trackPlan(c, parts)
  const native = c.source === 'chat'
  const content = parts.visible
    .map(({ t, i, status: s }) => {
      const action = s === 2 ? '已批注' : s ? '标为未读' : '标为已读'
      const numberTitle = native
        ? '在原聊天定位第 ' + (i + 1) + ' 轮' + (s === 2 ? '' : ' · Alt + 点击' + action)
        : action
      return `<div class="turn s${s}${t.ignored ? ' ignored' : ''}" data-turn="${t.id}"><div class="question">
 ${port(t.id, false, '第 ' + (i + 1) + ' 轮输入')}
 <button class="num mono" data-read="${t.id}" title="${labels[s]} · ${numberTitle}" aria-label="第 ${i + 1} 轮 · ${labels[s]} · ${native ? '定位原聊天' : action}" ${s === 2 && !native ? 'disabled' : ''}>${String(i + 1).padStart(2, '0')}</button>
 <a class="prompt" data-open="${t.id}" href="#${t.id}" title="在 Orca 打开 ${esc(w.name)} · 第 ${i + 1} 轮&#10;${esc(t.prompt)}">${esc(t.prompt)}</a>
 ${s ? `<button class="addnote" data-note="${t.id}" title="添加批注" aria-label="添加批注">${ic('plus', 15)}</button>` : `<button class="open" data-open="${t.id}" title="在 Orca 工作区阅读此轮" aria-label="在 Orca 工作区阅读此轮">${ic('open', 16)}</button>`}
 ${ignoreButton(t)}
 </div>
 ${t.notes.map((n) => noteHTML(t, n)).join('')}</div>`
    })
    .join('')
  return `<article class="card${extra ? ' hasLoops' : ''}${chosen === c.id ? ' selected' : ''}" id="c${c.id}" data-card="${c.id}" style="--extra:${extra}px;--accent:${colors[c.color]};left:${c.x}px;top:${c.y}px">
 <div class="head row">${owner(c) ? grip : ''}${iconButton(c)}
 <div style="min-width:0;flex:1"><div class="name ell" title="${esc(c.name)}">${esc(c.name)}</div><div class="sub">${esc(c.model)}<i></i>${c.turns.length} 轮对话${c.local ? '' : c.limited ? '<i></i>近期' : c.live ? '<i></i><span class="liveSession">已打开</span>' : '<i></i>历史'}</div></div>
 ${detachButton(c)}
 <button class="ico" data-more="${c.id}" title="会话操作">${ic('more', 19)}</button></div>
 ${filters(c, parts)}${summaries(c, parts)}${content}${hiddenNote(c, parts)}
 ${extra ? '<svg class="localLinks"></svg>' : ''}</article>`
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
function sizeUnit(g, places, remember = false) {
  const frame = el(g)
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
  frame.style.width = r - l + 2 * pad.x + 'px'
  frame.style.height = b - t + pad.top + pad.bottom + 'px'
  if (remember) g.places = {}
  for (let id of g.members) {
    let node = el(getCard(id)),
      p = places[id]
    const x = p.x - deltaX,
      y = p.y - deltaY
    if (remember) g.places[id] = { x, y }
    node.style.setProperty('--mx', x + 'px')
    node.style.setProperty('--my', y + 'px')
  }
  return { x: deltaX, y: deltaY }
}
function nearestSlot(c, p, list, places, gap = 60) {
  const fits = (q) =>
    list.every((other) => {
      const a = places[other.id]
      return (
        q.x >= a.x + width(other) + gap ||
        q.x + width(c) + gap <= a.x ||
        q.y >= a.y + height(other) + gap ||
        q.y + height(c) + gap <= a.y
      )
    })
  if (fits(p)) return p
  const candidates = []
  for (const other of list) {
    const a = places[other.id]
    candidates.push(
      { x: a.x + width(other) + gap + 12, y: p.y },
      { x: a.x - width(c) - gap - 12, y: p.y },
      { x: p.x, y: a.y + height(other) + gap + 12 },
      { x: p.x, y: a.y - height(c) - gap - 12 }
    )
  }
  const dist = (q) => Math.hypot(q.x - p.x, q.y - p.y)
  return candidates.filter(fits).sort((a, b) => dist(a) - dist(b))[0]
}
function adjustContents(g) {
  if (!g.members || !g.expanded) return
  const members = children(g)
  // 子单元先测量，再向外逐层扩大边界。临时避让不覆盖原手排坐标。
  members.forEach(adjustContents)
  const columns = view.clientWidth < 640 ? 1 : Math.ceil(Math.sqrt(members.length))
  const places = {},
    done = []
  let x = 0,
    y = 0,
    h = 0
  for (const [i, c] of members.entries()) {
    if (i % columns === 0) {
      if (i) y += h + 72
      x = 0
      h = 0
    }
    const p = g.places?.[c.id] || { x, y }
    places[c.id] = nearestSlot(c, p, done, places)
    x += width(c) + 100
    h = Math.max(h, height(c))
    done.push(c)
  }
  sizeUnit(g, places)
}
function originOf(c) {
  const r = el(c).getBoundingClientRect(),
    o = world.getBoundingClientRect()
  return { x: (r.left - o.left) / cam.z, y: (r.top - o.top) / cam.z }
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
  if (!editor) {
    renderReview()
    save()
    return
  }
  tracks.clear()
  bundles.clear()
  endpoints.clear()
  cards.innerHTML = nodes().map(nodeHTML).join('')
  if (navigating) showNavigation()
  for (const button of $$('.card .port')) {
    const ids = button.dataset.bundle
      ? bundles.get(button.dataset.bundle)
      : [button.dataset.out || button.dataset.in]
    for (const id of ids) endpoints.set(id, button)
  }
  for (const root of nodes()) adjustContents(root)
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
  for (const e of w.e.filter(activeEdge)) {
    const a = rootOf(locate(e.a)?.c),
      b = rootOf(locate(e.b)?.c)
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
  view.style.setProperty('--grid-step', size + 'px')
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
    `<rect x="${u}" y="${v}" width="${r}" height="${h}" rx="16" fill="var(--tab-tint)" stroke="var(--muted)" stroke-width="${1 / a}"/></g>`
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
function routedLine(pts, index, amplitude) {
  if (circuitMode()) return 'M' + pts.join(' L')
  if (sketchMode()) return pencilLine(pts, index, amplitude)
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
// 手绘线沿已避障的中心线按长度取样。固定相位和两端位置，缩放或重绘不会换一条线。
function pencilLine(points, index, amplitude = 14) {
  const lengths = [0],
    last = points.length - 1
  for (let i = 1; i <= last; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    )
  }
  const total = lengths[last]
  if (total < 18) return 'M' + points.join(' L')
  const count = Math.max(6, Math.min(96, Math.ceil(total / 21))),
    phase = (index + 1) * 2.17
  const guide = [points[0]]
  let segment = 1
  for (let i = 1; i < count; i++) {
    const t = i / count,
      distance = t * total
    while (segment < last && lengths[segment] < distance) segment++
    const [x, y] = points[segment - 1],
      dx = points[segment][0] - x,
      dy = points[segment][1] - y
    const span = lengths[segment] - lengths[segment - 1] || 1,
      f = (distance - lengths[segment - 1]) / span
    const swing = Math.sin(t * Math.PI) * Math.min(amplitude, total * 0.08)
    const sway =
      swing *
      (Math.sin(phase + 5 * t) * 0.82 +
        Math.sin(phase * 1.4 + 11 * t) * 0.34 +
        Math.sin(phase + i * 3.7) * 0.17)
    guide.push([x + dx * f - (dy * sway) / span, y + dy * f + (dx * sway) / span])
  }
  guide.push(points[last])
  const point = (p) => p.map((n) => Math.round(n * 100) / 100).join(',')
  let d = 'M' + points[0]
  for (let i = 1; i < count; i++) {
    const a = guide[i],
      b = guide[i + 1]
    const end = i === count - 1 ? b : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    d += ' Q' + point(a) + ' ' + point(end)
  }
  return d
}
// 同一组端口之间的正交线分占不同的纵向通道。遇到其他卡片仍走避障路径。
function assignCircuitBends(pairs) {
  const gaps = new Map()
  for (const p of pairs) {
    if (p.B[0] - p.A[0] < 52) continue
    const key = p.from.point[0] + '-' + p.to.point[0]
    if (!gaps.has(key)) gaps.set(key, [])
    gaps.get(key).push(p)
  }
  for (const group of gaps.values()) {
    const start = Math.max(...group.map((p) => p.A[0])),
      end = Math.min(...group.map((p) => p.B[0]))
    if (end - start < 52) continue
    const step = Math.min(28, (end - start - 40) / Math.max(1, group.length - 1))
    // 向上走的线从左到右排，向下走的反过来，少交叉一次就少一个断口。
    const order = (p) => (p.A[1] > p.B[1] ? p.A[1] : -p.A[1])
    group.sort((a, b) => order(a) - order(b))
    group.forEach((p, i) => {
      p.bend = (start + end) / 2 + (i - (group.length - 1) / 2) * step
    })
  }
}
function reserveSegments(points, used) {
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [u, v] = points[i]
    used.push([Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)])
  }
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
  if (!fast) reserveSegments(points, used)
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
    for (const { i, e, indices, slot } of links) {
      const a =
        node.querySelector('[data-edit="' + e.a + '"]') ||
        endpoints.get(e.a)?.parentElement.querySelector('.summaryMain')
      const b =
        node.querySelector('[data-turn="' + e.b + '"] .num') ||
        endpoints.get(e.b)?.parentElement.querySelector('.summaryMain')
      if (!a || !b) continue
      endpoints.get(e.a).classList.add('live')
      endpoints.get(e.b).classList.add('live')
      let [x, y] = anchor(a),
        [u, v] = anchor(b),
        lane = 16 + slot * 10
      if (a === b) {
        y -= 6
        v += 6
      }
      let d = routedLine(
        [
          [x - 5, y],
          [lane, y],
          [lane, v],
          [u - 6, v]
        ],
        i,
        2.2
      )
      let to = c.turns.indexOf(locate(e.b).t) + 1
      html += `<g><title>${esc(locate(e.a).n.text)} → 第 ${to} 轮</title>
 <path d="${d}" stroke="var(--card)" stroke-width="5" fill="none"/><path class="wire" d="${d}" data-wire="${i}" data-edges="${indices.join(',')}"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${Math.min(4, 1.65 + Math.log2(indices.length))}" opacity=".93"/>
 <circle cx="${x - 5}" cy="${y}" r="2.7" fill="${col}"/><path d="M${u - 10} ${v - 3.4}l4 3.4-4 3.4" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/></g>`
      count += indices.length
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
// 无论经过多少级封装，数据中只保存批注 ID → 轮次 ID，汇总仅在渲染阶段生效。
function projectedEdges() {
  const links = []
  for (const [i, e] of w.e.entries()) {
    if (!activeEdge(e)) continue
    const a = endpoints.get(e.a),
      b = endpoints.get(e.b)
    if (!a || !b) continue
    const src = visibleNode(locate(e.a).c),
      dst = visibleNode(locate(e.b).c)
    if (src === dst) {
      if (src.members) {
        a.classList.add('internal')
        b.classList.add('internal')
      }
      continue
    }
    links.push({ i, e, src, dst, a, b })
  }
  return links
}
// 同一对可见端口合并为一条线，索引仍指向原始批注与轮次。
function externalLines(fast = false) {
  const links = projectedEdges(),
    pins = new Map(),
    pairs = [],
    schematic = circuitMode(),
    sketch = sketchMode()
  const obstacles = $$('.card:not(.expanded),.unitbar').map(obstacle)
  function pin(node, out) {
    if (!pins.has(node)) {
      node.classList.add('live')
      pins.set(node, { node, out, point: center(node), branches: [], targets: new Map() })
    }
    return pins.get(node)
  }
  for (const { i, src, dst, a, b } of links) {
    const from = pin(a, true),
      to = pin(b, false)
    let pair = from.targets.get(to)
    if (!pair) {
      pair = { from, to, src, dst, ids: [], color: colors[src.color], A: from.point, B: to.point }
      from.targets.set(to, pair)
      pairs.push(pair)
      from.branches.push(pair)
      to.branches.push(pair)
    }
    pair.ids.push(i)
  }
  for (const p of pairs) p.width = Math.min(5.3, 2.1 + 0.8 * Math.log2(p.ids.length))
  // 在端口净空内从粗到细平滑过渡。输入端按来线的垂直次序保留每个来源的色带。
  let trunks = '',
    arrows = ''
  for (const {
    node,
    out,
    point: [x, y],
    branches
  } of pins.values()) {
    const count = Math.max(
      Number(node.dataset.count) || 1,
      branches.reduce((n, p) => n + p.ids.length, 0)
    )
    if (!out) {
      const ink = branches.every((b) => b.color === branches[0].color) ? branches[0].color : 'var(--strong)',
        dx = count > 1 ? 17 : 14
      const tip = sketch
        ? `M${x - dx - 10} ${y - 5.6}q3.4 4 10 5.6q-5.6 1.6-8.4 5.8`
        : `M${x - dx - 6} ${y - 4}l6 4-6 4`
      arrows += `<path d="${tip}" stroke="${ink}" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${sketch ? 2.2 : 1.8}"/>`
    }
    if (count === 1) continue
    const far = (p) => (out ? p.to.point : p.from.point)
    branches.sort((a, b) => far(a)[1] - far(b)[1] || far(a)[0] - far(b)[0])
    const sign = out ? 1 : -1
    let room = 160
    for (const [l, t, r, b] of obstacles) {
      if (y < t || y > b) continue
      const gap = out ? l + 14 - x : x - r + 14
      if (gap > 1) room = Math.min(room, gap)
    }
    const length = Math.min(36, Math.max(6, Math.round(room * 0.23)))
    const fork = x + sign * length,
      c1 = x + sign * length * 0.42,
      c2 = fork - sign * length * 0.42
    const width = Math.min(14, 2.8 + 3 * Math.log2(count + 1))
    const sum = branches.reduce((n, p) => n + p.width, 0),
      neck = Math.min(width * 0.85, sum)
    let pos = -0.5
    trunks += `<g data-bus="${out ? 'out' : 'in'}" data-count="${count}" data-width="${width}">`
    for (const p of branches) {
      const next = pos + p.width / sum
      const top = y + width * pos,
        bot = y + width * next,
        lo = y + neck * pos,
        hi = y + neck * next
      p[out ? 'A' : 'B'] = [fork, Math.round((lo + hi) * 50) / 100]
      const d = schematic
        ? `M${x} ${lo}H${fork}V${hi}H${x}Z`
        : `M${x} ${top} C${c1} ${top} ${c2} ${lo} ${fork} ${lo} V${hi} C${c2} ${hi} ${c1} ${bot} ${x} ${bot}Z`
      trunks += `<path d="${d}" fill="${p.color}" stroke="${p.color}" stroke-width=".35"/>`
      pos = next
    }
    if (schematic && branches.length > 1 && branches.every((p) => p.color === branches[0].color)) {
      trunks += `<circle cx="${fork}" cy="${y}" r="${Math.max(3.4, neck / 2)}" fill="${branches[0].color}"/>`
    }
    trunks += '</g>'
  }
  const curves = [],
    used = [],
    lanes = new Map()
  let html = ''
  pairs.sort(
    (p, q) =>
      Number(p.B[0] <= p.A[0]) - Number(q.B[0] <= q.A[0]) ||
      p.A[0] - q.A[0] ||
      p.A[1] - q.A[1] ||
      p.B[1] - q.B[1]
  )
  if (schematic) assignCircuitBends(pairs)
  for (const { from, to, src, dst, A, B, ids, color, width, bend } of pairs) {
    const key = A[0] + '-' + B[0],
      lane = lanes.get(key) || 0
    lanes.set(key, lane + 1)
    // 正向曲线横坐标单调，起终两张卡片的安全边距无需重复检查。
    const forward = obstacles.filter(([l, , r]) => r > from.point[0] + 15 && l < to.point[0] - 15)
    const curve = !schematic && directCurve(A, B, forward, curves, fast)
    let d,
      length = Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1])
    if (curve) {
      d = sketch ? pencilLine([A, ...curve.points, B], ids[0]) : curve.d
      curves.push(curve)
    } else if (
      bend !== undefined &&
      forward.every(([, top, , bottom]) => top >= Math.max(A[1], B[1]) || bottom <= Math.min(A[1], B[1]))
    ) {
      const points = clean([A, [bend, A[1]], [bend, B[1]], B])
      reserveSegments(points, used)
      d = routedLine(points, ids[0])
    } else {
      // 原寻路器为端口留 18px 的出线长度，分叉处只需额外留出 8px 转角。
      const head = [Math.max(from.point[0], A[0] - 10), A[1]]
      const tail = [Math.min(to.point[0], B[0] + 10), B[1]]
      const blockers = obstacles.slice()
      // 反向布线不能折回已经绘制的线束，否则会出现短小的断头线。
      if (A[0] > from.point[0] + 14) blockers.push([from.point[0], A[1] - 1, A[0] + 3, A[1] + 1])
      if (B[0] < to.point[0] - 14) blockers.push([B[0] - 3, B[1] - 1, to.point[0], B[1] + 1])
      // 跨子单元走线的范围由最近的共同父单元决定。
      const parents = lineage(dst),
        common = lineage(src)
          .reverse()
          .find((g) => parents.includes(g))
      const bounds = common ? obstacle(el(common)) : null
      const limits = bounds ? [bounds[0] + 20, bounds[1] + 94, bounds[2] - 20, bounds[3] - 20] : null
      const path = solve(head, tail, blockers, used, [-10, 11, -28, 29, 0][lane % 5], curves, fast, limits)
      path[0] = A
      path[path.length - 1] = B
      length = path
        .slice(1)
        .reduce((n, [x, y], i) => n + Math.abs(x - path[i][0]) + Math.abs(y - path[i][1]), 0)
      d = routedLine(path, ids[0], 5)
    }
    // 只在交叉处附近保留暗色隔离边，端口附近的并排色带应当连续。
    const trimStart = from.branches.length > 1 ? Math.min(48, 3000 / length) : 0
    const trimEnd = to.branches.length > 1 ? Math.min(48, 4200 / length) : 0
    const trim =
      trimStart || trimEnd
        ? ` pathLength="100" stroke-dasharray="0 ${trimStart} ${100 - trimStart - trimEnd} ${trimEnd}"`
        : ''
    const label =
      esc(src.name) + ' → ' + esc(dst.name) + (ids.length > 1 ? ' · ' + ids.length + ' 条连线' : '')
    html += `<g><title>${label}</title>
     <path d="${d}" stroke="var(--base)" stroke-width="${width + 3.4}" fill="none"${trim}/>
     <path class="wire" d="${d}" data-wire="${ids[0]}" data-edges="${ids.join(',')}" data-count="${ids.length}"/>
     <path d="${d}" stroke="${color}" fill="none" stroke-width="${sketch ? width + 0.4 : width}" stroke-linecap="round"/>
     ${sketch ? `<path d="${d}" transform="translate(1.7 -1.4)" stroke="${color}" fill="none" stroke-width="1" opacity=".4" pointer-events="none"/>` : ''}</g>`
  }
  wires.innerHTML = html + trunks + arrows
  return links.length
}
function route(fast = false) {
  for (const p of $$('.port.live,.port.internal')) p.classList.remove('live', 'internal')
  const visible = internalLines() + externalLines(fast)

  const available = w.e.filter(activeEdge).length,
    paused = w.e.length - available
  $('#info').innerHTML =
    `${units().length ? units().length + ' 单元 · ' : ''}<b>${w.cs.length}</b> 会话 · <b>${w.cs.reduce((a, c) => a + c.turns.length, 0)}</b> 轮 · <b>${visible === available ? visible : visible + '/' + available}</b> 连线${paused ? ' · ' + paused + ' 暂停' : ''}`
  if (pending) markPending()
}
function choose(id) {
  chosen = id
  $$('.card').forEach((node) => node.classList.toggle('selected', node.dataset.card === id))
}
function markPending() {
  const p = endpoints.get(pending)
  if (!p) {
    cancel()
    return
  }
  p.classList.add('picked')
  view.classList.add('linking')
}
function beginWire(id) {
  cancel()
  pending = id
  markPending()
  tell('请选择轮次输入 · Esc 取消', true)
}
function choosePort(button, accept) {
  const ids = bundles.get(button.dataset.bundle) || [button.dataset.in || button.dataset.out]
  if (ids.length === 1) {
    accept(ids[0])
    return
  }
  const r = button.getBoundingClientRect()
  const options = ids.map((id) => {
    const { c, t, n } = locate(id)
    const index = c.turns.indexOf(t) + 1
    const title =
      c.name + ' #' + index + (n ? ' · 批注 ' + (t.notes.indexOf(n) + 1) : '') + '　' + (n?.text || t.prompt)
    return [title, n ? 'note' : 'open', () => accept(id)]
  })
  menuAt(
    r.left - 110,
    r.bottom + 5,
    options,
    button.classList.contains('out') ? '选择输出批注' : '选择输入轮次'
  )
}
function wireMenu(button, x, y) {
  const ids = (button.dataset.edges || button.dataset.wire).split(',').map(Number)
  const edgeActions = (i) =>
    menuAt(x, y, [
      ['断开连线', 'x', () => cut(i), 'danger'],
      ['查看目标轮次', 'open', () => conversation(w.e[i].b)]
    ])
  if (ids.length === 1) return edgeActions(ids[0])
  menuAt(
    x,
    y,
    ids.map((i) => {
      const e = w.e[i],
        a = locate(e.a),
        b = locate(e.b)
      return [
        a.c.name +
          ' #' +
          (a.c.turns.indexOf(a.t) + 1) +
          ' → ' +
          b.c.name +
          ' #' +
          (b.c.turns.indexOf(b.t) + 1) +
          ' · ' +
          a.n.text,
        'link',
        () => edgeActions(i)
      ]
    }),
    '选择一条连线 · 共 ' + ids.length + ' 条'
  )
}
function connect(a, b) {
  cancel()
  if (!a || !b) return
  const src = locate(a),
    dst = locate(b)
  if (!src?.n || !canOutput(src.t, src.n) || !dst || dst.t.id !== b)
    return tell('只能从已确认批注输出连接到轮次输入')

  if (w.e.some((e) => e.a === a && e.b === b)) return tell('这条连线已存在')
  checkpoint()
  w.e.push({ a, b })
  render()
  let g = visibleNode(src.c)
  if (g.members && g === visibleNode(dst.c)) tell('已添加内部连线，展开单元查看')
  else tell('已连接 · 保留当前布局')
}
function menuAt(x, y, options, title = '') {
  menu.innerHTML =
    (title ? '<small>' + esc(title) + '</small>' : '') +
    options
      .map(
        ([name, icon, fn, kind = ''], i) =>
          `<button class="${kind}" data-item="${i}" title="${esc(name)}">${ic(icon, 16)}<span class="ell">${esc(name)}</span></button>`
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
  model.revealReview(w.units, c, group(t))
}
function setRead(space, c, t, read) {
  if (t.notes.length || t.read === read) return false
  const active = document.activeElement
  const focused =
    space === w &&
    cards.contains(active) &&
    [active.dataset.read, active.dataset.open, active.dataset.pin].includes(t.id)
  const before = focused && active.getBoundingClientRect()
  checkpoint(space)
  t.read = read
  model.revealReview(space.units, c, group(t))
  if (space !== w) return true
  render()
  if (before) {
    const selector = active.matches('.num') ? '.num' : active.matches('.open') ? '.addnote' : '.prompt'
    const control = active.dataset.pin
      ? $('[data-pin="' + t.id + '"]')
      : $('[data-turn="' + t.id + '"] ' + selector)
    control?.focus({ preventScroll: true })
    // Opening a long previously folded category can push the target out of view.
    const after = control?.getBoundingClientRect()
    const area = view.getBoundingClientRect()
    if (
      after &&
      before.top >= area.top &&
      before.bottom <= area.bottom &&
      before.right > area.left &&
      before.left < area.right &&
      (after.top < area.top ||
        after.bottom > area.bottom ||
        after.left < area.left ||
        after.right > area.right)
    ) {
      cam.x += before.left - after.left
      cam.y += before.top - after.top
      update()
    }
  }
  return true
}
function focusTurn(t) {
  const { c } = locate(t.id)
  openParents(c)
  if (t.ignored && c.hideIgnored) {
    tell('此轮已隐藏，请在会话菜单选择「显示忽略轮次」')
    render()
    return
  }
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
      const editedAt = Date.now()
      if (n) Object.assign(n, { text: data.note, editedAt })
      else t.notes.push({ text: data.note, id: uid(), approved: false, editedAt })
      reveal(c, t)
      render()
      if (editor) {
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
    `<p>每个 Orca 工作区都有独立画布。左上角切换画布，「导入项目」会重新读取本机 Orca 的项目和用户提示词。添加卡片也可新建本地草稿。批注、位置、别名与草稿保存在插件私有存储中。</p><p>点击分类展开或收起。蓝色为未读，橙色为未批注，绿色为已批注。点击原生聊天的编号、提示词、箭头或收起单元中的输入轮次。原聊天确认定位后，未读转为未批注。搜索和忽略保留阅读状态。已关闭的聊天通过「在工作树中恢复」打开。定位时会临时切换或收起侧栏。按住 Alt 点击编号可单独切换已读状态。点击 ＋ 添加批注，点击批注可编辑或删除。勾选批注才会产生输出。点闭眼图标或批注旁的 × 忽略整轮，点睁眼图标恢复。</p><p>只有批注可以输出。从批注右侧拖到任意轮次的左侧端口（含本卡片），也可以依次点选两端。连线时保留手排位置。点击自动布局后，撤销布局可单独还原位置和视野。点击线可断开，折叠分类会合并端口与连线。工具栏的链条图标可找回隐藏的线。</p><p>框选组合或按 Shift 拖框选择，Ctrl / ⌘ 点选增减。单元命名后可在外层端口接线，点展开单元可在原画布上编辑成员，拖动单元标题或边框可整体移动，拖动成员标题可独立移动，边框随成员范围自动伸缩。同卡连线显示在左侧轨道。把卡片拖到目标单元可加入，点右上角的脱离按钮移到上一层。同层的单元和卡片可以继续组合。收起单元时设置分类或隐藏忽略轮次会同步全部下级。单元菜单可新建本地草稿或解组。</p><p>点击单元或会话标题旁的图标，可选内置图标或输入自定义 Emoji。拖动标题移动卡片，空白处拖动画布。滚轮或双指缩放。空格拖动平移，F 适应画布，Esc 取消连线，Ctrl Z 撤销。</p>`
  )
}

for (let type of ['pointerover', 'pointerout'])
  view.addEventListener(type, (event) => {
    let wire = event.target.closest('.wire')
    if (!wire) return
    const active = type === 'pointerover'
    for (const index of (wire.dataset.edges || wire.dataset.wire).split(',')) {
      const edge = w.e[index]
      if (!edge) continue
      for (const id of [edge.a, edge.b]) {
        const pin = endpoints.get(id)
        pin?.classList.toggle('trace', active)
        const item = pin?.parentElement.querySelector('.notebox,.prompt,.summaryMain,[data-pin]')
        item?.classList.toggle('trace', active)
      }
    }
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
  if (e.detail === 0 && b.classList.contains('port')) {
    if (b.classList.contains('out')) choosePort(b, beginWire)
    else if (pending) {
      const from = pending
      choosePort(b, (id) => connect(from, id))
    } else tell('请先选择右侧的批注输出')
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
  if (d.ignoreTurn || d.approve || d.ignore) {
    cancel()
    reviewNote(d.ignoreTurn || d.approve || d.ignore, !d.approve)
    return
  }
  if (d.detach) {
    cancel()
    detachCard(getCard(d.detach))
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
    unitMenu(unit(d.unitmenu), b.getBoundingClientRect())
    return
  }
  if (d.unhide) {
    toggleIgnored(getCard(d.unhide))
    return
  }
  if (d.pin) {
    let { t, n } = locate(d.pin)
    cancel()
    if (!n) conversation(t.id)
    else focusTurn(t)
    return
  }
  if (d.close !== undefined) return b.closest('dialog').close()
  if (d.act) {
    if (!['plus', 'minus', 'one', 'fit'].includes(d.act)) cancel()
    action(d.act)
    return
  }
  if (d.filter !== undefined || d.unfold !== undefined) {
    const c = getCard(b.closest('article').dataset.card),
      s = +(d.filter ?? d.unfold)
    changeView(c, { [s]: d.unfold !== undefined || !c.show.includes(s) })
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
    if (locate(d.read)?.c.source === 'chat' && !e.altKey) conversation(d.read)
    else toggleRead(d.read)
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
    wireMenu(b, e.clientX, e.clientY)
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
    if (!activeEdge(edge)) {
      const src = locate(edge.a)
      focusTurn(src.t)
      tell(src.t.ignored ? '点击睁眼图标恢复此轮' : '点击对应批注的 ✓ 恢复输出')
      return
    }
    for (const id of [edge.a, edge.b]) {
      const { c, t } = locate(id)
      openParents(c)
      if (t.ignored && c.hideIgnored) {
        render()
        tell('目标轮次已隐藏，请先显示忽略轮次')
        return
      }
      reveal(c, t)
    }
    render()
    fit()
    const j = document.querySelector('[data-wire="' + d.edge + '"]')
    j?.nextElementSibling?.animate([{ strokeWidth: 6, stroke: 'white' }, { strokeWidth: 2 }], 1200)
    return
  }
})
// 先清理上一次菜单。汇总输入端会在同一按下事件中打开轮次选择器。
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!menu.contains(e.target)) menu.hidden = true
  },
  true
)
function local(e) {
  let r = view.getBoundingClientRect()
  return [e.clientX - r.left, e.clientY - r.top]
}
function point(e) {
  let [x, y] = local(e)
  return [(x - cam.x) / cam.z, (y - cam.y) / cam.z]
}
function preview(e) {
  let a = drag?.out || endpoints.get(pending)
  if (!a) return
  let [x, y] = center(a),
    [u, v] = point(e),
    draft = $('#draft')
  if (!draft) {
    draft = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    draft.id = 'draft'
    draft.setAttribute('fill', 'none')
    draft.setAttribute('stroke', 'var(--link)')
    draft.setAttribute('stroke-width', '2')
    draft.setAttribute('stroke-dasharray', '6 4')
    wires.append(draft)
  }
  if (circuitMode()) {
    const middle = (x + u) / 2
    draft.setAttribute(
      'd',
      routedLine([
        [x, y],
        [middle, y],
        [middle, v],
        [u, v]
      ])
    )
    return
  }
  if (sketchMode()) {
    draft.setAttribute(
      'd',
      pencilLine(
        [
          [x, y],
          [u, v]
        ],
        0
      )
    )
    return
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
    out = t.closest('.port.out'),
    input = t.closest('.port.in')
  if (!pending && !spaceKey && e.button === 0 && (selecting || e.shiftKey || e.ctrlKey || e.metaKey)) {
    let add = e.ctrlKey || e.metaKey || e.shiftKey
    selecting = true
    hand = false
    choose('')
    const item = article ? getCard(article.dataset.card) : null
    const inFrame = item?.expanded && !t.closest('.head') && !t.closest('button')
    const level = inFrame ? item : owner(item)
    const prior = picks.size ? owner(getCard([...picks][0])) : undefined
    if (picks.size && prior !== level) {
      if (add) return tell('请选择同一层的卡片或单元，Esc 可清除选择')
      picks.clear()
    }
    if (item && !inFrame) {
      if (picks.has(item.id)) picks.delete(item.id)
      else picks.add(item.id)
      selectUI()
      return
    }
    drag = { type: 'select', x, y, start: point(e), level, base: add ? [...picks] : [] }
    view.setPointerCapture(e.pointerId)
    e.preventDefault()
    selectUI()
    return
  }
  if (input && pending) {
    const source = pending
    choosePort(input, (id) => connect(source, id))
    return
  }
  if (out) {
    if (pending && endpoints.get(pending) === out) {
      cancel()
      return
    }
    if (out.dataset.bundle && bundles.get(out.dataset.bundle).length > 1) {
      cancel()
      drag = { type: 'bundle', out, x, y }
      out.classList.add('picked')
      view.classList.add('linking')
    } else {
      const id = out.dataset.out || bundles.get(out.dataset.bundle)[0]
      beginWire(id)
      drag = { type: 'wire', x, y }
    }
  } else if (t.closest('button,a,[data-wire]')) return
  else if (article && !hand && !spaceKey && e.button !== 1) {
    const c = getCard(article.dataset.card),
      parent = owner(c)
    choose(c.id)
    if (!t.closest('.head') && !c.members) return
    const root = rootOf(c)
    const chain = lineage(c)
      .reverse()
      .map((g) => ({ g, places: memberPositions(g) }))
    drag = {
      type: 'move',
      c,
      root,
      parent,
      x,
      y,
      origin: coord(pos(root)),
      changed: false,
      chain,
      title: !!(c.members && t.closest('.name')),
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
    for (const c of children(drag.level)) {
      const p = originOf(c)
      if (p.x < right && p.x + width(c) > l && p.y < bottom && p.y + height(c) > t) picks.add(c.id)
    }
    selectUI()
    return
  }
  if ((drag.type === 'wire' || drag.type === 'bundle') && Math.hypot(dx, dy) > 4) preview(e)
  if (drag.type === 'pan') {
    cam.x = drag.ox + dx
    cam.y = drag.oy + dy
    update()
  }
  if (drag.type === 'move' && drag.pointer === e.pointerId && (drag.changed || Math.hypot(dx, dy) > 3))
    moveItem(drag, dx, dy)
})
function previewDrop(d, x, y) {
  const px = (x - cam.x) / cam.z,
    py = (y - cam.y) / cam.z
  // 排除本身、祖先及自身后代；命中重叠外框时选最内层。
  const target = units()
    .filter(
      (g) =>
        el(g) &&
        g !== d.c &&
        !lineage(g).includes(d.c) &&
        !lineage(d.c).includes(g) &&
        (!d.parent || lineage(g).includes(d.parent))
    )
    .sort((a, b) => levelOf(b) - levelOf(a))
    .find((g) => {
      const p = originOf(g)
      return px >= p.x && px <= p.x + width(g) && py >= p.y && py <= p.y + height(g)
    })
  if (d.drop !== target) {
    if (d.drop) el(d.drop).classList.remove('dropTarget')
    d.drop = target
    if (target) el(target).classList.add('dropTarget')
  }
  const hint = $('#dropHint')
  hint.hidden = !target
  if (!target) return
  hint.textContent = '松开加入「' + target.name + '」'
  hint.style.left = Math.max(8, Math.min(x + 14, view.clientWidth - hint.offsetWidth - 8)) + 'px'
  hint.style.top = Math.max(8, y - hint.offsetHeight - 16) + 'px'
}
function attachCard(c, g) {
  if (!g || g === c || owner(c) === g || lineage(g).includes(c) || lineage(c).includes(g)) return
  const previous = owner(c)
  if (previous) {
    previous.members = previous.members.filter((id) => id !== c.id)
    if (previous.places) delete previous.places[c.id]
  }
  if (g.expanded) {
    const places = memberPositions(g),
      base = originOf(g),
      at = originOf(c)
    const p = { x: Math.round(at.x - base.x), y: Math.round(at.y - base.y) }
    places[c.id] = nearestSlot(c, p, children(g), places)
    g.places = places
  } else collapse(c)
  applyView(c, g.controls)
  g.members.push(c.id)
  chosen = g.id
  w.anchor = rootOf(g).id
}
function detachCard(c) {
  const g = owner(c)
  if (!g?.expanded) return
  checkpoint()
  stopSelection()
  const parent = owner(g),
    outer = parent ? memberPositions(parent) : null
  const origin = parent ? outer[g.id] : coord(pos(g))
  const places = memberPositions(g),
    p = places[c.id]
  let exit = { x: origin.x + p.x, y: origin.y + p.y }
  g.members = g.members.filter((id) => id !== c.id)
  if (g.members.length) {
    const delta = sizeUnit(g, places, true)
    const next = { x: origin.x + delta.x, y: origin.y + delta.y }
    if (parent) outer[g.id] = next
    else Object.assign(g, next)
    const left = next.x - width(c) - 82,
      right = next.x + width(g) + 82
    exit.x = Math.abs(left - exit.x) < Math.abs(right - exit.x) ? left : right
  } else {
    w.units = units().filter((other) => other !== g)
    if (parent) {
      parent.members = parent.members.filter((id) => id !== g.id)
      delete outer[g.id]
    }
  }
  if (parent) {
    outer[c.id] = nearestSlot(c, exit, children(parent), outer)
    parent.members.push(c.id)
    parent.places = outer
  } else Object.assign(c, exit)
  w.anchor = rootOf(g.members.length ? g : c).id
  chosen = c.id
  render()
  ensureInView(c)
  tell(g.members.length ? '已脱离「' + g.name + '」 · 已保留连线' : '空单元已解除，成员已移到上一层')
}
function moveItem(d, dx, dy, finish = false) {
  if (!d.changed) {
    d.previousRedo = redo
    checkpoint()
    d.changed = true
    w.anchor = d.root.id
    view.classList.add('dragging')
    el(d.c).classList.add('dragging')
  }
  let shift = { x: Math.round(dx / cam.z), y: Math.round(dy / cam.z) },
    child = d.c
  // 拖动孙级成员时，把相对原点的变化逐层传到顶层，避免其他成员一起漂移。
  for (const { g, places } of d.chain) {
    const base = places[child.id]
    let p = { x: base.x + shift.x, y: base.y + shift.y }
    if (finish)
      p = nearestSlot(
        child,
        p,
        children(g).filter((n) => n !== child),
        places
      )
    shift = sizeUnit(g, { ...places, [child.id]: p }, true)
    child = g
  }
  d.root.x = d.origin.x + shift.x
  d.root.y = d.origin.y + shift.y
  positions.set(d.root.id, coord(d.root))
  position(d.root)
  if (!finish) previewDrop(d, d.x + dx, d.y + dy)
  // 每帧至多重算一次曲线路径，松开时由 render 完整重绘。
  if (!d.queued && drag === d) {
    d.queued = requestAnimationFrame(() => {
      d.queued = null
      if (drag === d) {
        route(true)
        mini()
      }
    })
  }
}
function end(e) {
  if (navigating?.done) queueMicrotask(finishNavigation)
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
    if (d.pointer !== e.pointerId) {
      drag = d
      return
    }
    if (e.type === 'pointercancel') {
      drag = d
      cancel()
      return
    }
    if (d.changed || Math.hypot(x - d.x, y - d.y) > 3) {
      moveItem(d, x - d.x, y - d.y)
      if (d.parent && !d.drop) moveItem(d, x - d.x, y - d.y, true)
      if (d.drop) attachCard(d.c, d.drop)
      view.classList.remove('dragging')
      $('#dropHint').hidden = true
      render()
      if (d.drop) tell('已加入「' + d.drop.name + '」 · 可撤销')
    } else if (d.title) toggleGroup(d.c)
    return
  }
  if (d.type === 'wire' || d.type === 'bundle') {
    const input = document.elementFromPoint(e.clientX, e.clientY)?.closest('.port.in')
    const moved = Math.hypot(x - d.x, y - d.y) > 9
    if (e.type === 'pointercancel') return cancel()
    if (d.type === 'bundle') {
      cancel()
      if (input || !moved)
        choosePort(d.out, (source) => {
          beginWire(source)
          if (input) choosePort(input, (target) => connect(source, target))
        })
    } else if (input) {
      const source = pending
      choosePort(input, (target) => connect(source, target))
    } else if (moved) cancel()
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
  if (themePicker.matches(':popover-open')) return
  if (!ready || busy) return
  if (modal.open) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.isComposing) {
      e.preventDefault()
      if (!e.repeat) modal.querySelector('form')?.requestSubmit()
    }
    return
  }
  if (!editor) return sidebarKey(e)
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
  if (drag) cancel()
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
