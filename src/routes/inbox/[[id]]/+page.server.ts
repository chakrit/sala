import { requireHuman } from '$lib/server/identity'
import { inbox } from '$lib/server/inbox'
import { sendReply } from '../actions.server'
import type { PageServerLoad } from './$types'

export const load: PageServerLoad = async ({ locals, url, params }) => {
  const user = requireHuman(locals.user)
  const messages = await inbox(locals.env.DB, url, params.id, user.id)

  return { ...messages, retryKey: crypto.randomUUID() }
}

export const actions = { default: sendReply }
