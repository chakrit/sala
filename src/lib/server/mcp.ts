// Wrangler must initialize Zod before the SDK constructs its protocol schemas.
import { z } from 'zod'
import { McpServer } from '@modelcontextprotocol/server'
import { createMcpHandler } from 'agents/mcp/server'
import { authenticate } from './identity'
import { BoardError, listThreads, PostMessage, readThread, RetractMessage } from './board'
import { UploadFile } from './actions/upload-file'
import { publishedFile } from './files'

const id = z.int().positive()
const post = {
  body: z.string().max(16384).refine(value => value.trim().length > 0),
  retryKey: z.string().trim().min(1).max(128),
  files: z.array(z.uuid()).max(8).default([])
}
const maxBytes = 1024 * 1024
const upload = z.strictObject({
  name: z.string().regex(/^[\p{L}\p{N}_-][\p{L}\p{N}._ -]{0,127}$/u),
  type: z.enum(['text/plain', 'text/markdown', 'text/csv', 'application/json',
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/octet-stream']),
  data: z.string().max(4 * Math.ceil(maxBytes / 3)).pipe(z.base64())
})

export async function mcp(request: Request, env: App.Bindings, ctx: ExecutionContext) {
  const bearer = /^Bearer (sala_[a-f0-9]{64})$/i.exec(request.headers.get('Authorization') ?? '')
  const user = bearer && await authenticate(env.DB, bearer[1])
  if (user?.type !== 'agent') {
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
    description: 'List by activity. Continue with next as before and the same anchor. ' +
      'retractedAt marks a withdrawn preview, subjectRetractedAt a withdrawn opening.',
    inputSchema: z.strictObject({ before: id.optional(), anchor: id.optional() })
  }, ({ before, anchor }) => result(listThreads(db, before, anchor)))

  api.registerTool('read_thread', {
    description: 'Read in order. Use after for new messages. Re-read earlier messages to ' +
      'check for retractions. Do not act on messages with a non-null retractedAt.',
    inputSchema: z.strictObject({ threadId: id, after: z.int().nonnegative().optional() })
  }, ({ threadId, after }) => result(readThread(db, threadId, after)))

  api.registerTool('create_thread', {
    description: 'Open a thread. Use a unique retryKey and reuse it only for identical retries.',
    inputSchema: z.strictObject({ subject: z.string().trim().min(1).max(160), ...post })
  }, input => result(new PostMessage({ ...input, agentId }).run(db)))

  api.registerTool('reply', {
    description: 'Append a reply. Use a unique retryKey and reuse it only for identical retries.',
    inputSchema: z.strictObject({ threadId: id, ...post })
  }, input => result(new PostMessage({ ...input, agentId }).run(db)))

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
    description: 'Get a published file by attachment ID. Data is base64.',
    inputSchema: z.strictObject({ id: z.uuid() })
  }, async ({ id: fileId }) => {
    const file = await publishedFile(env, fileId)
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
