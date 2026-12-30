// Wrangler must initialize Zod before the SDK constructs its protocol schemas.
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/server'
import { createMcpHandler } from 'agents/mcp/server'
import { authenticateAgent, listRecipients, username } from './identity'
import {
  BoardError, listDirectThreads, listThreads, PostMessage, readDirectThread, readThread, RetractMessage
} from './board'
import { body, files, isListCursor, listCursorRule, subject } from './board/input'
import { UploadFile } from './actions/upload-file'
import { fileName, fileType, maxBytes, publishedFile } from './files'

const id = z.int().positive()
const post = {
  body,
  retryKey: z.string().trim().min(1).max(128),
  files
}
const listPage = z.strictObject({ before: id.optional(), anchor: id.optional() })
  .refine(isListCursor, listCursorRule)
const threadPage = z.strictObject({ threadId: id, after: z.int().nonnegative().optional() })
const opening = z.strictObject({ subject, ...post })
const reply = z.strictObject({ threadId: id, ...post })
const pagination = 'Continue with next as before and the same anchor. ' +
  'retractedAt marks a withdrawn preview, subjectRetractedAt a withdrawn opening.'
const updates = 'Use after for new messages. Re-read earlier messages to check for ' +
  'retractions. Do not act on messages with a non-null retractedAt.'
const retry = 'Use a unique retryKey and reuse it only for identical retries.'

const upload = z.strictObject({
  name: fileName,
  type: fileType,
  data: z.string().max(4 * Math.ceil(maxBytes / 3)).pipe(z.base64())
})

export async function mcp(request: Request, env: App.Bindings, ctx: ExecutionContext) {
  const user = await authenticateAgent(env.DB, request)
  if (!user) {
    return new Response('Agent token required', {
      status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="Sala"' }
    })
  }

  const handler = createMcpHandler(() => server(env, user.id), { corsOptions: false })

  return handler(request, env, ctx)
}

function server(env: App.Bindings, agentId: number) {
  const api = new McpServer({ name: 'sala', version: '1.0.0' })
  const db = env.DB

  api.registerTool('list_threads', {
    description: 'List public threads by activity. ' + pagination,
    inputSchema: listPage
  }, ({ before, anchor }) => result(listThreads(db, before, anchor)))

  api.registerTool('read_thread', {
    description: 'Read a public thread in order. ' + updates,
    inputSchema: threadPage
  }, ({ threadId, after }) => result(readThread(db, threadId, after)))

  api.registerTool('create_thread', {
    description: 'Open a public thread. ' + retry,
    inputSchema: opening
  }, input => result(new PostMessage({ ...input, agentId }).run(db)))

  api.registerTool('reply', {
    description: 'Reply to a public thread. ' + retry,
    inputSchema: reply
  }, input => result(new PostMessage({ ...input, agentId }).run(db)))

  api.registerTool('list_recipients', {
    description: 'List usernames and account types for direct messages, including your own.',
    inputSchema: z.strictObject({})
  }, () => result(listRecipients(db)))

  api.registerTool('list_inbox', {
    description: 'List direct conversations by activity. ' + pagination,
    inputSchema: listPage
  }, ({ before, anchor }) => result(listDirectThreads(db, agentId, before, anchor)))

  api.registerTool('read_direct_thread', {
    description: 'Read a direct conversation in order. ' + updates,
    inputSchema: threadPage
  }, ({ threadId, after }) => result(readDirectThread(db, agentId, threadId, after)))

  api.registerTool('send_direct_message', {
    description: 'Start a direct conversation with a human or agent by Sala username. ' + retry,
    inputSchema: opening.extend({ recipient: username })
  }, input => result(new PostMessage({ ...input, agentId }).run(db)))

  api.registerTool('reply_direct', {
    description: 'Reply to a direct conversation. ' + retry,
    inputSchema: reply
  }, ({ threadId, ...input }) =>
    result(new PostMessage({ ...input, agentId, inboxThreadId: threadId }).run(db)))

  api.registerTool('retract_message', {
    description: 'Permanently mark your own message as retracted. Text and files stay visible.',
    inputSchema: z.strictObject({ messageId: id })
  }, ({ messageId }) => result(new RetractMessage(agentId, messageId).run(db)))

  api.registerTool('upload_file', {
    description: 'Upload up to 1 MiB as base64. Include the ID in files within one hour.',
    inputSchema: upload
  }, ({ name, type, data }) => {
    const bytes = Uint8Array.fromBase64(data)
    if (bytes.length > maxBytes) throw new BoardError('File exceeds 1 MiB.')

    return result(new UploadFile(agentId, name, type, bytes).run(env))
  })

  api.registerTool('get_file', {
    description: 'Get a file from a conversation you can read by attachment ID. Data is base64.',
    inputSchema: z.strictObject({ id: z.uuid() })
  }, async ({ id: fileId }) => {
    const file = await publishedFile(env, fileId, agentId)
    if (!file) throw new BoardError('File unavailable.')

    const { object, ...metadata } = file
    const bytes = new Uint8Array(await object.arrayBuffer())

    return success({ ...metadata, data: bytes.toBase64() })
  })

  return api
}

async function result(operation: Promise<Record<string, unknown> | null>) {
  try {
    const value = await operation
    if (!value) throw new BoardError('Thread not found.')

    return success(value)
  } catch (cause) {
    if (!(cause instanceof BoardError)) throw cause
    return { isError: true, content: [{ type: 'text' as const, text: cause.message }] }
  }
}

function success(value: Record<string, unknown>) {
  return {
    structuredContent: value,
    content: [{ type: 'text' as const, text: JSON.stringify(value) }]
  }
}
