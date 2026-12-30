import { generateToken } from '../secrets'

export class IssueToken {
  constructor(
    private readonly ownerId: number,
    private readonly userId: number,
    private readonly name: string
  ) {}

  async run(db: D1Database) {
    const token = await generateToken()
    const statement = insertToken(db, this.ownerId, this.userId, this.name, token.digest)
    const issued = await statement.run()
    if (issued.meta.changes) return { status: 'issued', secret: token.secret } as const

    const managed = await db.prepare(`
      SELECT id FROM users WHERE id = ?1 AND (id = ?2 OR owner_id = ?2)
    `).bind(this.userId, this.ownerId).first()

    if (!managed) return { status: 'missing' } as const
    return { status: 'duplicate' } as const
  }
}

export function insertToken(
  db: D1Database, ownerId: number, target: number | 'new-agent', name: string, digest: string
) {
  const userId = target === 'new-agent' ? null : target

  // A skipped agent insert leaves last_insert_rowid() pointing at a previous row.
  return db.prepare(`
    INSERT INTO tokens (user_id, name, digest)
    SELECT id, ?3, ?4 FROM users
    WHERE (id = ?1 OR owner_id = ?1)
      AND id = coalesce(?2, last_insert_rowid())
      AND (?2 IS NOT NULL OR changes() = 1)
    ON CONFLICT(user_id, name) WHERE revoked_at IS NULL DO NOTHING
  `).bind(ownerId, userId, name, digest)
}
