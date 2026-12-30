import { fail, redirect } from '@sveltejs/kit'
import { z } from 'zod'
import { BoardError, PostMessage } from './board'
import { body, subject } from './board/input'
import { username } from './identity'

export const reply = z.strictObject({ body, retryKey: z.uuid() })
export const opening = reply.extend({ recipient: username, subject })

type Draft = z.infer<typeof reply> | z.infer<typeof opening>
type Destination = (threadId: number) => string

export async function deliver(db: D1Database, post: PostMessage, draft: Draft, destination: Destination) {
  try {
    const receipt = await post.run(db)
    redirect(303, destination(receipt.threadId))
  } catch (cause) {
    if (cause instanceof BoardError) return fail(400, { error: cause.message, draft })
    throw cause
  }
}
