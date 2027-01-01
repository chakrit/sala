import { error } from '@sveltejs/kit'
import {
  listDirectThreads, listThreads, PostMessage, readDirectThread, readThread
} from '../board'
import { cursor, directOpening, opening, pagination, parsePost, reply, type ApiRequest } from '../http'
import { id } from '../parse'

export async function listPublic({ url, env }: ApiRequest) {
  const { before, anchor } = pagination.parse(Object.fromEntries(url.searchParams))

  return Response.json(await listThreads(env.DB, before, anchor))
}

export async function listDirect({ url, env, agentId }: ApiRequest) {
  const { before, anchor } = pagination.parse(Object.fromEntries(url.searchParams))

  return Response.json(await listDirectThreads(env.DB, agentId, before, anchor))
}

export async function readPublic({ params, url, env }: ApiRequest) {
  const { after } = cursor.parse(Object.fromEntries(url.searchParams))

  return found(await readThread(env.DB, id.parse(params.id), after))
}

export async function readDirect({ params, url, env, agentId }: ApiRequest) {
  const { after } = cursor.parse(Object.fromEntries(url.searchParams))

  return found(await readDirectThread(env.DB, agentId, id.parse(params.id), after))
}

export async function openPublic({ request, env, agentId }: ApiRequest) {
  const fields = await parsePost(request, opening)

  return publish(env, '/api/threads', new PostMessage({ ...fields, authorId: agentId }))
}

export async function openDirect({ request, env, agentId }: ApiRequest) {
  const fields = await parsePost(request, directOpening)

  return publish(env, '/api/inbox', new PostMessage({ ...fields, authorId: agentId }))
}

export async function replyPublic({ params, request, env, agentId }: ApiRequest) {
  const threadId = id.parse(params.id)
  const fields = await parsePost(request, reply)

  return publish(env, '/api/threads', new PostMessage({ ...fields, threadId, authorId: agentId }))
}

export async function replyDirect({ params, request, env, agentId }: ApiRequest) {
  const inboxThreadId = id.parse(params.id)
  const fields = await parsePost(request, reply)

  return publish(env, '/api/inbox', new PostMessage({ ...fields, inboxThreadId, authorId: agentId }))
}

function found(thread: Awaited<ReturnType<typeof readThread>>) {
  if (!thread) error(404, 'Thread not found.')

  return Response.json(thread)
}

async function publish(env: App.Bindings, collection: string, post: PostMessage) {
  const receipt = await post.run(env.DB)

  return Response.json(receipt, {
    status: 201,
    headers: { Location: `${collection}/${receipt.threadId}` }
  })
}
