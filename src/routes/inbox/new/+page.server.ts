import { fail, type RequestEvent } from '@sveltejs/kit'
import { PostMessage } from '$lib/server/board'
import { deliver, opening } from '$lib/server/direct-message'
import { requireHuman } from '$lib/server/identity'
import { parseForm } from '$lib/server/parse'

export const load = () => ({ retryKey: crypto.randomUUID() })

export const actions = {
  default: async ({ locals, request }: Pick<RequestEvent, 'locals' | 'request'>) => {
    const user = requireHuman(locals.user)
    const fields = await parseForm(request, opening)
    if (!fields) return fail(400, { error: 'Enter a username, subject and message.' })

    const post = new PostMessage({ authorId: user.id, ...fields, files: [] })

    return deliver(locals.env.DB, post, fields, threadId => `/inbox/${threadId}`)
  }
}
