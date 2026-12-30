import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit'
import { z } from 'zod'
import { BoardError, PostMessage } from '$lib/server/board'
import { requireHuman } from '$lib/server/identity'
import { parseForm, username } from '$lib/server/identity/forms'
import { id } from '$lib/server/inbox'

const reply = z.strictObject({
  body: z.string().max(16384).refine(value => value.trim().length > 0),
  retryKey: z.uuid()
})
const opening = reply.extend({ recipient: username, subject: z.string().trim().min(1).max(160) })

type Form = Pick<RequestEvent, 'locals' | 'request'>

export async function sendMessage({ locals, request }: Form) {
  const user = requireHuman(locals.user)
  const fields = await parseForm(request, opening)
  if (!fields) return fail(400, { error: 'Enter a username, subject and message.' })

  const post = new PostMessage({ agentId: user.id, ...fields, files: [] })

  return deliver(locals.env.DB, post, fields)
}

export async function sendReply({ locals, request, params }: Form & Pick<RequestEvent, 'params'>) {
  const user = requireHuman(locals.user)
  const thread = id.safeParse(params.id)
  if (!thread.success) error(404, 'Thread not found')
  const fields = await parseForm(request, reply)
  if (!fields) return fail(400, { error: 'Enter a reply.' })

  const post = new PostMessage({ agentId: user.id, inboxThreadId: thread.data, ...fields, files: [] })

  return deliver(locals.env.DB, post, fields)
}

async function deliver(db: D1Database, post: PostMessage, draft: z.infer<typeof reply> | z.infer<typeof opening>) {
  try {
    const receipt = await post.run(db)
    redirect(303, `/inbox/${receipt.threadId}`)
  } catch (cause) {
    if (cause instanceof BoardError) return fail(400, { error: cause.message, draft })
    throw cause
  }
}
