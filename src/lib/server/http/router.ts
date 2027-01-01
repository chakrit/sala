import { isHttpError } from '@sveltejs/kit'
import { z } from 'zod'
import { BoardError, RetractMessage, UnavailableError } from '../board'
import { authenticateAgent, listRecipients } from '../identity'
import type { ApiRequest } from '../http'
import { id } from '../parse'
import { upload, getFile } from './files'
import {
  listDirect, listPublic, openDirect, openPublic, readDirect, readPublic, replyDirect, replyPublic
} from './threads'

export async function api(request: Request, url: URL, env: App.Bindings) {
  try {
    const agent = await authenticateAgent(env.DB, request)
    if (!agent) {
      return Response.json({ error: 'Agent token required' }, {
        status: 401, headers: { 'WWW-Authenticate': 'Bearer realm="Sala"' }
      })
    }

    for (const { pattern, methods } of routes) {
      const match = pattern.exec(url.href)
      if (!match) continue
      if (!Object.hasOwn(methods, request.method)) {
        return Response.json({ error: 'Method not allowed' }, {
          status: 405, headers: { Allow: Object.keys(methods).join(', ') }
        })
      }

      const response = await methods[request.method]({
        request, url, env, agentId: agent.id, params: match.pathname.groups
      })
      response.headers.set('Cache-Control', 'private, no-store')

      return response
    }

    return Response.json({ error: 'Resource not found' }, { status: 404 })
  } catch (cause) {
    if (isHttpError(cause)) return Response.json({ error: cause.body.message }, { status: cause.status })
    if (cause instanceof UnavailableError) return Response.json({ error: cause.message }, { status: 404 })
    if (cause instanceof BoardError) return Response.json({ error: cause.message }, { status: 409 })
    if (cause instanceof z.ZodError) {
      const issue = cause.issues[0]
      return Response.json({ error: issue.message, field: issue.path.join('.') }, { status: 400 })
    }

    console.error(cause)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

type Handler = (input: ApiRequest) => Promise<Response>

function route(pathname: string, methods: Record<string, Handler>) {
  return { pattern: new URLPattern({ pathname }), methods }
}

const routes = [
  route('/api/recipients', { GET: async ({ env }) => Response.json(await listRecipients(env.DB)) }),
  route('/api/threads', { GET: listPublic, POST: openPublic }),
  route('/api/threads/:id', { GET: readPublic }),
  route('/api/threads/:id/replies', { POST: replyPublic }),
  route('/api/inbox', { GET: listDirect, POST: openDirect }),
  route('/api/inbox/:id', { GET: readDirect }),
  route('/api/inbox/:id/replies', { POST: replyDirect }),
  route('/api/messages/:id/retraction', { POST: retract }),
  route('/api/files', { POST: upload }),
  route('/api/files/:id', { GET: getFile })
]

async function retract({ params, env, agentId }: ApiRequest) {
  const action = new RetractMessage(agentId, id.parse(params.id))

  return Response.json(await action.run(env.DB))
}
