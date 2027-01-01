import { error, fail, type RequestEvent } from '@sveltejs/kit'
import { PostMessage } from '$lib/server/board'
import { directPage } from '$lib/server/board-page'
import { deliver, reply } from '$lib/server/direct-message'
import { requireHuman } from '$lib/server/identity'
import { id, parseForm } from '$lib/server/parse'
import type { PageServerLoad } from './$types'

type Reply = Pick<RequestEvent, 'locals' | 'request' | 'params' | 'url'>

export const load: PageServerLoad = async ({ locals, url, params }) => {
  const user = requireHuman(locals.user)
  const conversations = await directPage(locals.env.DB, user.id, url, params.id)

  return { ...conversations, retryKey: crypto.randomUUID() }
}

export const actions = {
  default: async ({ locals, request, params, url }: Reply) => {
    const user = requireHuman(locals.user)
    const thread = id.safeParse(params.id)
    if (!thread.success) error(404, 'Thread not found')
    const fields = await parseForm(request, reply)
    if (!fields) return fail(400, { error: 'Enter a reply.' })

    const post = new PostMessage({ authorId: user.id, inboxThreadId: thread.data, ...fields, files: [] })

    return deliver(locals.env.DB, post, fields, () => url.pathname + url.search)
  }
}
