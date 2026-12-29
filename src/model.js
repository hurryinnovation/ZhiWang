// Round-trip only personal edits. Prompt text from Orca stays in the current frame's memory.
globalThis.ZhiwangModel = (() => {
  const check = (value) => {
    if (!value) throw new Error('画布版本或数据格式异常，已停止写入')
  }
  const idOK = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
  const pointOK = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)
  const cameraOK = (p) => pointOK(p) && Number.isFinite(p.z) && p.z > 0 && p.z <= 3
  const unique = (list, get) => new Set(list.map(get)).size === list.length
  function validate(m, workspace) {
    check(
      m?.schema === 1 &&
        m.id === workspace &&
        Array.isArray(m.cards) &&
        Array.isArray(m.units) &&
        Array.isArray(m.e)
    )
    const ids = new Set()
    const accept = (id) => {
      check(idOK(id) && !ids.has(id))
      ids.add(id)
    }
    for (const c of m.cards) {
      accept(c.id)
      check(pointOK(c) && Number.isInteger(c.color) && c.color >= 0 && c.color < 4)
      check(Array.isArray(c.show) && c.show.every((n) => [0, 1, 2].includes(n)) && Array.isArray(c.turns))
      check(c.icon == null || typeof c.icon === 'string')
      check(c.alias == null || typeof c.alias === 'string')
      for (const t of c.turns) {
        accept(t.id)
        if (c.local) check(typeof t.prompt === 'string')
        check(Array.isArray(t.notes))
        for (const n of t.notes) {
          accept(n.id)
          check(typeof n.text === 'string')
        }
      }
    }
    for (const g of m.units) {
      accept(g.id)
      check(
        pointOK(g) &&
          pointOK(g.home) &&
          Array.isArray(g.members) &&
          g.members.length > 1 &&
          unique(g.members, (x) => x) &&
          g.members.every(idOK) &&
          typeof g.name === 'string'
      )
      check(!g.places || g.members.every((id) => pointOK(g.places[id])))
      check(!g.icon || typeof g.icon === 'string')
    }
    for (const link of m.e) check(idOK(link.a) && idOK(link.b))
    if (m.previous) check(cameraOK(m.previous.cam) && Object.values(m.previous.positions).every(pointOK))
  }

  function splitLinks(w, edges) {
    const outputs = new Set(),
      inputs = new Set()
    for (const c of w.cs)
      for (const t of c.turns) {
        inputs.add(t.id)
        for (const n of t.notes) outputs.add(n.id)
      }
    w.e = []
    w.parked = []
    for (const edge of edges) (outputs.has(edge.a) && inputs.has(edge.b) ? w.e : w.parked).push(edge)
  }

  function restore(space, source, serialized, camera) {
    const m = serialized ? JSON.parse(serialized) : { schema: 1, id: space.id, cards: [], e: [], units: [] }
    validate(m, space.id)
    const w = {
      id: space.id,
      name: space.label || space.name,
      cs: [],
      hidden: [],
      absent: [],
      units: [],
      waiting: [],
      cam: cameraOK(camera) ? camera : null,
      previous: m.previous,
      anchor: m.anchor,
      issues: source.issues || []
    }
    const existing = new Map(m.cards.map((c) => [c.id, c]))
    const raw = new Map(source.cards.map((c) => [c.id, c]))
    const hydrate = (src, saved) => {
      const edits = new Map((saved?.turns || []).map((t) => [t.id, t]))
      const turns = src.turns.map((t) => {
        const prior = edits.get(t.id)
        edits.delete(t.id)
        return { id: t.id, prompt: t.prompt, read: !!prior?.read, notes: prior?.notes || [] }
      })
      const title = saved?.alias || src.name
      const c = {
        id: src.id,
        name: title,
        alias: saved?.alias,
        title: src.name,
        color: saved?.color ?? w.cs.length % 4,
        model: src.model,
        source: src.source,
        live: src.live,
        limited: src.limited,
        local: !!saved?.local,
        icon: saved?.icon,
        x: saved?.x ?? 0,
        y: saved?.y ?? 0,
        show: saved?.show || (source.cards.length <= 3 ? [0, 1, 2] : [2]),
        turns,
        missing: [...edits.values()]
      }
      if (!saved && m.cards.length) c.fresh = true
      ;(saved?.hidden ? w.hidden : w.cs).push(c)
    }
    // Preserve the user's card order even when the most recent conversation changes.
    for (const saved of m.cards) {
      if (saved.local)
        hydrate(
          { id: saved.id, name: saved.name, turns: saved.turns, source: 'draft', model: '本地草稿' },
          saved
        )
      else if (raw.has(saved.id)) hydrate(raw.get(saved.id), saved)
      else w.absent.push(saved)
    }
    for (const src of source.cards) if (!existing.has(src.id)) hydrate(src)
    const members = new Set(),
      visible = new Set(w.cs.map((c) => c.id))
    for (const g of m.units) {
      if (g.members.some((id) => members.has(id))) continue
      if (g.members.every((id) => visible.has(id))) {
        w.units.push(g)
        for (const id of g.members) members.add(id)
      } else w.waiting.push(g)
    }
    splitLinks(w, m.e)
    if (!m.cards.length) w.cam = null
    return w
  }

  function serialize(w) {
    const pack = (c, hidden) => ({
      id: c.id,
      local: !!c.local,
      hidden,
      name: c.local ? c.name : undefined,
      alias: c.alias,
      color: c.color,
      icon: c.icon,
      x: c.x,
      y: c.y,
      show: c.show,
      turns: c.turns
        .filter((t) => c.local || t.read || t.notes.length)
        .map((t) => ({
          id: t.id,
          prompt: c.local ? t.prompt : undefined,
          read: !!t.read,
          notes: t.notes
        }))
        .concat(c.missing || [])
    })
    const m = {
      schema: 1,
      id: w.id,
      cards: [...w.cs.map((c) => pack(c, false)), ...w.hidden.map((c) => pack(c, true)), ...w.absent],
      units: [...w.units, ...w.waiting],
      previous: w.previous,
      anchor: w.anchor,
      e: [...w.e, ...w.parked]
    }
    validate(m, w.id)
    return JSON.stringify(m)
  }

  function hideCard(w, card) {
    if (!w.cs.includes(card) || w.units.some((g) => g.members.includes(card.id))) return false
    w.hidden.push(card)
    w.cs = w.cs.filter((c) => c !== card)
    splitLinks(w, [...w.e, ...w.parked])
    return true
  }
  function unhide(w, id) {
    const i = w.hidden.findIndex((c) => c.id === id)
    if (i === -1) return null
    const [card] = w.hidden.splice(i, 1)
    w.cs.push(card)
    splitLinks(w, [...w.e, ...w.parked])
    return card
  }
  return { restore, serialize, hideCard, unhide, cameraOK }
})()
