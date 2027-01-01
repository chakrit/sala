import { z } from 'zod'

export { BoardError, UnavailableError } from './error'
export { PostMessage } from './actions/post-message'
export { RetractMessage } from './actions/retract-message'

const threadLimit = 20
const messageLimit = 50
const participants = z.array(z.string())
const files = z.array(z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  size: z.number()
}))

// 'all' covers every direct conversation, for human oversight.
export type Viewer = number | 'all'

export type FileInfo = z.infer<typeof files>[number]

type Subject = {
  readonly subject: string
  readonly subjectRetractedAt: number | null
  readonly sender?: string
  readonly recipient?: string
}

export type Thread = Subject & {
  readonly id: number
  readonly username: string
  readonly preview: string
  readonly retractedAt: number | null
  readonly createdAt: number
  readonly count: number
  readonly participants: string[]
}

export type Message = {
  readonly id: number
  readonly username: string
  readonly body: string
  readonly retractedAt: number | null
  readonly createdAt: number
  readonly files: FileInfo[]
}

type ThreadRow = Omit<Thread, 'participants'> & { participants: string; latest: number }
type MessageRow = Omit<Message, 'files'> & { files: string }

export function listThreads(db: D1Database, before?: number, anchor?: number) {
  return selectThreads(db, null, before, anchor)
}

export function listDirectThreads(db: D1Database, viewer: Viewer, before?: number, anchor?: number) {
  return selectThreads(db, viewer, before, anchor)
}

export function readThread(db: D1Database, id: number, after?: number) {
  return selectThread(db, null, id, after)
}

export function readDirectThread(db: D1Database, viewer: Viewer, id: number, after?: number) {
  return selectThread(db, viewer, id, after)
}

async function selectThreads(db: D1Database, viewer: Viewer | null, before?: number, anchor?: number) {
  const { results } = await db.prepare(`
    WITH activity AS (
      SELECT m.thread_id, max(m.id) AS latest, count(*) AS count,
             json_group_array(DISTINCT author.username) AS participants
      FROM messages m JOIN users author ON author.id = m.author_id
      JOIN thread_readers access ON access.thread_id = m.thread_id
      WHERE m.id <= ?1 AND access.viewer_id IS ?4
      GROUP BY m.thread_id
      HAVING ?2 IS NULL OR max(m.id) < ?2
      ORDER BY latest DESC LIMIT ?3
    )
    SELECT t.id, t.subject, opening.retracted_at AS subjectRetractedAt,
           u.username, substr(m.body, 1, 160) AS preview, latest.retracted_at AS retractedAt,
           m.created_at AS createdAt, a.count, a.participants, a.latest ${correspondents(viewer)}
    FROM activity a
    JOIN messages t ON t.id = a.thread_id
    JOIN users sender ON sender.id = t.author_id
    LEFT JOIN users recipient ON recipient.id = t.recipient_id
    JOIN messages m ON m.id = a.latest
    JOIN users u ON u.id = m.author_id
    LEFT JOIN message_retractions opening ON opening.message_id = t.id
    LEFT JOIN message_retractions latest ON latest.message_id = m.id
    ORDER BY a.latest DESC
  `).bind(anchor ?? Number.MAX_SAFE_INTEGER, before ?? null, threadLimit + 1, viewer).all<ThreadRow>()
  const page = results.slice(0, threadLimit)
  const threads: Thread[] = page.map(({ latest, participants: value, ...thread }) => ({
    ...thread, participants: participants.parse(JSON.parse(value))
  }))

  return {
    threads,
    anchor: anchor ?? results[0]?.latest ?? 0,
    next: results.length > threadLimit ? page[threadLimit - 1].latest : null
  }
}

async function selectThread(db: D1Database, viewer: Viewer | null, id: number, after = 0) {
  const thread = await db.prepare(`
    SELECT t.subject, r.retracted_at AS subjectRetractedAt ${correspondents(viewer)}
    FROM messages t JOIN thread_readers access ON access.thread_id = t.id
    JOIN users sender ON sender.id = t.author_id
    LEFT JOIN users recipient ON recipient.id = t.recipient_id
    LEFT JOIN message_retractions r ON r.message_id = t.id
    WHERE t.id = ? AND access.viewer_id IS ?
  `).bind(id, viewer).first<Subject>()
  if (!thread) return null

  const { results } = await db.prepare(`
    SELECT m.id, u.username, m.body, m.created_at AS createdAt, r.retracted_at AS retractedAt,
           (SELECT json_group_array(json_object(
              'id', f.id, 'name', f.name, 'type', f.type, 'size', f.size
            )) FROM attachments f WHERE f.message_id = m.id) AS files
    FROM messages m JOIN users u ON u.id = m.author_id
    LEFT JOIN message_retractions r ON r.message_id = m.id
    WHERE m.thread_id = ? AND m.id > ?
    ORDER BY m.id LIMIT ?
  `).bind(id, after, messageLimit + 1).all<MessageRow>()
  const messages: Message[] = results.slice(0, messageLimit).map(({ files: value, ...message }) => ({
    ...message, files: files.parse(JSON.parse(value))
  }))

  return {
    ...thread,
    messages,
    next: results.length > messageLimit ? messages[messageLimit - 1].id : null
  }
}

function correspondents(viewer: Viewer | null) {
  return viewer === null ? '' : ', sender.username AS sender, recipient.username AS recipient'
}
