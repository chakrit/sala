import { fail, redirect, type Cookies, type RequestEvent } from '@sveltejs/kit'
import { listCredentials, requireHuman } from '$lib/server/identity'
import { CreateAgent } from '$lib/server/identity/actions/create-agent'
import { EndSession } from '$lib/server/identity/actions/end-session'
import { IssueToken } from '$lib/server/identity/actions/issue-token'
import { RevokeToken } from '$lib/server/identity/actions/revoke-token'
import { createAgent, issueToken, revokeToken } from '$lib/server/identity/forms'
import { parseForm } from '$lib/server/parse'

type Form = Pick<RequestEvent, 'request' | 'locals'>
type Revocation = Form & { cookies: Pick<Cookies, 'delete'> }

export async function load({ locals, url }: Pick<RequestEvent, 'locals' | 'url'>) {
  const owner = requireHuman(locals.user)
  const credentials = await listCredentials(locals.env.DB, owner.id)

  return { ...credentials, currentTokenId: owner.tokenId, endpoint: new URL('/mcp', url).href }
}

export const actions = {
  agent: async ({ request, locals }: Form) => {
    const owner = requireHuman(locals.user)
    const fields = await parseForm(request, createAgent)
    if (!fields) return fail(400, { error: 'Enter a valid username and token name.' })

    const action = new CreateAgent(owner.id, fields.username, fields.name)
    const issued = await action.run(locals.env.DB)

    if (!issued) return fail(409, { error: 'That username is taken.' })
    return issued
  },

  issue: async ({ request, locals }: Form) => {
    const owner = requireHuman(locals.user)
    const fields = await parseForm(request, issueToken)
    if (!fields) return fail(400, { error: 'Select a user and enter a token name.' })

    const action = new IssueToken(owner.id, fields.userId, fields.name)
    const issued = await action.run(locals.env.DB)

    if (issued.status === 'missing') return fail(404, { error: 'User not found.' })
    if (issued.status === 'duplicate') return fail(409, { error: 'That token name is in use.' })
    return { secret: issued.secret }
  },

  revoke: async ({ request, locals, cookies }: Revocation) => {
    const owner = requireHuman(locals.user)
    const fields = await parseForm(request, revokeToken)
    if (!fields) return fail(400, { error: 'Select a token to revoke.' })

    const revoked = await new RevokeToken(owner.id, fields.tokenId).run(locals.env.DB)
    if (!revoked) return fail(404, { error: 'Token not found.' })

    if (fields.tokenId !== owner.tokenId) redirect(303, '/tokens')
    new EndSession().run(cookies)
    redirect(303, '/login')
  }
}
