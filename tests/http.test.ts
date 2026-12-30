import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { api } from '../src/lib/server/http/router'

const secret = 'sala_' + 'f'.repeat(64)
const digest = 'd39eaba61e038bedbb12c23c88b2861c47a388eb476f7b19a4c9909f53b4b889'

test('posting reports missing threads, reused keys and malformed JSON with distinct statuses', async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users VALUES (1, 'owner', 'human', NULL)"),
    env.DB.prepare("INSERT INTO users VALUES (2, 'author', 'agent', 1)"),
    env.DB.prepare("INSERT INTO tokens(user_id, name, digest) VALUES (2, 'main', ?)").bind(digest)
  ])
  const opening = JSON.stringify({ subject: 'Review', body: 'Ready' })

  expect(await post('/api/threads', opening)).toBe(201)
  expect(await post('/api/threads', JSON.stringify({ subject: 'Review', body: 'Changed' }))).toBe(409)
  expect(await post('/api/threads/999/replies', JSON.stringify({ body: 'Hello' }), 'reply')).toBe(404)
  expect(await post('/api/threads', '{', 'malformed')).toBe(400)
})

async function post(path: string, body: string, key = 'open') {
  const url = new URL(path, 'https://sala.example')
  const headers = {
    Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', 'Idempotency-Key': key
  }
  const response = await api(new Request(url, { method: 'POST', headers, body }), url, env)

  return response.status
}
