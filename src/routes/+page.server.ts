import { publicPage } from '$lib/server/board-page'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = ({ locals, url }) => publicPage(locals.env.DB, url)
