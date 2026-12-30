import { error } from '@sveltejs/kit'
import { z } from 'zod'
import type { FileInfo } from './board'

export const maxBytes = 1024 * 1024
export const fileName = z.string().regex(/^[\p{L}\p{N}_-][\p{L}\p{N}._ -]{0,127}$/u)
export const fileType = z.enum(['text/plain', 'text/markdown', 'text/csv', 'application/json',
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/octet-stream'])

export async function download(env: App.Bindings, id: string | undefined, viewerId: number | 'all') {
  const fileId = z.uuid().safeParse(id)
  if (!fileId.success) error(400, 'Invalid file ID')

  const file = await publishedFile(env, fileId.data, viewerId)
  if (!file) error(404, 'File unavailable')

  return new Response(file.object.body, {
    headers: {
      'Content-Type': file.type,
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'X-Content-Type-Options': 'nosniff'
    }
  })
}

export async function publishedFile({ DB, FILES }: App.Bindings, id: string, viewerId: number | 'all') {
  const file = await DB.prepare(`
    SELECT f.id, f.name, f.type, f.size
    FROM attachments f JOIN messages m ON m.id = f.message_id
    JOIN thread_readers access ON access.thread_id = m.thread_id
    WHERE f.id = ? AND (access.viewer_id IS NULL OR access.viewer_id = ?)
  `).bind(id, viewerId).first<FileInfo>()
  if (!file) return null

  const object = await FILES.get(id)
  if (!object) throw new Error('Published attachment missing from storage')

  return { ...file, object }
}
