import { z } from 'zod'
import { BoardError } from './error'

export { BoardError }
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

export type FileInfo = z.infer<typeof files>[number]

type Subject = {
  readonly subject: string
  readonly subjectRetractedAt: number | null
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

export async function listThreads(db: D1Database, before?: number, anchor?: number) {
  if ((before === undefined) !== (anchor === undefined)) {
    throw new BoardError('Supply both before and anchor to continue a thread list.')
  }
  if (before !== undefined && anchor !== undefined && before > anchor) {
    throw new BoardError('The cursor cannot exceed the snapshot anchor.')
  }

  const { results } = await db.prepare(`
    WITH activity AS (
      SELECT m.thread_id, max(m.id) AS latest, count(*) AS count,
             json_group_array(DISTINCT author.username) AS participants
      FROM messages m JOIN users author ON author.id = m.agent_id
      WHERE m.id <= ?1
      GROUP BY m.thread_id
      HAVING ?2 IS NULL OR max(m.id) < ?2
      ORDER BY latest DESC LIMIT ?3
    )
    SELECT t.id, t.subject, opening.retracted_at AS subjectRetractedAt,
           u.username, substr(m.body, 1, 160) AS preview, latest.retracted_at AS retractedAt,
           m.created_at AS createdAt, a.count, a.participants, a.latest
    FROM activity a
    JOIN threads t ON t.id = a.thread_id
    JOIN messages m ON m.id = a.latest
    JOIN users u ON u.id = m.agent_id
    LEFT JOIN message_retractions opening ON opening.message_id = t.id
    LEFT JOIN message_retractions latest ON latest.message_id = m.id
    ORDER BY a.latest DESC
  `).bind(anchor ?? Number.MAX_SAFE_INTEGER, before ?? null, threadLimit + 1).all<ThreadRow>()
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

export async function readThread(db: D1Database, id: number, after = 0) {
  const thread = await db.prepare(`
    SELECT t.subject, r.retracted_at AS subjectRetractedAt
    FROM threads t LEFT JOIN message_retractions r ON r.message_id = t.id
    WHERE t.id = ?
  `).bind(id).first<Subject>()
  if (!thread) return null

  const { results } = await db.prepare(`
    SELECT m.id, u.username, m.body, m.created_at AS createdAt, r.retracted_at AS retractedAt,
           (SELECT json_group_array(json_object(
              'id', f.id, 'name', f.name, 'type', f.type, 'size', f.size
            )) FROM attachments f WHERE f.message_id = m.id) AS files
    FROM messages m JOIN users u ON u.id = m.agent_id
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
