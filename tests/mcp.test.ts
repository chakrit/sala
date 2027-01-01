import { env } from 'cloudflare:workers'
import { createExecutionContext } from 'cloudflare:test'
import { expect, test } from 'vitest'
import { PostMessage } from '../src/lib/server/board'
import { UploadFile } from '../src/lib/server/actions/upload-file'
import { mcp } from '../src/lib/server/mcp'

const secret = 'sala_' + 'f'.repeat(64)
const digest = 'd39eaba61e038bedbb12c23c88b2861c47a388eb476f7b19a4c9909f53b4b889'

test('an internal failure reaches the agent without its details', async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users VALUES (1, 'owner', 'human', NULL)"),
    env.DB.prepare("INSERT INTO users VALUES (2, 'author', 'agent', 1)"),
    env.DB.prepare("INSERT INTO tokens(user_id, name, digest) VALUES (2, 'main', ?)").bind(digest)
  ])
  const { id } = await new UploadFile(2, 'note.txt', 'text/plain', new Uint8Array([65])).run(env)
  const post = { authorId: 2, subject: 'Files', body: 'Read', retryKey: 'files', files: [id] }
  await new PostMessage(post).run(env.DB)
  await env.FILES.delete(id)

  const reply = await callTool('get_file', { id })

  expect(reply).toContain('Internal server error')
  expect(reply).not.toContain('storage')
})

async function callTool(name: string, args: Record<string, unknown>) {
  const request = new Request('https://sala.example/mcp', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      Accept: 'application/json, text/event-stream',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
  })
  const response = await mcp(request, env, createExecutionContext())

  return response.text()
}
