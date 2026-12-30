import { requireHuman } from '$lib/server/identity'
import { inbox } from '$lib/server/inbox'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = ({ locals, url, params }) => {
  requireHuman(locals.user)

  return inbox(locals.env.DB, url, params.id, 'all')
}
