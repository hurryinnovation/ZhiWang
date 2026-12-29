// Native Orca chat import. Keep this adapter independent of the board and Orca's host API.
// Only current, visible, top-level user messages are selected. Never migrate or write this DB.
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { homedir } from 'node:os'

export const key = (prefix, ...parts) =>
  prefix + createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 28)
export const workspaceKey = (w) => key('w', w.hostId || 'local', w.id)
export const sessionKey = (wid, sid) => key('c', wid, sid)
export const providerName = (name) =>
  ({ codex: 'Codex', claude: 'Claude', dsh: 'DeepSeek', gemini: 'Gemini' })[name] || name || 'Orca'

function databaseFile() {
  const folder =
    process.env.ORCA_USER_DATA_PATH ||
    (process.platform === 'win32'
      ? join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'orca')
      : process.platform === 'darwin'
        ? join(homedir(), 'Library', 'Application Support', 'orca')
        : join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'orca'))
  return join(folder, 'agent-session-domain.db')
}

export async function withJournal(fn, file = databaseFile()) {
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    db.exec('PRAGMA query_only = ON; PRAGMA busy_timeout = 700;')
    return fn(db)
  } finally {
    db.close()
  }
}

const scope =
  ' FROM journal_chat_state s JOIN agent_session_records r ON r.session_id=s.session_id ' +
  'JOIN journal_items i ON i.session_id=s.session_id AND i.epoch=s.epoch ' +
  "WHERE i.kind='message' AND i.message_role='user' AND i.root=1 AND i.hidden=0 AND i.subagent_row=0 " +
  "AND json_extract(r.record_json,'$.location.executionHostId')='local' " +
  "AND json_extract(r.record_json,'$.location.workspaceId')=s.workspace_id "

export function counts(db, ids) {
  if (!ids.length) return new Map()
  const query =
    'SELECT s.workspace_id AS wid, count(DISTINCT s.session_id) AS cards,count(*) AS turns' +
    scope +
    'AND s.workspace_id IN (SELECT value FROM json_each(?)) GROUP BY s.workspace_id'
  return new Map(
    db
      .prepare(query)
      .all(JSON.stringify(ids))
      .map((r) => [r.wid, { cards: r.cards, turns: r.turns }])
  )
}

export function promptFrom(blocks) {
  return (
    blocks
      .map((b) => {
        if (b?.type === 'text' && typeof b.text === 'string') return b.text
        if (b?.type === 'image-ref' || b?.type === 'image') return '〔图片〕'
        if (b?.type === 'file-ref' || b?.type === 'file') return '〔文件〕'
        return ''
      })
      .filter(Boolean)
      .join('\n')
      .trim() || '〔附件消息〕'
  )
}

export function readCards(db, ws) {
  const query =
    'SELECT s.session_id AS sid, s.epoch, i.item_id AS mid,' +
    "json_extract(r.record_json,'$.conversationName') AS title," +
    "json_extract(r.record_json,'$.provider') AS provider," +
    'EXISTS (SELECT 1 FROM agent_session_tabs a WHERE a.session_id=s.session_id) AS live,' +
    "json_extract(i.payload_json,'$.body.blocks') AS blocks" +
    scope +
    'AND s.workspace_id=? ORDER BY s.last_activity_at DESC,s.session_id,i.ordinal'
  const cards = new Map()
  for (const r of db.prepare(query).all(ws.id)) {
    let prompt = '〔附件消息〕'
    try {
      prompt = promptFrom(JSON.parse(r.blocks))
    } catch {
      /* Unrecognized attachment */
    }
    const id = sessionKey(workspaceKey(ws), r.sid)
    if (!cards.has(id))
      cards.set(id, {
        id,
        name: r.title?.trim() || prompt.replace(/\s+/g, ' ').slice(0, 54),
        model: providerName(r.provider),
        source: 'chat',
        live: Boolean(r.live),
        turns: []
      })
    cards.get(id).turns.push({ id: key('t', id, r.epoch, r.mid), prompt })
  }
  return [...cards.values()]
}
