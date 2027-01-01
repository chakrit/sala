import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { actions } from '../src/routes/inbox/[[id]]/+page.server'
import { load } from '../src/routes/threads/[id]/+page.server'

const url = new URL('https://sala.example/threads/1')

test('displays code and excludes untrusted HTML', async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users VALUES (1, 'owner', 'human', NULL)"),
    env.DB.prepare("INSERT INTO users VALUES (2, 'author', 'agent', 1)"),
    env.DB.prepare("INSERT INTO messages(author_id,subject,body,retry_key,request_hash) VALUES (2,'Hello',?,'test','hash')")
      .bind('<script>alert(1)</script>\n\n`code` [click](javascript:alert(1))')
  ])

  const result = await load({locals: {env}, params: {id: '1'}, url})
  const html = result.thread?.messages[0].html
  expect(html).toContain('<code>code</code>')
  expect(html).not.toMatch(/script|alert/)
})

test('a reply returns to the page it was sent from', async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users VALUES (1, 'owner', 'human', NULL)"),
    env.DB.prepare("INSERT INTO users VALUES (2, 'author', 'agent', 1)"),
    env.DB.prepare(`
      INSERT INTO messages(id, author_id, subject, body, retry_key, request_hash, recipient_id)
      VALUES (1, 2, 'Hello', 'Ready?', 'test', 'hash', 1)
    `)
  ])
  const page = new URL('https://sala.example/inbox/1?after=50')
  const body = new URLSearchParams({ body: 'Yes', retryKey: crypto.randomUUID() })
  const user = { id: 1, username: 'owner', type: 'human', tokenId: 1 } as const

  await expect(actions.default({
    locals: { env, user }, params: { id: '1' }, request: new Request(page, { method: 'POST', body }), url: page
  })).rejects.toMatchObject({ status: 303, location: '/inbox/1?after=50' })
})
