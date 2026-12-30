import { error } from '@sveltejs/kit'
import { z } from 'zod'
import { publishedFile } from '$lib/server/files'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!z.uuid().safeParse(params.id).success) error(400, 'Invalid file ID')

  const file = await publishedFile(locals.env, params.id)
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
