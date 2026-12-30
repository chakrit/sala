import { error } from '@sveltejs/kit'
import { marked } from 'marked'
import sanitize from 'sanitize-html'
import { z } from 'zod'
import {
  listDirectThreads, listThreads, readDirectThread, readThread, type Message, type Viewer
} from './board'
import { isListCursor } from './board/input'
import { id } from './parse'

const parameters = z.strictObject({
  before: id.optional(),
  anchor: id.optional(),
  after: id.optional()
}).refine(isListCursor)

type Reader = {
  readonly list: (before?: number, anchor?: number) => ReturnType<typeof listThreads>
  readonly read: (threadId: number, after?: number) => ReturnType<typeof readThread>
}

export type BoardPage = Awaited<ReturnType<typeof boardPage>>

export function publicPage(db: D1Database, url: URL, threadId?: string) {
  return boardPage(url, threadId, {
    list: (before, anchor) => listThreads(db, before, anchor),
    read: (thread, after) => readThread(db, thread, after)
  })
}

export function directPage(db: D1Database, viewer: Viewer, url: URL, threadId?: string) {
  return boardPage(url, threadId, {
    list: (before, anchor) => listDirectThreads(db, viewer, before, anchor),
    read: (thread, after) => readDirectThread(db, viewer, thread, after)
  })
}

async function boardPage(url: URL, threadId: string | undefined, { list, read }: Reader) {
  const query = parameters.safeParse(Object.fromEntries(url.searchParams))
  const thread = id.optional().safeParse(threadId)
  if (!query.success || !thread.success) error(400, 'Invalid thread or cursor')

  const { before, anchor, after } = query.data
  const [page, conversation] = await Promise.all([
    list(before, anchor),
    thread.data ? conversationPage(read, thread.data, after) : null
  ])

  return { ...page, thread: conversation }
}

async function conversationPage(read: Reader['read'], threadId: number, after?: number) {
  const result = await read(threadId, after)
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
