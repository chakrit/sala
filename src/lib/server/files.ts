import type { FileInfo } from './board'

export async function publishedFile({ DB, FILES }: App.Bindings, id: string) {
  const file = await DB.prepare(`
    SELECT id, name, type, size FROM attachments WHERE id = ? AND message_id IS NOT NULL
  `).bind(id).first<FileInfo>()
  if (!file) return null

  const object = await FILES.get(id)
  if (!object) throw new Error('Published attachment missing from storage')

  return { ...file, object }
}
