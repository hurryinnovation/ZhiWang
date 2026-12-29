// Offline host for this file only. It has no Orca bridge, CLI or network access.
const arHost = (() => {
  const prefix = 'zhiwang:ar-eyewear:evt02:v1:'
  const events = new Map(),
    memory = new Map()
  let persistent = false,
    active = study.main.id
  try {
    localStorage.setItem(prefix + 'check', '1')
    localStorage.removeItem(prefix + 'check')
    persistent = true
  } catch {}
  function key(id, type = 'doc') {
    return prefix + id + ':' + type
  }
  function read(id, type) {
    const k = key(id, type)
    const value = persistent ? localStorage.getItem(k) : memory.get(k)
    return value ? JSON.parse(value) : null
  }
  function write(id, type, data) {
    const k = key(id, type),
      value = JSON.stringify(data)
    if (persistent) localStorage.setItem(k, value)
    else memory.set(k, value)
  }
  function on(event, fn) {
    if (!events.has(event)) events.set(event, new Set())
    events.get(event).add(fn)
    return { dispose: () => events.get(event)?.delete(fn) }
  }
  function fire(event, data) {
    for (const fn of events.get(event) || []) fn(data)
  }
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith(prefix) || !e.key.endsWith(':doc') || !e.newValue) return
    const id = e.key.slice(prefix.length, -4)
    try {
      const { rev, writer } = JSON.parse(e.newValue)
      fire('board.changed', { id, rev, writer })
    } catch {}
  })
  function state(space) {
    return read(space.id) || { rev: 0, content: JSON.stringify(space.state) }
  }
  function reset() {
    for (const space of study.spaces) {
      let rev = 0
      try {
        rev = state(space).rev
      } catch {}
      write(space.id, 'doc', { rev: rev + 1, content: JSON.stringify(space.state), writer: 'reset' })
      write(space.id, 'view', null)
    }
    location.reload()
  }
  async function request(name, input = {}) {
    if (name === 'projects.list')
      return {
        surface: 'editor',
        projects: 2,
        remote: 0,
        spaces: study.spaces.map(({ id, name, label, branch, project, source }) => ({
          id,
          name,
          label,
          branch,
          project,
          active: active === id,
          summary: { cards: source.length, turns: source.reduce((count, c) => count + c.turns.length, 0) }
        }))
      }
    const space = study.spaces.find((s) => s.id === input.id)
    if (!space) throw Error('Unknown example')
    const id = space.id
    if (name === 'board.load') {
      active = id
      const data = {
        source: { cards: space.source, mode: 'demo', issues: [] },
        state: state(space),
        camera: read(id, 'view')
      }
      return { chunk: JSON.stringify(data), more: null }
    }
    if (name === 'board.save') {
      const update = () => {
        const current = state(space)
        if (input.rev !== current.rev) return { conflict: true, rev: current.rev }
        const rev = current.rev + 1
        write(id, 'doc', { rev, content: input.content, writer: input.writer })
        requestAnimationFrame(() => arApp.refreshReader(true))
        return { rev }
      }
      return persistent && navigator.locks ? navigator.locks.request(key(id), update) : update()
    }
    if (name === 'camera.save') {
      write(id, 'view', input.cam)
      return { saved: true }
    }
    if (name === 'workspace.open') {
      const card = space.source.find((c) => c.id === input.card)
      if (!card && input.turnId) return { opened: false, error: '此轮不属于示例会话' }
      if (!card) {
        arApp.canvas()
        return { opened: true }
      }
      const turn = card.turns.find((t) => t.id === input.turnId) || (!input.turnId && card.turns[0])
      if (!turn || !arApp.thread(turn.id)) return { opened: false, error: '示例轮次已变化' }
      return {
        opened: true,
        key: id,
        active: true,
        chat: true,
        cardId: card.id,
        located: true,
        turnId: turn.id
      }
    }
    throw Error('Offline action unavailable')
  }
  return {
    plugin: { on, request },
    on,
    reset,
    persistent,
    document: { get: async () => ({ content: { kind: 'text', text: '' } }) }
  }
})()
