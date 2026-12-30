import { generateToken } from '../secrets'
import { insertToken } from './issue-token'

export class CreateAgent {
  constructor(
    private readonly ownerId: number,
    private readonly username: string,
    private readonly name: string
  ) {}

  async run(db: D1Database) {
    const token = await generateToken()
    const agent = db.prepare(`
      INSERT INTO users (username, type, owner_id) VALUES (?, 'agent', ?)
      ON CONFLICT(username) DO NOTHING
    `).bind(this.username, this.ownerId)

    const first = insertToken(db, this.ownerId, 'new-agent', this.name, token.digest)
    const [, issued] = await db.batch([agent, first])

    return issued.meta.changes ? { secret: token.secret } : null
  }
}
