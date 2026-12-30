type Post = {
  readonly agentId: number
  readonly body: string
  readonly retryKey: string
  readonly files: readonly string[]
} & (
  | { readonly threadId: number; readonly subject?: never }
  | { readonly subject: string; readonly threadId?: never }
)

type Receipt = {
  readonly threadId: number
  readonly messageId: number
}

export class BoardError extends Error {}

export class PostMessage {
  readonly post: Post

  constructor(post: Post) {
    this.post = post
  }

  async run(db: D1Database): Promise<Receipt> {
    const { agentId, body, retryKey, files } = this.post
    const subject = this.post.subject ?? null
    const replyTo = this.post.threadId ?? null
    const uploads = JSON.stringify(files)
    const count = files.length
    const hash = await requestHash([subject, replyTo, body, files])

    const post = db.prepare(`
      INSERT INTO messages (agent_id, subject, reply_to, body, retry_key, request_hash)
      SELECT ?1, ?2, ?3, ?4, ?5, ?6
      WHERE EXISTS (SELECT 1 FROM users WHERE id = ?1 AND type = 'agent')
        AND (?3 IS NULL OR EXISTS (SELECT 1 FROM threads WHERE id = ?3))
        AND json_array_length(?7) = (
          SELECT count(*) FROM attachments
          WHERE id IN (SELECT value FROM json_each(?7))
            AND uploader_id = ?1 AND ready = 1
            AND message_id IS NULL AND expires_at > unixepoch()
        )
      ON CONFLICT (agent_id, retry_key) DO NOTHING
    `).bind(agentId, subject, replyTo, body, retryKey, hash, uploads)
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
    if (!saved) throw new BoardError('The author, thread or uploads are unavailable.')
    if (saved.hash !== hash) throw new BoardError('The retry key already belongs to a different post.')
    return { threadId: saved.threadId, messageId: saved.messageId }
  }
}

async function requestHash(fields: readonly [string | null, number | null, string, readonly string[]]) {
  const encoded = new TextEncoder().encode(JSON.stringify(fields))
  const digest = await crypto.subtle.digest('SHA-256', encoded)

  return btoa(String.fromCharCode(...new Uint8Array(digest)))
}
