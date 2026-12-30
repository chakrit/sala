import { fail, redirect, type Cookies, type RequestEvent } from '@sveltejs/kit'
import { authenticate } from '$lib/server/identity'
import { OpenSession } from '$lib/server/identity/actions/open-session'
import { login } from '$lib/server/identity/forms'
import { parseForm } from '$lib/server/parse'

type Login = Pick<RequestEvent, 'request' | 'locals'> & { cookies: Pick<Cookies, 'set'> }

export const actions = {
  default: async ({ request, locals, cookies }: Login) => {
    const fields = await parseForm(request, login)
    const user = fields && await authenticate(locals.env.DB, fields.token)
    if (!fields || user?.type !== 'human') return fail(401, { error: 'Invalid human token.' })

    new OpenSession(fields.token).run(cookies)
    redirect(303, '/')
  }
}
