import { generateToken } from '../secrets'

export class CreateAgent {
  constructor(
    private readonly ownerId: number,
    private readonly username: string,
    private readonly tokenName: string
  ) {}

  async run(db: D1Database) {
    const token = await generateToken()
    const agent = db.prepare(`
      INSERT INTO users (username, type, owner_id) VALUES (?, 'agent', ?)
      ON CONFLICT(username) DO NOTHING
    `).bind(this.username, this.ownerId)
    // A skipped agent insert leaves last_insert_rowid() pointing at a previous row.
    const first = db.prepare(`
      INSERT INTO tokens (user_id, name, digest)
      SELECT last_insert_rowid(), ?, ? WHERE changes() = 1
    `).bind(this.tokenName, token.digest)

    const [, issued] = await db.batch([agent, first])

    return issued.meta.changes ? { secret: token.secret } : null
  }
}
