const arApp = (() => {
  const paths = {
    network: 'M5 4h5v5H5zM14 15h5v5h-5zM4 15h5v5H4zM15 4h5v5h-5zM10 6.5h5M6.5 9v6m11-6v6m-8.5 2.5h5',
    board: 'M3 4h18v16H3zM9 4v16M9 11h12',
    find: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM16 16l5 5',
    book: 'M12 6C8 3 5 4 2 4v15c3 0 6-1 10 1 4-2 7-1 10-1V4c-3 0-6-1-10 2Zm0 0v14',
    fit: 'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5',
    minus: 'M5 12h14',
    plus: 'M5 12h14M12 5v14',
    reset: 'M4 9a8 8 0 1 1-.1 6M4 3v6h6',
    arrow: 'M5 12h14m-6-6 6 6-6 6',
    back: 'M19 12H5m6-6-6 6 6 6',
    open: 'M6 18 18 6M8 6h10v10',
    close: 'm6 6 12 12M6 18 18 6',
    spec: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-6 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    opt: 'M2 12q10-16 20 0-10 16-20 0Zm14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
    mech: 'M12 2 3 7v10l9 5 9-5V7zm0 20V12l9-5M3 7l9 5m-4.5-7.5l9 5v4',
    elec: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    build: 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    verify: 'M2 12h5l3-8 4 16 3-8h5',
    gate: 'M8 5H5v16h14V5h-3M9 3h6v4H9zm-1 11 3 3 5-6',
    list: 'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11',
    play: 'M6 4v16l14-8Z',
    pause: 'M8 5v14M16 5v14',
    next: 'm9 6 6 6-6 6',
    prev: 'm15 6-6 6 6 6',
    check: 'M4 12l5 5L20 6',
    chat: 'M3 4h18v13H9l-6 4zM7 9h10m-10 4h5',
    chain: 'M9 15l6-6m-6 1 4-4a4 4 0 0 1 6 6l-3 3m-8-6-3 3a4 4 0 0 0 6 6l4-4',
    branch: 'M4 5h6q3 0 3 3v8q0 3 3 3h4m-3-3 3 3-3 3M13 12l7-7m-5 0h5v5',
    tick: 'M4 12l5 5L20 6',
    expand: 'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'
  }
  const art = (key, size = 18) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${key === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`
  const network = $('#arOverview'),
    sheet = $('#arSheet'),
    panel = $('#arInspect'),
    viewport = $('#arViewport')
  const landscape = {
    spec: [12, 249],
    opt: [295, 54],
    mech: [295, 273],
    elec: [295, 467],
    build: [584, 153],
    verify: [584, 385],
    gate: [875, 249]
  }
  const portrait = {
    spec: [136, 10],
    opt: [9, 165],
    mech: [136, 165],
    elec: [263, 165],
    build: [55, 336],
    verify: [217, 336],
    gate: [136, 503]
  }
  let boxes = landscape
  const points = {
    spec: '坐标系与验收指标',
    opt: '微显示与波导匹配',
    mech: '镜框定位与热漂移',
    elec: '驱动同步与曝光',
    build: '来料配对与主动对准',
    verify: '白场与时序复测',
    gate: '独立样机待复测'
  }
  const groups = study.groups
  const ids = groups.map((g) => g.id),
    stroke = (id) => study.palette[ids.indexOf(id)] || '#8ca1be'
  const status = ['已冻结', '已复核', '已改版', '已联调', '已复装', '复测中', '待放行']
  const steps = [
    [
      '定义接口与验收目标',
      '以定位面 A 为统一基准。光学、结构与电控共用眼点和白场测试条件。',
      2.1,
      ['spec', 'opt', 'mech', 'elec']
    ],
    [
      '三条支线并行设计',
      '微显示与波导配对，镜框预留光机安装位，驱动板和固件同步交付测试图卡。',
      5.1,
      ['opt', 'mech', 'elec', 'build']
    ],
    [
      '完成 P01 首件装调',
      '装配组把 M2、C2、W7 与 R1 支架配成首件，保留未补偿图作为排查基线。',
      11.1,
      ['build', 'verify']
    ],
    [
      '首测发现右上角偏暗',
      '九点白场均匀性只有 72%。电控排查采集条带，光学与结构交叉换片定位偏暗。',
      12.1,
      ['verify', 'opt', 'elec', 'mech']
    ],
    [
      '分开验证两个问题',
      'F2 锁相后条带消失，暗区仍随装夹变化。R2 支架改用限位肩，保留原波导复装。',
      6.3,
      ['verify', 'mech', 'build']
    ],
    [
      '复测达标，等待第二台',
      'P01 均匀性从 72% 提至 84%。仅一台样机达标，需等 P02 来料、独立复装和复测。',
      14.3,
      ['build', 'verify', 'gate']
    ]
  ]
  const filters = { all: '全部', opt: '光学', mech: '结构', elec: '电控', loop: '返工复测' }
  let filter = 'all',
    selected = '',
    step = -1,
    playing = 0,
    scene = 'network',
    scale = 1,
    tx = 0,
    ty = 0,
    shift = null,
    fitMode = true
  let toastTimer,
    focusEl,
    split = false,
    currentTurn = '',
    originalSize = null
  const name = (id) => unit(id)?.name || groups.find((g) => g.id === id)?.name || id
  function toast(msg) {
    clearTimeout(toastTimer)
    $('#arToast').textContent = msg
    $('#arToast').hidden = false
    toastTimer = setTimeout(() => ($('#arToast').hidden = true), 3000)
  }
  const small = () => matchMedia('(max-width: 980px)').matches
  const phone = () => matchMedia('(max-width: 680px)').matches
  function teamOf(c) {
    return lineage(c).find((g) => ids.includes(g.id))?.id || study.agents.find((a) => a.id === c.id)?.team
  }
  const participants = (id) => w.cs.filter((c) => teamOf(c) === id)
  function pairs() {
    const pairs = new Map()
    for (const e of w.e.filter(activeEdge)) {
      const a = teamOf(locate(e.a).c),
        b = teamOf(locate(e.b).c)
      if (!a || !b || a === b) continue
      const k = a + '-' + b
      if (!pairs.has(k)) pairs.set(k, [])
      pairs.get(k).push(e)
    }
    return pairs
  }
  function transform() {
    $('#arWorld').style.transform = `translate(${tx}px,${ty}px) scale(${scale})`
    $('#arScale').textContent = Math.round(scale * 100) + '%'
  }
  function fitGraph() {
    const pad = phone() ? 2 : 12
    const graphSize = phone() ? [390, 620] : [1100, 662]
    scale = Math.max(
      0.28,
      Math.min(
        (viewport.clientWidth - pad * 2) / graphSize[0],
        (viewport.clientHeight - pad * 2) / graphSize[1],
        1.65
      )
    )
    tx = (viewport.clientWidth - graphSize[0] * scale) / 2
    ty = (viewport.clientHeight - graphSize[1] * scale) / 2
    fitMode = true
    transform()
  }
  function magnify(value, x = viewport.clientWidth / 2, y = viewport.clientHeight / 2) {
    const next = Math.max(0.28, Math.min(2, value)),
      r = next / scale
    tx = x - (x - tx) * r
    ty = y - (y - ty) * r
    scale = next
    fitMode = false
    transform()
  }
  function focusGraph(id) {
    const [x, y] = boxes[id]
    const [width, height] = phone() ? [118, 108] : [213, 162]
    if (
      !fitMode &&
      (x * scale + tx < 0 ||
        (x + width) * scale + tx > viewport.clientWidth ||
        y * scale + ty < 0 ||
        (y + height) * scale + ty > viewport.clientHeight)
    ) {
      tx = viewport.clientWidth / 2 - (x + width / 2) * scale
      ty = viewport.clientHeight / 2 - (y + height / 2) * scale
      transform()
    }
  }
  // The overview bundles the main transfers. The full editable canvas retains every edge.
  const routes = [
    ['spec', 'opt', 'M225 290 C264 290 242 148 295 148', 258, 210],
    ['spec', 'mech', 'M225 332 C253 332 262 354 295 354', 260, 343],
    ['spec', 'elec', 'M225 375 C268 375 238 548 295 548', 256, 465],
    ['opt', 'build', 'M508 145 C550 145 541 193 584 193', 546, 169],
    ['mech', 'build', 'M508 342 C549 342 541 235 584 235', 545, 288],
    ['elec', 'build', 'M508 509 C576 509 507 279 584 279'],
    ['mech', 'verify', 'M508 393 C541 393 552 423 584 423', 570, 420],
    ['elec', 'verify', 'M508 550 C548 550 541 505 584 505', 548, 526],
    ['build', 'verify', 'M690 315 V385', 690, 350],
    ['build', 'gate', 'M797 223 C842 223 831 298 875 298', 836, 260],
    ['verify', 'gate', 'M797 472 C843 472 829 362 875 362', 835, 415],
    ['opt', 'mech', 'M401 250 V273'],
    ['elec', 'mech', 'M401 467 V435'],
    [
      'verify',
      'opt',
      'M797 427 C834 427 820 358 820 334 V101 Q820 72 791 72 H550 Q527 72 527 95 V99 Q527 112 508 112',
      694,
      72,
      true
    ],
    [
      'verify',
      'elec',
      'M690 547 V589 Q690 606 673 606 H546 Q527 606 527 586 Q527 577 508 577',
      626,
      606,
      true
    ],
    ['verify', 'mech', 'M584 464 C527 464 566 369 508 369', 0, 0, true],
    ['gate', 'spec', 'M984 411 V617 Q984 648 953 648 H147 Q118 648 118 619 L118 411', 824, 648, true, -90]
  ]
  const mobileRoutes = [
    ['spec', 'opt', 'M153 118 C153 147 68 124 68 165', 106, 140, false, 90],
    ['spec', 'mech', 'M195 118 L195 165', 195, 141, false, 90],
    ['spec', 'elec', 'M237 118 C237 147 322 124 322 165', 284, 140, false, 90],
    ['opt', 'build', 'M68 273 C68 307 82 300 82 336', 74, 304, false, 90],
    ['mech', 'build', 'M179 273 C179 304 145 300 145 336', 163, 304, false, 90],
    ['mech', 'verify', 'M212 273 C212 304 246 300 246 336', 228, 304, false, 90],
    ['elec', 'build', 'M300 273 C300 310 116 306 116 336', 0, 0, false, 90],
    ['elec', 'verify', 'M322 273 C322 307 309 300 309 336', 315, 304, false, 90],
    ['build', 'verify', 'M173 390 L217 390', 194, 390],
    ['build', 'gate', 'M114 444 C114 475 169 472 169 503', 140, 474, false, 90],
    ['verify', 'gate', 'M276 444 C276 475 220 472 220 503', 252, 474, false, 90],
    ['verify', 'opt', 'M235 444 V453 Q235 462 217 462 H43 Q23 462 23 442 L23 273', 23, 378, true, -90],
    ['verify', 'mech', 'M275 336 C275 312 195 313 195 273', 0, 0, true, -90],
    ['verify', 'elec', 'M335 390 Q367 390 367 364 L367 273', 367, 316, true, -90],
    ['gate', 'spec', 'M254 552 H361 Q386 552 386 527 V84 Q386 64 366 64 L254 64', 317, 552, true, 180]
  ]
  function pickRoute(a, b, loop) {
    if (step >= 0) {
      const track = steps[step][3]
      return (
        track.includes(a) &&
        track.includes(b) &&
        (step === 3 ? loop : step === 4 ? loop || a === 'mech' : !loop)
      )
    }
    if (selected) return a === selected || b === selected
    if (filter === 'all') return true
    if (filter === 'loop') return loop
    return (a === filter || b === filter || ['build-verify', 'verify-gate'].includes(a + '-' + b)) && !loop
  }
  function paint() {
    const map = pairs(),
      related = new Set()
    boxes = phone() ? portrait : landscape
    $('#arPaths').setAttribute('viewBox', phone() ? '0 0 390 620' : '0 0 1100 662')
    const curves = (phone() ? mobileRoutes : routes)
      .map(([a, b, d, x, y, loop, angle]) => {
        const key = a + '-' + b,
          count = map.get(key)?.length
        if (!count) return ''
        const on = pickRoute(a, b, loop)
        if (on) {
          related.add(a)
          related.add(b)
        }
        const color = loop ? '#fb947f' : stroke(a)
        const pos = d.match(/^M(\d+) (\d+)/),
          to = d.match(/(\d+) (\d+)$/)
        const end = to ? [+to[1], +to[2]] : [+pos[1], +d.split('V').at(-1)]
        const arrow =
          angle ?? (d.endsWith('V435') ? -90 : d.endsWith('V385') || d.endsWith('V273') ? 90 : loop ? 180 : 0)
        return `<g data-pair="${key}" class="ar-route ${loop ? 'feedback' : ''} ${on ? 'hot' : 'cold'}" style="--line:${color}" role="button" tabindex="0" aria-label="${esc(name(a))}到${esc(name(b))}，${count} 条交付">
      <title>${esc(name(a))} → ${esc(name(b))} · ${count} 条连线</title>
      <path class="ar-hit" d="${d}"/><path class="ar-stroke" d="${d}"/>
      <circle cx="${pos[1]}" cy="${pos[2]}" r="4.3"/>
      <g transform="translate(${end.join(' ')}) rotate(${arrow})"><path class="ar-arrow" d="M-10 -4 L-3 0 -10 4"/></g>
      ${x ? `<g class="ar-badge" transform="translate(${x} ${y})"><rect x="-11" y="-10" width="22" height="20" rx="7"/><text y="4.5" text-anchor="middle">${count}</text></g>` : ''}
    </g>`
      })
      .join('')
    $('#arPaths').innerHTML = curves
    $('#arNodes').innerHTML =
      ['系统定义', '并行设计', '集成验证', '试制交付']
        .map(
          (s, i) =>
            `<div class="ar-stage" style="left:${[12, 295, 584, 875][i]}px"><b>0${i + 1}</b>${s}<i></i></div>`
        )
        .join('') +
      groups
        .map((g, i) => {
          const id = g.id,
            list = participants(id),
            [l, t] = boxes[id]
          const dim = (filter !== 'all' || selected || step >= 0) && !related.has(id) && selected !== id
          const entries = list.slice(0, id === 'opt' ? 3 : 2)
          return `<div class="ar-unit ${dim ? 'ar-muted' : ''} ${selected === id ? 'picked' : ''}" data-team="${id}" style="left:${l}px;top:${t}px;--tint:${stroke(id)}">
    <button class="ar-unit-head" data-team-open="${id}" title="查看${esc(name(id))}的交付关系"><i>${art(id, 21)}</i><strong>${esc(name(id))}</strong>${art('next', 15)}</button>
    <div class="ar-role-list">${entries.map((c) => `<button data-agent="${c.id}" title="查看${esc(c.name)}的对话轮次"><b>${study.agents.some((a) => a.id === c.id) ? c.id : '＋'}</b><span>${esc(c.name)}</span><small>${c.turns.length} 轮</small></button>`).join('')}</div>
    <button data-team-open="${id}" class="ar-unit-foot"><span>${list.length > entries.length ? '另有 ' + (list.length - entries.length) + ' 个会话' : status[i]}</span><em>${list.reduce((n, c) => n + c.turns.reduce((p, t) => p + t.notes.filter((a) => canOutput(t, a)).length, 0), 0)} 项输出</em></button>
   </div>`
        })
        .join('')
    $('#arCounts').innerHTML =
      `<b>${w.cs.length}</b> 会话 <span>·</span> <b>${w.cs.reduce((n, c) => n + c.turns.length, 0)}</b> 轮次 <span>·</span> <b>${w.e.filter(activeEdge).length}</b> 条连线`
    $('#arFilters').innerHTML = Object.entries(filters)
      .map(
        ([key, value]) =>
          `<button data-filter-ar="${key}" aria-pressed="${key === filter && step < 0 && !selected}">${value}</button>`
      )
      .join('')
  }

  function inspector(html = '') {
    $('#arDetails').hidden = !html
    $('#arMainInfo').hidden = !!html
    if (html)
      $('#arDetails').innerHTML =
        `<div class="ar-panel-title"><button data-ar="overview">${art('back', 16)}项目概览</button><button title="关闭面板" data-ar="hide">${art('close', 17)}</button></div>` +
        html
    panel.scrollTop = 0
  }
  function showPanel() {
    panel.classList.add('visible')
  }
  const turnText = (x) => `${esc(x.c.name)} · 第 ${x.c.turns.indexOf(x.t) + 1} 轮`
  function transfers(list, limit = 16) {
    return (
      list
        .slice(0, limit)
        .map((e) => {
          const a = locate(e.a),
            b = locate(e.b)
          return `<button class="ar-transfer" data-src="${e.a}" data-dst="${e.b}">
       <span>${turnText(a)}</span><b>${esc(a.n.text)}</b>
       <span>${art('arrow', 15)}${turnText(b)}</span>
      </button>`
        })
        .join('') || '<p>当前没有已确认的交付。</p>'
    )
  }
  function detail(id, side = 'out') {
    pause()
    step = -1
    selected = id
    filter = 'all'
    const list = participants(id)
    const edges = w.e.filter(activeEdge),
      incoming = edges.filter((e) => teamOf(locate(e.b).c) === id && teamOf(locate(e.a).c) !== id)
    const outgoing = edges.filter((e) => teamOf(locate(e.a).c) === id && teamOf(locate(e.b).c) !== id)
    const inner = edges.filter((e) => teamOf(locate(e.a).c) === id && teamOf(locate(e.b).c) === id)
    const sections = { out: ['交付', outgoing], in: ['接收', incoming], inner: ['内部', inner] }
    paint()
    focusGraph(id)
    inspector(`<div class="ar-info" style="--tint:${stroke(id)}">
    <h2>${art(id, 24)}${esc(name(id))}</h2>
    <p>${esc(unit(id)?.memo || points[id])}</p>
    <button class="ar-cta" data-bloc="${id}">${art('board', 17)}在画布展开${art('open', 16)}</button>
    <h3>参与会话 <small>${list.length}</small></h3>
    ${list.map((c) => `<button class="ar-agent-item" data-agent="${c.id}">${art('chat', 16)}<span>${esc(c.name)}</span><small>${c.turns.length} 轮</small>${art('next', 15)}</button>`).join('')}
    <div class="ar-modes">${Object.entries(sections)
      .map(
        ([k, [title, rows]]) =>
          `<button data-side="${k}" aria-pressed="${k === side}">${title} ${rows.length}</button>`
      )
      .join('')}</div>
    ${transfers(sections[side][1], Infinity)}</div>`)
    showPanel()
  }
  function openPair(key) {
    const [a, b] = key.split('-'),
      list = pairs().get(key) || []
    pause()
    step = -1
    selected = a
    paint()
    inspector(`<div class="ar-info"><h2>${esc(name(a))} ${art('arrow')} ${esc(name(b))}</h2>
    <p>${list.length} 条有效连线。选中一项可在画布核对批注与接收轮次。</p>${transfers(list, Infinity)}</div>`)
    showPanel()
  }
  function renderProgress() {
    const example = step < 0
    $('#arProgress').innerHTML = `<div class="ar-info">
    <div class="ar-section-top"><h2>${example ? '试制进展' : '推进回放'}</h2><span class="ar-state">${example ? '待复测' : '步骤 ' + (step + 1) + ' / ' + steps.length}</span></div>
    ${
      example
        ? `<p>单目绿光微显示 · 衍射波导方案</p>
    <div class="ar-readings">
     <div><small>白场均匀性</small><b>84<em>%</em></b><span>↑ 12 个百分点</span></div>
     <div><small>眼盒范围</small><b>10 × 8</b><span>mm</span></div>
     <div><small>显示帧率</small><b>60</b><span>Hz</span></div>
    </div>
    <div class="ar-section-top ar-news"><h3>关键进展</h3><button data-ar="timeline">全部 6 步 ${art('next', 14)}</button></div>
    <div class="ar-timeline">${[
      [3, '首件偏暗，分组排查', 'P01 白场均匀性 72%，未达 80% 目标。'],
      [4, '结构改版与曝光同步', 'R2 支架复装，F2 固件消除采集条带。'],
      [5, 'P01 复测通过', '等待 P02 来料，完成独立复装验证。']
    ]
      .map(
        ([idx, title, text]) =>
          `<button data-step="${idx}"><i></i><b>${title}</b><span>${text}</span></button>`
      )
      .join('')}</div>`
        : `<div class="ar-ticks">${steps.map((s, i) => `<button data-step="${i}" title="${s[0]}" aria-label="第 ${i + 1} 步" class="${i <= step ? 'done' : ''}"></button>`).join('')}</div>
      <h3>${steps[step][0]}</h3><p>${steps[step][1]}</p>
      <button class="ar-agent-item" data-story-turn="${study.turn(steps[step][2])}">${art('chat')}查看对应轮次 ${art('open', 16)}</button>
      <div class="ar-stepper"><button data-ar="prev" ${step === 0 ? 'disabled' : ''}>${art('prev')}上一步</button><button data-ar="overview">退出回放</button><button data-ar="next" ${step === 5 ? 'disabled' : ''}>下一步${art('next')}</button></div>`
    }
    </div><div class="ar-ops">
    <button class="ar-cta" data-ar="play">${art(playing ? 'pause' : 'play', 16)}${playing ? '暂停回放' : example ? '回放协作过程' : step === 5 ? '重新回放' : '继续回放'}</button>
    <button class="ar-secondary" data-scene-pick="canvas">${art('board', 16)}打开织网画布${art('open', 15)}</button>
    <small>虚构项目 · 数据仅用于功能演示</small></div>`
  }
  function pause() {
    clearTimeout(playing)
    playing = 0
  }
  function showStep(index, auto = false) {
    pause()
    selected = ''
    step = index
    filter = 'all'
    if (auto && step < steps.length - 1) playing = setTimeout(() => showStep(step + 1, true), 4800)
    paint()
    inspector()
    renderProgress()
    showPanel()
    if (phone()) focusGraph(steps[step][3][0])
  }
  function showAll(kind = 'all') {
    pause()
    step = -1
    filter = kind
    selected = ''
    paint()
    inspector()
    renderProgress()
    panel.classList.remove('visible')
    if (phone() && ids.includes(kind)) focusGraph(kind)
  }
  function setScene(key) {
    pause()
    scene = key
    document.body.dataset.scene = key
    for (const el of $$('[data-scene-pick]')) el.setAttribute('aria-pressed', el.dataset.scenePick === key)
    if (sheet.open) sheet.close()
    if (modal.open) modal.close()
    menu.hidden = true
    panel.classList.remove('visible')
    if (key === 'network') {
      if (split) toggleSplit(false)
      showAll()
      fitGraph()
    } else {
      resizeBoard()
      if (originalSize && originalSize[0] !== view.clientWidth && w.id === study.main.id)
        fit(view.clientWidth < 700)
      originalSize = null
    }
  }
  async function overview() {
    if (!ready || busy || navigating) return
    if (w.id !== study.main.id) {
      await switchSpace(study.main.id)
      if (w.id !== study.main.id) return
    }
    cancel()
    stopSelection()
    setScene('network')
  }
  function canvas() {
    if (!ready || busy) return
    setScene('canvas')
  }
  function focusUnit(id) {
    canvas()
    const g = unit(id)
    if (!g) {
      fit()
      return toast('单元已拆分，当前展示全部画布。')
    }
    checkpoint()
    openParents(g)
    expand(g)
    chosen = g.id
    render()
    const frame = el(g),
      [x, y] = center(frame)
    const z = Math.min(
      1.06,
      (view.clientWidth - 72) / frame.offsetWidth,
      (view.clientHeight - 160) / frame.offsetHeight
    )
    zoomTo(x, y, Math.max(0.36, z))
  }
  function zoomTo(x, y, z) {
    cam = { x: view.clientWidth / 2 - x * z, y: view.clientHeight / 2 - y * z, z }
    update()
  }
  function showTurn(id) {
    canvas()
    const item = locate(id)
    if (!item) return toast('会话已隐藏，请在「添加卡片」中恢复。')
    checkpoint()
    if (item.t.ignored) item.c.hideIgnored = false
    focusTurn(item.t)
    const mark = $('[data-turn="' + id + '"]')
    if (mark) mark.animate([{ background: '#64e9c439' }, { background: 'transparent' }], { duration: 1550 })
  }
  function showEdge(from, to) {
    canvas()
    const a = locate(from),
      b = locate(to)
    if (!a || !b) return toast('会话已隐藏或移出当前画布。')
    checkpoint()
    for (const item of [a, b]) {
      openParents(item.c)
      reveal(item.c, item.t)
      item.c.hideIgnored = false
    }
    render()
    const A = $('[data-out="' + from + '"]'),
      B = $('[data-in="' + to + '"]')
    if (!A || !B) return toast('输出已暂停，可在批注旁重新确认。')
    const [x1, y1] = center(A),
      [x2, y2] = center(B)
    const z = Math.min(
      1.05,
      (view.clientWidth - 38) / (Math.abs(x1 - x2) + 660),
      (view.clientHeight - 120) / (Math.abs(y1 - y2) + 275)
    )
    zoomTo((x1 + x2) / 2, (y1 + y2) / 2, Math.max(0.18, z))
    for (const button of [A, B])
      button
        .closest('.turn')
        ?.animate([{ background: '#4ce4ba50' }, { background: '#4ce4ba08' }], { duration: 2600 })
    tell(turnTextPlain(a) + ' → ' + turnTextPlain(b))
  }
  function turnTextPlain(item) {
    return item.c.name + ' 第 ' + (item.c.turns.indexOf(item.t) + 1) + ' 轮'
  }
  function dialog(title, body, extra = '') {
    pause()
    focusEl = document.activeElement
    sheet.className = extra
    sheet.innerHTML = `<div class="ar-sheet-head"><h2 id="arSheetTitle">${title}</h2><button data-ar="close" aria-label="关闭">${art('close', 19)}</button></div><div class="ar-sheet-body">${body}</div>`
    if (!sheet.open) sheet.showModal()
    sheet.querySelector('.ar-sheet-body').scrollTop = 0
  }
  function toggleSplit(next) {
    split = next
    document.body.classList.toggle('ar-split', split)
    $('#arReader').hidden = !split
    $('#full').hidden = !split
    $('[data-ar=split]').setAttribute('aria-pressed', String(split))
    resizeBoard()
    if (split) {
      refreshReader()
      if (currentTurn) showTurn(currentTurn)
    } else if (w.cs.length) fit()
  }
  function refreshReader(changed = false) {
    if (changed && scene === 'network' && ready && w.id === study.main.id) paint()
    if (!split) return
    const id = locate(currentTurn)?.t.id || w.cs.find((c) => c.live)?.turns[0]?.id || w.cs[0]?.turns[0]?.id
    if (id) thread(id, true)
    else {
      currentTurn = ''
      $('#arReader').innerHTML =
        '<div class="ar-sheet-head">示例工作区</div><p>先添加会话，再点击轮次查看示例。</p>'
    }
  }
  function thread(id, passive = false) {
    const item = locate(id)
    if (!item) return false
    const { c, t } = item
    const position = c.turns.indexOf(t)
    const history = c.source === 'chat' && !c.live
    const raw = study.spaces.find((s) => s.id === w.id).source.find((x) => x.id === c.id)
    if (raw) raw.live = true
    if (history) c.live = true
    if (!t.read && !passive && !navigating && !busy) {
      checkpoint()
      t.read = true
      reveal(c, t)
      render()
    } else if (history && !busy) render()
    currentTurn = id
    const head = `<div class="ar-chatbar"><span>${history ? '已模拟「在工作树中恢复」' : '示例会话'} · 第 ${position + 1} / ${c.turns.length} 轮</span>
    <button data-thread="${c.turns[position - 1]?.id || ''}" aria-label="上一轮" ${position ? '' : 'disabled'}>${art('prev', 16)}</button>
    <button data-thread="${c.turns[position + 1]?.id || ''}" aria-label="下一轮" ${position + 1 < c.turns.length ? '' : 'disabled'}>${art('next', 16)}</button></div>`
    const entries = c.turns
      .map((row, i) => {
        const edges = w.e.filter((e) => activeEdge(e) && locate(e.a).t === row)
        return `<article data-chat-id="${row.id}" ${i === position ? 'aria-current="true"' : ''}>
       <small>轮次 ${String(i + 1).padStart(2, '0')}　·　${row.ignored ? '已忽略' : row.notes.length ? '已批注' : row.read || i === position ? '已读' : '待阅读'}</small>
       <h3>${esc(row.prompt)}</h3>
       ${row.notes.map((n) => `<p>${art(canOutput(row, n) ? 'tick' : 'chat', 15)}${esc(n.text)}</p>`).join('')}
       ${edges.length ? `<div class="ar-chips">${edges.map((e) => `<button data-thread="${e.b}">${art('arrow', 13)}${turnText(locate(e.b))}</button>`).join('')}</div>` : ''}
       <button class="ar-edit" data-locate="${row.id}">在画布定位 ${art('open', 14)}</button>
      </article>`
      })
      .join('')
    const title = esc(c.name) + ' <small>虚构对话</small>'
    const surface = split ? $('#arReader') : sheet
    if (split) {
      surface.innerHTML =
        '<div class="ar-sheet-head"><h2>' +
        title +
        '</h2><button data-ar="split">' +
        art('expand', 16) +
        '整页画布</button></div><div class="ar-sheet-body">' +
        head +
        entries +
        '</div>'
    } else dialog(title, head + entries, 'ar-thread')
    const row = surface.querySelector('[aria-current=true]')
    if (!row) return false
    const area = surface.querySelector('.ar-sheet-body')
    area.scrollTop += row.getBoundingClientRect().top - area.getBoundingClientRect().top - 66
    return row.dataset.chatId === id
  }

  function guide() {
    const lessons = [
      [
        '回放',
        '并行推进与复测',
        '逐步观察首件从方案冻结、三线分工到返工评审。图谱数字是当前有效的交付数量，点击连线可查批注。'
      ],
      [
        '定位',
        '阅读与批注',
        '点击提示词或编号打开示例原聊天。Alt 点编号切换已读，点 ＋ 添加批注。一个轮次能保留多条批注。'
      ],
      [
        '连线',
        '多路推进',
        '点批注右侧 ✓ 启用输出，拖到任一轮左侧输入。可一对多、同卡回线或跨单元。暂停输出会保留原连线。'
      ],
      [
        '忽略',
        '搁置与恢复',
        '选择闭眼图标或批注旁的 × 暂停整轮。点睁眼图标恢复。通过 ⋯ 隐藏或显示已忽略的轮次。'
      ],
      [
        '汇总',
        '多层工作单元',
        '展开光学引擎，继续展开微显示与准直。收起单元后点击分类向下同步。汇总端口可选具体输入输出，合并线可逐条断开。'
      ],
      [
        '编组',
        '组合与拆分',
        '在交接画布按 Shift 框选或 Ctrl 多选同层会话。按 Ctrl + G 组合。拖动标题加入单元，点移出按钮脱离。图标、名称和备注可编辑。'
      ],
      [
        '布局',
        '平移、缩放与回退',
        '滚轮缩放、空格拖动或点击小地图。F 适应画布，V 选择，H 平移。自动布局可独立撤回。Ctrl + Z 撤销，Ctrl + Shift + Z 重做。'
      ],
      [
        '工作区',
        '导入、隐藏与草稿',
        '左上角切换三个示例空间。导入只刷新内置数据。用 ⋯ 重命名或隐藏独立卡片，再从添加卡片菜单恢复。空白空间可建草稿。'
      ],
      [
        '视图',
        '模拟侧栏与整页切换',
        '桌面宽屏可把聊天与画布并排，点击轮次对照原对话。点「整页画布」返回，操作仍保留。窄屏以对话框显示。'
      ],
      [
        '交接',
        '从批注追踪接收方',
        '打开光学计量会话，沿首件偏暗批注下方的箭头进入下一位 Agent。批注复核后可在画布断开或重接。'
      ]
    ]
    dialog(
      '功能指南',
      `<p class="ar-intro">所有样机、Agent 对话和读数均为虚构。跳转与恢复在本页模拟，演示不会访问本机 Orca。${arHost.persistent ? '编辑只保存在此浏览器的演示存储中。' : '当前浏览器仅支持临时编辑。'}</p>
       <div class="ar-lessons">${lessons.map(([verb, title, text], i) => `<button data-lesson="${i}"><small>0${i + 1}　${verb}</small><b>${title}${art('open', 15)}</b><span>${text}</span></button>`).join('')}</div>`,
      'ar-guide'
    )
  }
  async function lesson(i) {
    sheet.close()
    if (i === 0) {
      await overview()
      showStep(0)
      return
    }
    if ([5, 7].includes(i)) {
      canvas()
      await switchSpace(i === 5 ? 'p02' : 'practice')
      if (i === 7) workspaces()
      else fit()
      return
    }
    if (w.id !== study.main.id) await switchSpace(study.main.id)
    if (i === 8) {
      canvas()
      if (small()) thread(study.turn(12.1))
      else toggleSplit(true)
      return
    }
    if (i === 9) {
      thread(study.turn(12.1))
      return
    }
    if (i === 4) focusUnit('opt')
    else if (i === 6) {
      canvas()
      fit()
    } else showTurn(study.turn([0, 4.4, 12.1, 2.3][i]))
  }
  const commands = {
    split() {
      toggleSplit(!split)
    },
    find() {
      canvas()
      search()
    },
    guide,
    overview: () => showAll(),
    hide: () => {
      showAll()
      panel.classList.remove('visible')
    },
    reset() {
      dialog(
        '复原 AR 演示',
        '<p>将清除本演示三个示例工作区的本地编辑、草稿和视野。正式插件的画布不受影响。</p><div class="ar-ask"><button data-ar="close">取消</button><button class="ar-cta" data-ar="confirm">复原示例</button></div>'
      )
    },
    confirm() {
      arHost.reset()
    },
    close() {
      sheet.close()
    },
    fit: fitGraph,
    one: () => magnify(1),
    plus: () => magnify(scale * 1.2),
    minus: () => magnify(scale / 1.2),
    panel() {
      showPanel()
    },
    edges() {
      canvas()
      edgeList()
    },
    play() {
      if (playing) {
        pause()
        renderProgress()
      } else showStep(step === 5 || step < 0 ? 0 : step, true)
    },
    next: () => showStep(Math.min(5, step + 1)),
    prev: () => showStep(Math.max(0, step - 1)),
    timeline() {
      dialog(
        '协作过程',
        steps
          .map(
            ([title, text], i) =>
              `<button class="ar-tile" data-step="${i}"><small>0${i + 1}</small><b>${title}</b><span>${text}</span></button>`
          )
          .join('')
      )
    }
  }
  function click(event) {
    const button = event.target.closest('button,[data-pair]')
    if (!button || button.disabled) return
    const d = button.dataset
    if (d.ar === 'reset' || d.ar === 'confirm' || d.ar === 'close') {
      commands[d.ar]()
      return
    }
    if (!ready || busy) return
    if (d.ar) commands[d.ar]?.()
    else if (d.scenePick) d.scenePick === 'canvas' ? canvas() : overview()
    else if (d.filterAr) showAll(d.filterAr)
    else if (d.teamOpen) detail(d.teamOpen)
    else if (d.side) detail(selected, d.side)
    else if (d.bloc) focusUnit(d.bloc)
    else if (d.agent) {
      const c = getCard(d.agent)
      if (!c?.turns?.length) return
      thread(c.turns.find((t) => t.notes.length && !t.ignored)?.id || c.turns[0].id)
    } else if (d.pair) openPair(d.pair)
    else if (d.step != null) {
      sheet.close()
      showStep(+d.step)
    } else if (d.storyTurn || d.thread) thread(d.storyTurn || d.thread)
    else if (d.locate) showTurn(d.locate)
    else if (d.src) showEdge(d.src, d.dst)
    else if (d.lesson != null) lesson(+d.lesson)
  }
  for (const node of [$('#arNav'), network, sheet, $('#arReader')]) node.addEventListener('click', click)
  sheet.addEventListener('click', (e) => {
    if (e.target !== sheet) return
    const b = sheet.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) sheet.close()
  })
  sheet.addEventListener('close', () => {
    if (scene === 'network' && step >= 0 && !playing) renderProgress()
    if (focusEl?.isConnected && focusEl.getClientRects().length) focusEl.focus({ preventScroll: true })
    focusEl = null
  })
  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const box = viewport.getBoundingClientRect()
      magnify(scale * Math.exp(-e.deltaY * 0.0014), e.clientX - box.left, e.clientY - box.top)
    },
    { passive: false }
  )
  viewport.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button,[data-pair]')) return
    if (small()) panel.classList.remove('visible')
    shift = { x: e.clientX - tx, y: e.clientY - ty }
    viewport.setPointerCapture(e.pointerId)
  })
  viewport.addEventListener('pointermove', (e) => {
    if (!shift) return
    tx = e.clientX - shift.x
    ty = e.clientY - shift.y
    fitMode = false
    transform()
  })
  viewport.addEventListener('lostpointercapture', () => (shift = null))
  window.addEventListener(
    'keydown',
    (e) => {
      if (sheet.open) {
        e.stopImmediatePropagation()
        return
      }
      if (scene !== 'network' || modal.open) return
      e.stopImmediatePropagation()
      const k = e.key.toLowerCase()
      if (k === 'escape') showAll()
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (k === 'f') fitGraph()
      if (k === '/') {
        e.preventDefault()
        commands.find()
      }
      if ((k === 'enter' || k === ' ') && e.target.dataset.pair) {
        e.preventDefault()
        openPair(e.target.dataset.pair)
      }
    },
    true
  )
  window.addEventListener('resize', () => {
    if (split && small()) toggleSplit(false)
    if (scene !== 'network') return
    if ((boxes === portrait) !== phone()) {
      paint()
      fitGraph()
    } else if (fitMode) fitGraph()
  })
  function boot() {
    if (!ready) return
    colors.splice(0, colors.length, ...study.palette)
    originalSize = [view.clientWidth, view.clientHeight]
    $('#full').onclick = () => toggleSplit(false)
    $('#full').title = '返回整页画布'
    render()
    setScene('network')
    if (!arHost.persistent) toast('浏览器存储不可用，本次编辑仅临时保留。')
  }
  for (const e of $$('[data-art]')) e.innerHTML = art(e.dataset.art)
  return { boot, canvas, thread, refreshReader }
})()
