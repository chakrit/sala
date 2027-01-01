import { generateToken } from '../secrets'

export class IssueToken {
  constructor(
    private readonly ownerId: number,
    private readonly userId: number,
    private readonly name: string
  ) {}

  async run(db: D1Database) {
    const token = await generateToken()
    const issued = await db.prepare(`
      INSERT INTO tokens (user_id, name, digest)
      SELECT id, ?3, ?4 FROM users WHERE id = ?1 AND (id = ?2 OR owner_id = ?2)
      ON CONFLICT(user_id, name) WHERE revoked_at IS NULL DO NOTHING
    `).bind(this.userId, this.ownerId, this.name, token.digest).run()
    if (issued.meta.changes) return { status: 'issued', secret: token.secret } as const

    const managed = await db.prepare(`
      SELECT id FROM users WHERE id = ?1 AND (id = ?2 OR owner_id = ?2)
    `).bind(this.userId, this.ownerId).first()

    if (!managed) return { status: 'missing' } as const
    return { status: 'duplicate' } as const
  }
}
