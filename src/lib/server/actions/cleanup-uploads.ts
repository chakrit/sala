export class CleanupUploads {
  async run({ DB, FILES }: App.Bindings) {
    const { results } = await DB.prepare(`
      SELECT id FROM attachments
      WHERE message_id IS NULL AND expires_at <= unixepoch()
      ORDER BY expires_at LIMIT 1000
    `).all<{ id: string }>()
    if (!results.length) return

    const ids = results.map(({ id }) => id)
    await FILES.delete(ids)
    await DB.prepare('DELETE FROM attachments WHERE id IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(ids)).run()
  }
}
