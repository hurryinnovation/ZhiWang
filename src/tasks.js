// Worker and panel share the calendar and the shape of each task. Old flat rows stay valid.
globalThis.ZhiwangTasks = (() => {
  const DAY_MS = 86400000
  function localDay(date = new Date()) {
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS
  }
  function taskDate(day) {
    return new Date(day * DAY_MS).toISOString().slice(0, 10)
  }
  function validDue(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value) || value.startsWith('0000')) return ''
    const day = Date.parse(value + 'T00:00:00Z') / DAY_MS
    return Number.isInteger(day) && taskDate(day) === value ? value : ''
  }
  function deadline(due, day = localDay()) {
    const days = Date.parse(due + 'T00:00:00Z') / DAY_MS - day
    const level = days <= 3 ? 'red' : days <= 7 ? 'yellow' : 'green'
    const left =
      days < 0 ? '逾期 ' + -days + ' 天' : days === 0 ? '今天' : days === 1 ? '明天' : '剩 ' + days + ' 天'
    const date = Number(due.slice(5, 7)) + '月' + Number(due.slice(8)) + '日'
    return { level, left, date }
  }

  // 老清单只有 text 和 done。父任务的勾选状态由直属子项推导。
  function withChildren(item, children) {
    return {
      ...item,
      children,
      done: children.length ? children.every((c) => c.done) : item.done,
      collapsed: !!(children.length && item.collapsed)
    }
  }
  function readTasks(items) {
    return items
      .filter((item) => typeof item?.text === 'string' && item.text.trim())
      .map((item) => {
        const children = Array.isArray(item.children) ? readTasks(item.children) : []
        return withChildren(
          {
            text: item.text,
            done: item.done === true,
            due: validDue(item.due),
            collapsed: item.collapsed === true
          },
          children
        )
      })
  }

  function pack(rows, invalid) {
    if (!Array.isArray(rows)) invalid()
    return rows.map((item) => {
      if (
        typeof item?.text !== 'string' ||
        !item.text.trim() ||
        item.text.length > 120 ||
        typeof item.done !== 'boolean' ||
        (item.due !== undefined && item.due !== validDue(item.due)) ||
        (item.collapsed !== undefined && typeof item.collapsed !== 'boolean')
      )
        invalid()
      const { text, done, due, collapsed } = item
      const row = { text, done }
      if (due) row.due = due
      if (item.children !== undefined) {
        const children = pack(item.children, invalid)
        if (children.length) {
          row.children = children
          row.done = children.every((child) => child.done)
          if (collapsed) row.collapsed = true
        }
      }
      return row
    })
  }
  return { localDay, taskDate, validDue, deadline, withChildren, readTasks, pack }
})()
