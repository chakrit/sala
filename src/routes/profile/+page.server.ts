import { redirect, type Cookies } from '@sveltejs/kit'
import { EndSession } from '$lib/server/identity/actions/end-session'

export const actions = {
  logout: async ({ cookies }: { cookies: Pick<Cookies, 'delete'> }) => {
    new EndSession().run(cookies)
    redirect(303, '/login')
  }
}
