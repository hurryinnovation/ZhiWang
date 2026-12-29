import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { setTimeout as wait } from 'node:timers/promises'
import { createDesktop } from './desktop.mjs'

function setup(t, options = {}) {
  const children = []
  function start() {
    const proc = new EventEmitter()
    proc.stdin = new PassThrough()
    proc.stdout = new PassThrough()
    proc.kill = () => {
      proc.killed = true
    }
    children.push(proc)
    return proc
  }
  const desktop = createDesktop({ start, ...options })
  t.after(desktop.stop)
  return { desktop, children }
}

test('one helper receives distinct JSON lines and rejects overlapping requests', async (t) => {
  const { desktop, children } = setup(t)
  desktop.warm()
  desktop.warm()
  const [proc] = children
  const target = { text: '演示 "quoted"\n$test', index: 1 }
  const first = desktop.navigate(target)
  assert.equal(await desktop.navigate({}), 'unavailable')
  assert.equal(proc.stdin.read().toString(), JSON.stringify(target) + '\n')
  proc.stdout.write('requested\r\n')
  assert.equal(await first, 'requested')
  const next = desktop.navigate({ index: 2 })
  assert.deepEqual(JSON.parse(proc.stdin.read()), { index: 2 })
  proc.stdout.write('located\n')
  assert.equal(await next, 'located')
  assert.equal(children.length, 1)
})

test('timeouts never replay restores and a late reply cannot satisfy the next request', async (t) => {
  const { desktop, children } = setup(t, { timeoutMs: 15 })
  const first = desktop.navigate({ open: false })
  await wait(45)
  assert.equal(await first, 'unavailable')
  assert.equal(children.length, 1)
  assert.equal(children[0].killed, true)
  const next = desktop.navigate({ open: true })
  children[0].stdout.write('located\n')
  children[0].emit('close')
  children[1].stdout.write('changed\n')
  assert.equal(await next, 'changed')
})

test('idle, shutdown and failed helpers release state', async (t) => {
  const { desktop, children } = setup(t, { idleMs: 15 })
  desktop.warm()
  await wait(45)
  assert.equal(children[0].killed, true)
  const crashed = desktop.navigate({})
  children[1].emit('close')
  assert.equal(await crashed, 'unavailable')
  const pending = desktop.navigate({})
  desktop.stop()
  assert.equal(await pending, 'unavailable')
  assert.equal(children[2].killed, true)
  const broken = createDesktop({
    start() {
      throw new Error('no shell')
    }
  })
  broken.warm()
  assert.equal(await broken.navigate({}), 'unavailable')
})

test(
  'the Windows adapter refuses a non-Orca PID on every request',
  { skip: process.platform !== 'win32' },
  async (t) => {
    const desktop = createDesktop()
    t.after(desktop.stop)
    const target = { pid: process.pid, title: '演示', text: '换行\n测试', open: true, historyIds: [] }
    assert.equal(await desktop.navigate(target), 'window')
    assert.equal(await desktop.navigate(target), 'window')
  }
)
