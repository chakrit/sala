import { inbox } from '$lib/server/inbox'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = ({ locals, url }) => inbox(locals.env.DB, url)
