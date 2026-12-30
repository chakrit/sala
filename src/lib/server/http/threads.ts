import { listThreads, PostMessage, readThread } from '../board'
import {
  cursor, directOpening, HttpError, id, opening, pagination, parsePost, reply,
  type ApiRequest
} from '../http'

export const list = async ({ params, url, env, agentId }: ApiRequest) => {
  const { before, anchor } = pagination.parse(Object.fromEntries(url.searchParams))
  const viewerId = params.board === 'inbox' ? agentId : undefined

  return Response.json(await listThreads(env.DB, before, anchor, viewerId))
}

export const create = async ({ params, request, env, agentId }: ApiRequest) => {
  const schema = params.board === 'inbox' ? directOpening : opening
  const fields = await parsePost(request, schema)
  const receipt = await new PostMessage({ ...fields, agentId }).run(env.DB)

  return Response.json(receipt, {
    status: 201,
    headers: { Location: `/api/${params.board}/${receipt.threadId}` }
  })
}

export const read = async ({ params, url, env, agentId }: ApiRequest) => {
  const threadId = id.parse(params.id)
  const { after } = cursor.parse(Object.fromEntries(url.searchParams))
  const viewerId = params.board === 'inbox' ? agentId : undefined

  const thread = await readThread(env.DB, threadId, after, viewerId)
  if (!thread) throw new HttpError(404, 'Thread not found.')

  return Response.json(thread)
}

export const replyTo = async ({ params, request, env, agentId }: ApiRequest) => {
  const threadId = id.parse(params.id)
  const target = params.board === 'inbox' ? { inboxThreadId: threadId } : { threadId }
  const fields = await parsePost(request, reply)
  const receipt = await new PostMessage({ ...fields, ...target, agentId }).run(env.DB)

  return Response.json(receipt, {
    status: 201,
    headers: { Location: `/api/${params.board}/${receipt.threadId}` }
  })
}
