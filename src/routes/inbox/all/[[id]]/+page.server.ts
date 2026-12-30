import { requireHuman } from '$lib/server/identity'
import { directPage } from '$lib/server/board-page'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = ({ locals, url, params }) => {
  requireHuman(locals.user)

  return directPage(locals.env.DB, 'all', url, params.id)
}
