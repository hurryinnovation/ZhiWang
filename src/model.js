// Round-trip only personal edits. Prompt text from Orca stays in the current frame's memory.
globalThis.ZhiwangModel = (() => {
  const check = (value) => {
    if (!value) throw new Error('画布版本或数据格式异常，已停止写入')
  }
  const idOK = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
  const pointOK = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)
  const cameraOK = (p) => pointOK(p) && Number.isFinite(p.z) && p.z > 0 && p.z <= 3
  const optionalFlag = (v) => v === undefined || typeof v === 'boolean'
  const categories = (list) =>
    Array.isArray(list) && list.every((n) => [0, 1, 2].includes(n)) && new Set(list).size === list.length

  // A card or nested unit can have only one parent. Walking down from roots also
  // rejects cycles without recursing through a potentially corrupt saved graph.
  function unitOrder(cards, units) {
    const byId = new Map(units.map((g) => [g.id, g]))
    const cardIds = new Set(cards.map((c) => c.id))
    const members = new Set()
    for (const group of units) {
      for (const id of group.members) {
        check((byId.has(id) || cardIds.has(id)) && !members.has(id))
        members.add(id)
      }
    }
    const ordered = units.filter((g) => !members.has(g.id))
    for (const group of ordered) {
      for (const id of group.members) if (byId.has(id)) ordered.push(byId.get(id))
    }
    check(ordered.length === units.length)
    return ordered.reverse()
  }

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
      check(categories(c.show) && optionalFlag(c.hideIgnored) && Array.isArray(c.turns))
      check(c.icon == null || typeof c.icon === 'string')
      check(c.alias == null || typeof c.alias === 'string')
      for (const t of c.turns) {
        accept(t.id)
        if (c.local) check(typeof t.prompt === 'string')
        check(Array.isArray(t.notes) && optionalFlag(t.ignored))
        for (const n of t.notes) {
          accept(n.id)
          check(typeof n.text === 'string' && optionalFlag(n.approved))
        }
      }
    }
    for (const g of m.units) {
      accept(g.id)
      check(
        pointOK(g) &&
          (g.home == null || pointOK(g.home)) &&
          Array.isArray(g.members) &&
          g.members.length > 0 &&
          g.members.every(idOK) &&
          typeof g.name === 'string'
      )
      check(g.color == null || (Number.isInteger(g.color) && g.color >= 0 && g.color < 8))
      check((g.show == null || categories(g.show)) && optionalFlag(g.hideIgnored) && optionalFlag(g.expanded))
      if (g.controls != null) {
        check(
          typeof g.controls === 'object' &&
            !Array.isArray(g.controls) &&
            Object.entries(g.controls).every(
              ([key, value]) => ['0', '1', '2', 'hideIgnored'].includes(key) && typeof value === 'boolean'
            )
        )
      }
      // A newly attached member has no manual position until the next drag.
      if (g.places != null) {
        check(
          typeof g.places === 'object' &&
            !Array.isArray(g.places) &&
            Object.entries(g.places).every(([id, p]) => g.members.includes(id) && pointOK(p))
        )
      }
      check(!g.icon || typeof g.icon === 'string')
    }
    for (const link of m.e) check(idOK(link.a) && idOK(link.b))
    if (m.previous) check(cameraOK(m.previous.cam) && Object.values(m.previous.positions).every(pointOK))
    return unitOrder(m.cards, m.units)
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

  function splitUnits(w, units, ordered) {
    // Evaluate children before parents, retaining the stored order for the UI.
    const visible = new Set(w.cs.map((c) => c.id))
    for (const g of ordered) if (g.members.every((id) => visible.has(id))) visible.add(g.id)
    w.units = []
    w.waiting = []
    for (const g of units) (visible.has(g.id) ? w.units : w.waiting).push(g)
  }

  function restore(space, source, serialized, camera) {
    const m = serialized ? JSON.parse(serialized) : { schema: 1, id: space.id, cards: [], e: [], units: [] }
    const ordered = validate(m, space.id)
    // Old snapshots had no review flag. Preserve wired outputs, including those
    // parked for missing sessions. An explicit false always keeps a wire paused.
    const wired = new Set(m.e.map((edge) => edge.a))
    for (const card of m.cards)
      for (const turn of card.turns) for (const note of turn.notes) note.approved ??= wired.has(note.id)
    const w = {
      id: space.id,
      name: space.label || space.name,
      cs: [],
      hidden: [],
      absent: [],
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
        return {
          id: t.id,
          prompt: t.prompt,
          read: !!prior?.read || !!prior?.notes.length,
          ignored: !!prior?.ignored,
          notes: prior?.notes || []
        }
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
        hideIgnored: !!saved?.hideIgnored,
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
    splitUnits(w, m.units, ordered)
    splitLinks(w, m.e)
    if (!m.cards.length) w.cam = null
    return w
  }

  function packUnits(w, cards) {
    if (!w.waiting.length) return w.units
    // An available child of a parked unit can be regrouped or dissolved before
    // its siblings return. Keep only the old memberships that are still valid.
    const claimed = new Set(w.units.flatMap((g) => g.members))
    const known = new Set([...cards, ...w.units, ...w.waiting].map((node) => node.id))
    const waiting = w.waiting.map((g) => {
      const members = g.members.filter((id) => known.has(id) && !claimed.has(id))
      if (members.length === g.members.length) return g
      const places =
        g.places && Object.fromEntries(Object.entries(g.places).filter(([id]) => members.includes(id)))
      return { ...g, members, places }
    })
    return [...w.units, ...waiting]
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
      hideIgnored: c.hideIgnored ?? false,
      turns: c.turns
        .filter((t) => c.local || t.read || t.ignored || t.notes.length)
        .map((t) => ({
          id: t.id,
          prompt: c.local ? t.prompt : undefined,
          read: !!t.read,
          ignored: t.ignored ?? false,
          notes: t.notes
        }))
        .concat(c.missing || [])
    })
    const cards = [...w.cs.map((c) => pack(c, false)), ...w.hidden.map((c) => pack(c, true)), ...w.absent]
    const m = {
      schema: 1,
      id: w.id,
      // A sidebar can mark the first turn read before the editor has measured the cards.
      needsLayout: w.needsLayout || undefined,
      cards,
      units: packUnits(w, cards),
      previous: w.previous,
      anchor: w.anchor,
      e: [...w.e, ...w.parked]
    }
    validate(m, w.id)
    return JSON.stringify(m)
  }

  // A collapsed unit filters its inputs independently. Reveal only the path
  // that contains the changed turn, leaving inherited controls and siblings alone.
  function revealReview(units, card, status) {
    let node = card
    while (node) {
      if (!node.expanded) {
        const show = (node.show ??= [0, 1, 2])
        if (!show.includes(status)) show.push(status)
      }
      node = units.find((g) => g.members.includes(node.id))
    }
  }

  function located({ id, card, turnId }, result) {
    return (
      result?.opened === true &&
      result.active === true &&
      result.key === id &&
      result.chat === true &&
      result.cardId === card &&
      result.located === true &&
      result.turnId === turnId
    )
  }

  // An editor may be gone by the time Orca selects the message. Patch the
  // sparse overlay without importing the prompt or replacing unrelated edits.
  function markLocated(content, id, cardId, turnId) {
    if (!content) return null
    const board = JSON.parse(content)
    validate(board, id)
    const card = board.cards.find((c) => c.id === cardId && !c.local && !c.hidden)
    if (!card) return null
    const turn = card.turns.find((t) => t.id === turnId)
    if (turn?.read || turn?.notes.length) return null
    if (turn) turn.read = true
    else card.turns.push({ id: turnId, read: true, ignored: false, notes: [] })
    revealReview(board.units, card, 1)
    validate(board, id)
    return JSON.stringify(board)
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
    if (w.waiting.length) {
      const cards = [...w.cs, ...w.hidden, ...w.absent]
      const units = packUnits(w, cards)
      splitUnits(w, units, unitOrder(cards, units))
    }
    splitLinks(w, [...w.e, ...w.parked])
    return card
  }
  return { restore, serialize, revealReview, located, markLocated, hideCard, unhide, cameraOK }
})()
