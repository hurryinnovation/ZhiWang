import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { key, sessionKey, workspaceKey } from '../src/journal.mjs'
import { navigateDesktop, publicCards, readChats } from '../src/native-chat.mjs'

const ws = { id: 'synthetic::demo', hostId: 'local' }
const sid = 'PRIVATE-session-001'
const thread = 'PRIVATE-thread-001'

function journal(t) {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`
    CREATE TABLE journal_chat_state(session_id,workspace_id,epoch,last_activity_at);
    CREATE TABLE agent_session_records(session_id,record_json);
    CREATE TABLE journal_items(session_id,epoch,item_id,ordinal,payload_json,outline_source_json,
      kind,message_role,root,hidden,subagent_row);`)
  function session(id, workspaceId, executionHostId = 'local', workspace = workspaceId) {
    db.prepare('INSERT INTO journal_chat_state VALUES(?,?,2,1)').run(id, workspace)
    const record = {
      conversationName: ' 同名聊天 ',
      provider: 'codex',
      location: { workspaceId, executionHostId },
      providerHandleChain: [
        null,
        { handle: { threadId: thread } },
        { handle: { threadId: thread } },
        { handle: { nativeId: '?' } }
      ]
    }
    db.prepare('INSERT INTO agent_session_records VALUES(?,?)').run(id, JSON.stringify(record))
  }
  session(sid, ws.id)
  session('remote', ws.id, 'remote')
  session('other', 'other::demo')
  session('moved', 'other::demo', 'local', ws.id)
  function add(
    ordinal,
    {
      id = sid,
      epoch = 2,
      role = 'user',
      kind = 'message',
      root = 1,
      hidden = 0,
      subagent = 0,
      body = {},
      message = {},
      blocks = [{ type: 'text', text: '相同的提问' }],
      preview = 'PRIVATE preview'
    } = {}
  ) {
    db.prepare('INSERT INTO journal_items VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(
      id,
      epoch,
      'PRIVATE' + ordinal,
      ordinal,
      JSON.stringify({ body: { blocks, ...body } }),
      JSON.stringify({ message, preview: { text: preview } }),
      kind,
      role,
      root,
      hidden,
      subagent
    )
  }
  return { db, add }
}

test('rail order uses the current local epoch, visible user messages, and separate ids for identical prompts', (t) => {
  const { db, add } = journal(t)
  add(21)
  add(15)
  const excluded = [
    { id: 'remote' },
    { id: 'other' },
    { id: 'moved' },
    { epoch: 1 },
    { role: 'assistant' },
    { kind: 'status' },
    { root: 0 },
    { hidden: 1 },
    { subagent: 1 },
    { body: { from: 'agent' } },
    { message: { from: 'agent' } },
    { message: { automationRun: {} } },
    { message: { orcaNotice: true } },
    { message: { stoppedBeforeStart: true } }
  ]
  excluded.forEach((data, i) => add(i, data))
  db.exec('PRAGMA query_only=ON')
  const cards = readChats(db, ws)
  assert.equal(cards.length, 1)
  const id = sessionKey(workspaceKey(ws), sid)
  assert.deepEqual(cards[0].historyIds, [sid, thread])
  const result = publicCards(cards)
  assert.deepEqual(result, [
    {
      id,
      name: '同名聊天',
      model: 'Codex',
      turns: [15, 21].map((n) => ({
        id: key('t', id, 2, 'PRIVATE' + n),
        prompt: '相同的提问'
      }))
    }
  ])
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|synthetic|::/)
})

test('rail captions remove only actual image tokens and retain the virtualized outline preview', (t) => {
  const { db, add } = journal(t)
  const text = { type: 'text', text: '查看\n [Image #1]  标记 [Image #2]' }
  add(1, { blocks: [text, { type: 'image-ref', path: 'PRIVATE' }], preview: '查看\n   标记' })
  add(2, { blocks: [text] })
  add(3, { blocks: [{ type: 'image', url: 'PRIVATE' }] })
  const cards = readChats(db, ws)
  const [image, literal, onlyImage] = cards[0].turns
  assert.equal(image.text, '查看 标记 [Image #2]')
  assert.equal(image.preview, '查看 标记')
  assert.equal(literal.text, '查看 [Image #1] 标记 [Image #2]')
  assert.equal(onlyImage.text, '')
  assert.equal(onlyImage.prompt, '〔图片〕')
  assert.doesNotMatch(JSON.stringify(publicCards(cards)), /PRIVATE/)
})

test(
  'the Windows helper compiles and refuses a non-Orca process without interacting with it',
  { skip: process.platform !== 'win32' },
  async () => {
    const result = await navigateDesktop({
      pid: process.pid,
      workspace: ws.id,
      title: '演示',
      index: 1,
      total: 1,
      text: '一条消息',
      preview: '',
      open: true,
      historyIds: []
    })
    assert.equal(result, 'window')
  }
)
