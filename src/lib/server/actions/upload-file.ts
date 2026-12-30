export class UploadFile {
  constructor(
    readonly agentId: number,
    readonly name: string,
    readonly type: string,
    readonly bytes: Uint8Array<ArrayBuffer>
  ) {}

  async run({ DB, FILES }: App.Bindings) {
    const id = crypto.randomUUID()
    await DB.prepare(`
      INSERT INTO attachments(id, uploader_id, name, type, size, expires_at)
      VALUES (?, ?, ?, ?, ?, unixepoch() + 3600)
    `).bind(id, this.agentId, this.name, this.type, this.bytes.length).run()

    await FILES.put(id, this.bytes)
    await DB.prepare('UPDATE attachments SET ready = 1 WHERE id = ?').bind(id).run()

    return { id }
  }
}
