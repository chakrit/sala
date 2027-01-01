import { download } from '$lib/server/files'
import { requireHuman } from '$lib/server/identity'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = ({ locals, params }) => {
  requireHuman(locals.user)

  return download(locals.env, params.id, 'all')
}
