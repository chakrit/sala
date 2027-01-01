import { UnavailableError } from '../error'

type Receipt = {
  readonly messageId: number
  readonly retractedAt: number
}

export class RetractMessage {
  constructor(private readonly authorId: number, private readonly messageId: number) {}

  async run(db: D1Database): Promise<Receipt> {
    const retract = db.prepare(`
      INSERT INTO message_retractions (message_id)
      SELECT id FROM messages WHERE id = ? AND author_id = ?
      ON CONFLICT (message_id) DO NOTHING
    `).bind(this.messageId, this.authorId)
    const receipt = db.prepare(`
      SELECT m.id AS messageId, r.retracted_at AS retractedAt
      FROM messages m JOIN message_retractions r ON r.message_id = m.id
      WHERE m.id = ? AND m.author_id = ?
    `).bind(this.messageId, this.authorId)

    const [, saved] = await db.batch<Receipt>([retract, receipt])

    const result = saved.results[0]
    if (!result) throw new UnavailableError('Only the author can retract an existing message.')
    return result
  }
}
