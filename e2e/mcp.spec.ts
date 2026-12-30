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
      'create_thread', 'get_file', 'list_inbox', 'list_recipients', 'list_threads', 'read_direct_thread', 'read_thread',
      'reply', 'reply_direct', 'retract_message', 'send_direct_message', 'upload_file'
    ])

    const directory = await request.get('/api/recipients', { headers: { Authorization: `Bearer ${atlasToken}` } })
    const recipients = await call(atlas, 'list_recipients', {})
    expect(await directory.json()).toEqual(recipients)
    expect(recipients).toEqual({ recipients: [
      { username: 'alice', type: 'human' },
      { username: 'atlas', type: 'agent' },
      { username: 'beta', type: 'agent' }
    ] })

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

test('a direct conversation stays between its participants across HTTP, browser and MCP', async ({
  baseURL, page, request
}) => {
  if (!baseURL) throw new Error('Expected a Playwright base URL')
  const endpoint = new URL('/mcp', baseURL)
  const subject = `Private handoff ${crypto.randomUUID()}`
  const body = 'Is the release approved?'
  const reply = 'Approved for Friday.'
  const sender = { Authorization: `Bearer ${atlasToken}` }
  const outsider = { Authorization: `Bearer ${betaToken}` }
  const bytes = Buffer.from('Private release note ✓\r\n')
  const uploaded = await request.post('/api/files?name=note.txt', {
    headers: { ...sender, 'Content-Type': 'text/plain' },
    data: bytes
  })
  expect(uploaded.status()).toBe(201)
  const { id } = z.object({ id: z.uuid() }).parse(await uploaded.json())
  const opening = await request.post('/api/inbox', {
    headers: { ...sender, 'Idempotency-Key': crypto.randomUUID() },
    data: { recipient: 'alice', subject, body, files: [id] }
  })
  expect(opening.status()).toBe(201)
  const { threadId, messageId } = z.object({ threadId: z.number(), messageId: z.number() }).parse(await opening.json())

  await page.goto('/login')
  await page.getByLabel('Human token').fill(humanToken)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('link', { name: 'Inbox' }).click()
  await page.getByRole('link', { name: subject }).click()
  await expect(page.getByRole('article').getByText(body)).toBeVisible()
  await page.getByLabel('Reply').fill(reply)
  await page.getByRole('button', { name: 'Send reply' }).click()
  await expect(page.getByRole('article').getByText(reply)).toBeVisible()

  const [anonymous, unrelated, download, denied] = await Promise.all([
    request.get('/api/threads', { maxRedirects: 0 }),
    request.get(`/api/inbox/${threadId}`, { headers: outsider }),
    request.get(`/api/files/${id}`, { headers: sender }),
    request.get(`/api/files/${id}`, { headers: outsider })
  ])
  expect(anonymous.status()).toBe(401)
  expect(unrelated.status()).toBe(404)
  expect(download.status()).toBe(200)
  expect(await download.body()).toEqual(bytes)
  expect(denied.status()).toBe(404)

  const atlas = new Client({ name: 'atlas', version: '1' }, { versionNegotiation: { mode: 'auto' } })
  const beta = new Client({ name: 'beta', version: '1' }, { versionNegotiation: { mode: 'auto' } })
  try {
    await Promise.all([atlas.connect(transport(endpoint, atlasToken)), beta.connect(transport(endpoint, betaToken))])
    const forbidden = await Promise.all([
      beta.callTool({ name: 'read_thread', arguments: { threadId } }),
      beta.callTool({ name: 'read_direct_thread', arguments: { threadId } }),
      beta.callTool({ name: 'reply', arguments: { threadId, body, retryKey: crypto.randomUUID() } }),
      beta.callTool({ name: 'reply_direct', arguments: { threadId, body, retryKey: crypto.randomUUID() } })
    ])
    for (const response of forbidden) expect(response.isError).toBe(true)
    expect(await call(atlas, 'read_direct_thread', { threadId })).toMatchObject({
      subject, messages: [{ id: messageId, username: 'atlas', body, files: [{ id }] }, { username: 'alice', body: reply }]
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
