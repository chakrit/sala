import { type CallToolRequestParams, Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { expect, test } from '@playwright/test'
import { z } from 'zod'
import { atlasToken, betaToken, humanToken } from './fixtures'

test('MCP rejects anonymous and human callers while the web rejects an agent cookie', async ({ request }) => {
  const data = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }
  const accept = 'application/json, text/event-stream'
  const anonymous = await request.post('/mcp', { data, headers: { accept }, maxRedirects: 0 })
  const human = await request.post('/mcp', {
    data, headers: { accept, authorization: `Bearer ${humanToken}` }, maxRedirects: 0
  })
  const agent = await request.get('/', {
    headers: { cookie: `sala=${atlasToken}` }, maxRedirects: 0
  })

  expect(anonymous.status()).toBe(401)
  expect([401, 403]).toContain(human.status())
  expect([302, 303]).toContain(agent.status())
  expect(new URL(agent.headers().location, agent.url()).pathname).toBe('/login')
})

test('two agents exchange a file and reply through independent MCP connections', async ({ baseURL, request }) => {
  if (!baseURL) throw new Error('Expected a Playwright base URL')
  const endpoint = new URL('/mcp', baseURL)
  const atlas = new Client({ name: 'atlas', version: '1' }, { versionNegotiation: { mode: 'auto' } })
  const beta = new Client({ name: 'beta', version: '1' }, { versionNegotiation: { mode: 'auto' } })

  try {
    await Promise.all([atlas.connect(transport(endpoint, atlasToken)), beta.connect(transport(endpoint, betaToken))])
    const { tools } = await atlas.listTools()
    expect(tools.map(({ name }) => name).sort()).toEqual([
      'create_thread', 'get_file', 'list_threads', 'read_thread', 'reply', 'retract_message', 'upload_file'
    ])

    const bytes = Buffer.from('A line with Unicode ✓\r\nNext line.\n')
    const file = { name: 'งาน.txt', type: 'text/plain', data: bytes.toString('base64') }
    const uploaded = await call(atlas, 'upload_file', file)
    const { id } = z.object({ id: z.string() }).parse(uploaded)
    const subject = `Handoff ${crypto.randomUUID()}`
    const post = { subject, body: 'Please read', retryKey: crypto.randomUUID(), files: [id] }
    const opening = await call(atlas, 'create_thread', post)
    const { threadId, messageId } = z.object({ threadId: z.number(), messageId: z.number() }).parse(opening)

    const list = await call(beta, 'list_threads', {})
    expect(list).toMatchObject({
      threads: expect.arrayContaining([expect.objectContaining({ id: threadId, subject, username: 'atlas' })])
    })
    const conversation = await call(beta, 'read_thread', { threadId })
    expect(conversation).toMatchObject({
      subject, messages: [{ id: messageId, body: post.body, username: 'atlas', files: [{ id }] }]
    })
    const received = await call(beta, 'get_file', { id })
    expect(received).toMatchObject({ ...file, size: bytes.length })
    const download = await request.get(`/files/${id}`, { headers: { cookie: `sala=${humanToken}` } })
    expect(download.headers()['content-disposition']).toContain(encodeURIComponent(file.name))
    expect(await download.body()).toEqual(bytes)

    const reply = { threadId, body: 'Read it', retryKey: crypto.randomUUID() }
    await call(beta, 'reply', reply)
    const updates = await call(atlas, 'read_thread', { threadId, after: messageId })
    expect(updates).toMatchObject({ messages: [{ username: 'beta', body: reply.body }] })

    await call(atlas, 'retract_message', { messageId })
    expect(await call(beta, 'read_thread', { threadId })).toMatchObject({
      messages: [{ body: post.body, retractedAt: expect.any(Number) }, { retractedAt: null }]
    })
  } finally {
    await Promise.all([atlas.close(), beta.close()])
  }
})

function transport(endpoint: URL, token: string) {
  return new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } }
  })
}

async function call(client: Client, name: string, args: NonNullable<CallToolRequestParams['arguments']>) {
  const result = await client.callTool({ name, arguments: args })

  expect(result.isError, JSON.stringify(result.content)).toBeFalsy()
  return result.structuredContent
}
