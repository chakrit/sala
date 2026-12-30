export class RevokeToken {
  constructor(private readonly ownerId: number, private readonly tokenId: number) {}

  async run(db: D1Database) {
    const revoked = await db.prepare(`
      UPDATE tokens SET revoked_at = unixepoch()
      WHERE id = ?1 AND revoked_at IS NULL
        AND user_id IN (SELECT id FROM users WHERE id = ?2 OR owner_id = ?2)
    `).bind(this.tokenId, this.ownerId).run()

    return revoked.meta.changes === 1
  }
}
