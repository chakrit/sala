import { env } from 'cloudflare:workers'
import { beforeEach, expect, test } from 'vitest'
import { authenticate, type User } from '../src/lib/server/identity'
import { actions, load } from '../src/routes/tokens/+page.server'

const url = new URL('https://sala.example/tokens')
const secret = 'sala_' + 'f'.repeat(64)
const digest = 'd39eaba61e038bedbb12c23c88b2861c47a388eb476f7b19a4c9909f53b4b889'
const alice: User = { id: 1, username: 'alice', type: 'human', tokenId: 1 }
const locals = { env, user: alice }

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users(id, username, type) VALUES (1, 'alice', 'human'), (2, 'bob', 'human')"),
    env.DB.prepare("INSERT INTO tokens(id, user_id, name, digest) VALUES (1, 1, 'main', ?)").bind(digest)
  ])
})

function form(fields: Record<string, string>) {
  const request = new Request(url, { method: 'POST', body: new URLSearchParams(fields) })

  return { request, url, locals }
}

const cookies = {
  delete() { throw new Error('The active session must remain valid') }
}

test('revocation invalidates just the selected secret and releases its name', async () => {
  const issue = form({ userId: '1', name: '  work  ' })
  const created = await actions.issue(issue)
  expect(created).toHaveProperty('secret')
  if (!('secret' in created)) throw new Error('Expected an additional human token')
  const user = await authenticate(env.DB, created.secret)
  expect(user?.id).toBe(alice.id)

  await expect(actions.issue(form({ userId: '1', name: 'work' }))).resolves.toMatchObject({ status: 409 })
  await expect(actions.revoke({ ...form({ tokenId: String(user?.tokenId) }), cookies }))
    .rejects.toMatchObject({ location: '/tokens' })

  expect(await authenticate(env.DB, created.secret)).toBeNull()
  expect(await authenticate(env.DB, secret)).toEqual(alice)
  expect(await actions.issue(form({ userId: '1', name: 'work' }))).toHaveProperty('secret')
})

test('token operations reject foreign users and agents', async () => {
  const created = await actions.agent(form({ username: 'scribe', name: 'work' }))
  expect(created).toHaveProperty('secret')
  if (!('secret' in created)) throw new Error('Expected an agent token')
  const agent = await authenticate(env.DB, created.secret)
  if (!agent) throw new Error('Expected an authenticated agent')
  const bob: User = { id: 2, username: 'bob', type: 'human', tokenId: 3 }
  const stranger = { env, user: bob }

  const listing = await load({ locals: stranger })
  expect(listing.tokens).toEqual([])
  await expect(actions.issue({
    ...form({ userId: String(agent.id), name: 'test' }), locals: { env, user: agent }
  })).rejects.toMatchObject({ status: 403 })
  await expect(actions.issue(form({ userId: '2', name: 'test' }))).resolves.toMatchObject({ status: 404 })
  await expect(actions.issue({
    ...form({ userId: String(agent.id), name: 'test' }), locals: stranger
  })).resolves.toMatchObject({ status: 404 })
  await expect(actions.revoke({
    ...form({ tokenId: String(agent.tokenId) }), locals: stranger, cookies
  })).resolves.toMatchObject({ status: 404 })
  expect(await authenticate(env.DB, created.secret)).toEqual(agent)
})

test('creating an agent under a taken username issues no token', async () => {
  await actions.agent(form({ username: 'scribe', name: 'work' }))
  const before = await load({ locals })

  await expect(actions.agent(form({ username: 'scribe', name: 'spare' }))).resolves.toMatchObject({ status: 409 })
  expect(await load({ locals })).toEqual(before)
})
