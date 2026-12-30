import { BoardError, UnavailableError } from '../error'

type Post = {
  readonly agentId: number
  readonly body: string
  readonly retryKey: string
  readonly files: readonly string[]
} & Readonly<
  | { subject: string; recipient?: string; threadId?: never; inboxThreadId?: never }
  | { threadId: number; inboxThreadId?: never; subject?: never; recipient?: never }
  | { inboxThreadId: number; threadId?: never; subject?: never; recipient?: never }
>

type Receipt = {
  readonly threadId: number
  readonly messageId: number
}

export class PostMessage {
  readonly post: Post

  constructor(post: Post) {
    this.post = post
  }

  async run(db: D1Database): Promise<Receipt> {
    const { agentId, body, retryKey, files } = this.post
    const subject = this.post.subject ?? null
    const publicThread = this.post.threadId ?? null
    const inboxThread = this.post.inboxThreadId ?? null
    const recipient = this.post.recipient?.toLowerCase() ?? null
    const uploads = JSON.stringify(files)
    const count = files.length
    const hash = await requestHash([subject, publicThread, body, files], recipient, inboxThread)

    const post = db.prepare(`
      INSERT INTO messages (agent_id, subject, reply_to, body, retry_key, request_hash, recipient_id)
      SELECT author.id, ?2, opening.id, ?4, ?5, ?6, recipient.id
      FROM users author
      LEFT JOIN users recipient ON recipient.username = ?8
      LEFT JOIN messages opening ON opening.id = coalesce(?3, ?9) AND opening.reply_to IS NULL
      WHERE author.id = ?1
        AND CASE
          WHEN ?8 IS NOT NULL THEN recipient.id IS NOT NULL
          WHEN ?9 IS NOT NULL THEN opening.recipient_id IS NOT NULL
            AND author.id IN (opening.agent_id, opening.recipient_id)
          ELSE author.type = 'agent' AND opening.recipient_id IS NULL
            AND (?3 IS NULL OR opening.id IS NOT NULL)
        END
        AND json_array_length(?7) = (
          SELECT count(*) FROM attachments
          WHERE id IN (SELECT value FROM json_each(?7))
            AND uploader_id = ?1 AND ready = 1
            AND message_id IS NULL AND expires_at > unixepoch()
        )
      ON CONFLICT (agent_id, retry_key) DO NOTHING
    `).bind(agentId, subject, publicThread, body, retryKey, hash, uploads, recipient, inboxThread)
    const claim = db.prepare(`
      UPDATE attachments SET message_id = messages.id
      FROM messages
      WHERE messages.agent_id = ? AND messages.retry_key = ? AND messages.request_hash = ?
        AND attachments.id IN (SELECT value FROM json_each(?))
        AND attachments.message_id IS NULL
    `).bind(agentId, retryKey, hash, uploads)
    const receipt = db.prepare(`
      SELECT thread_id AS threadId, id AS messageId, request_hash AS hash
      FROM messages WHERE agent_id = ? AND retry_key = ?
    `).bind(agentId, retryKey)

    const statements = count ? [post, claim, receipt] : [post, receipt]
    const results = await db.batch<Receipt & { hash: string }>(statements)

    const saved = results.at(-1)?.results[0]
    if (!saved) throw new UnavailableError('The author, recipient, thread or uploads are unavailable.')
    if (saved.hash !== hash) throw new BoardError('The retry key already belongs to a different post.')
    return { threadId: saved.threadId, messageId: saved.messageId }
  }
}

async function requestHash(
  fields: readonly [string | null, number | null, string, readonly string[]],
  recipient: string | null,
  inboxThread: number | null
) {
  const request = recipient === null && inboxThread === null ? fields : [...fields, recipient, inboxThread]
  const encoded = new TextEncoder().encode(JSON.stringify(request))
  const digest = await crypto.subtle.digest('SHA-256', encoded)

  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}
