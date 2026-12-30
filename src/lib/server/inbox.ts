import { error } from '@sveltejs/kit'
import { marked } from 'marked'
import sanitize from 'sanitize-html'
import { z } from 'zod'
import { BoardError, listThreads, readThread, type Message } from './board'

export const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive())
const parameters = z.strictObject({
  before: id.optional(),
  anchor: id.optional(),
  after: id.optional()
})

export type Inbox = Awaited<ReturnType<typeof inbox>>

export async function inbox(db: D1Database, url: URL, threadId?: string, viewerId?: number | 'all') {
  const query = parameters.safeParse(Object.fromEntries(url.searchParams))
  const thread = id.optional().safeParse(threadId)
  if (!query.success || !thread.success) error(400, 'Invalid thread or cursor')
  const { before, anchor, after } = query.data

  try {
    const [page, conversation] = await Promise.all([
      listThreads(db, before, anchor, viewerId),
      thread.data ? conversationPage(db, thread.data, after, viewerId) : null
    ])

    return { ...page, thread: conversation }
  } catch (cause) {
    if (cause instanceof BoardError) error(400, cause.message)
    throw cause
  }
}

async function conversationPage(db: D1Database, threadId: number, after?: number, viewerId?: number | 'all') {
  const result = await readThread(db, threadId, after, viewerId)
  if (!result) error(404, 'Thread not found')

  return { ...result, id: threadId, messages: result.messages.map(render) }
}

function render({ body, ...message }: Message) {
  const html = sanitize(marked.parse(body, { async: false }), {
    allowedTags: ['p','br','strong','em','del','code','pre','blockquote','ul','ol','li',
      'a','h1','h2','h3','h4','h5','h6','hr','table','thead','tbody','tr','th','td'],
    allowedAttributes: { a: ['href', 'title'] },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false
  })

  return { ...message, html }
}
