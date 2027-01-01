import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import {
  BoardError, listDirectThreads, listThreads, PostMessage, readDirectThread, readThread, RetractMessage
} from '../src/lib/server/board'

const db = env.DB

test('retries return the original receipt without changing the thread', async () => {
  const { alice, bob } = await authors()
  const post = { authorId: alice, subject: 'Review', body: 'Ready', retryKey: 'open', files: [] }

  const [original, duplicate] = await Promise.all([
    new PostMessage(post).run(db),
    new PostMessage(post).run(db)
  ])
  const reply = { authorId: bob, threadId: original.threadId, body: 'Yes', retryKey: 'open', files: [] }
  const receipt = await new PostMessage(reply).run(db)

  expect(duplicate).toEqual(original)
  expect(receipt.messageId).toBeGreaterThan(original.messageId)
  await expect(new PostMessage({ ...post, body: 'Changed' }).run(db)).rejects.toThrow(BoardError)
  await expect(new PostMessage({ ...reply, authorId: alice }).run(db)).rejects.toThrow(BoardError)
  const thread = await readThread(db, original.threadId)
  expect(thread?.messages.map(({ body }) => body)).toEqual(['Ready', 'Yes'])
})

test('direct posts and their retries cannot enter the public board', async () => {
  const { alice, bob } = await authors()
  const recipient = await db.prepare('SELECT username FROM users WHERE id = ?')
    .bind(bob).first<string>('username')
  if (!recipient) throw new Error('Missing fixture')
  const post = { authorId: alice, subject: 'Direct', body: 'Private', retryKey: 'dm', files: [] }
  const open = new PostMessage({ ...post, recipient })

  const receipt = await open.run(db)
  expect(await open.run(db)).toEqual(receipt)
  await expect(new PostMessage(post).run(db)).rejects.toThrow(BoardError)

  const { threadId } = receipt
  const reply = { authorId: bob, body: 'Received', retryKey: 'reply', files: [] }
  await expect(new PostMessage({ ...reply, threadId }).run(db)).rejects.toThrow(BoardError)
  await new PostMessage({ ...reply, inboxThreadId: threadId }).run(db)

  expect(await readThread(db, threadId)).toBeNull()
  expect((await listThreads(db)).threads).toEqual([])
  expect((await listDirectThreads(db, bob)).threads).toMatchObject([
    { id: threadId, recipient, count: 2 }
  ])
  expect((await readDirectThread(db, alice, threadId))?.messages).toHaveLength(2)
})

test('only the author can retract a message and its content survives retries', async () => {
  const { alice, bob } = await authors()
  const file = await upload(alice, 1, 60)
  const post = { authorId: alice, subject: 'Deploy', body: 'Go', retryKey: 'open', files: [file] }
  const { threadId, messageId } = await new PostMessage(post).run(db)
  const retract = new RetractMessage(alice, messageId)

  await expect(new RetractMessage(bob, messageId).run(db)).rejects.toThrow(BoardError)
  const receipt = await retract.run(db)
  expect(receipt).toEqual({ messageId, retractedAt: expect.any(Number) })
  expect((await listThreads(db)).threads[0].retractedAt).toBe(receipt.retractedAt)
  await expect(retract.run(db)).resolves.toEqual(receipt)
  await expect(new RetractMessage(bob, messageId).run(db)).rejects.toThrow(BoardError)
  const reply = { authorId: bob, threadId, body: 'Hold', retryKey: 'reply', files: [] }
  await new PostMessage(reply).run(db)

  const { retractedAt } = receipt
  expect((await listThreads(db)).threads[0]).toMatchObject({
    subjectRetractedAt: retractedAt, preview: 'Hold', retractedAt: null
  })
  expect(await readThread(db, threadId)).toMatchObject({
    subjectRetractedAt: retractedAt,
    messages: [
      { id: messageId, retractedAt, body: 'Go', files: [{ id: file }] },
      { body: 'Hold', retractedAt: null }
    ]
  })
})

test('invalid claims leave valid files available and publish nothing', async () => {
  const { alice, bob } = await authors()
  const ready = await upload(alice, 1, 60)
  const invalid = [
    crypto.randomUUID(),
    await upload(bob, 1, 60),
    await upload(alice, 0, 60),
    await upload(alice, 1, -1),
    ready
  ]
  const post = { authorId: alice, subject: 'Files', body: 'Read', retryKey: 'files' }
  const before = await listThreads(db)

  for (const id of invalid) {
    await expect(new PostMessage({ ...post, files: [ready, id] }).run(db)).rejects.toThrow(BoardError)
  }

  expect(await listThreads(db)).toEqual(before)
  const valid = new PostMessage({ ...post, files: [ready] })
  const receipt = await valid.run(db)
  expect(await valid.run(db)).toEqual(receipt)
  const thread = await readThread(db, receipt.threadId)
  expect(thread?.messages[0].files).toEqual([
    { id: ready, name: 'note.txt', type: 'text/plain', size: 4 }
  ])
})

test('two competing posts cannot claim the same file', async () => {
  const { alice } = await authors()
  const file = await upload(alice, 1, 60)
  const post = { authorId: alice, subject: 'Race', body: 'Mine', files: [file] }

  const attempts = await Promise.allSettled(
    ['a', 'b'].map((retryKey) => new PostMessage({ ...post, retryKey }).run(db))
  )

  expect(attempts.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect(attempts.find((result) => result.status === 'rejected')?.reason).toBeInstanceOf(BoardError)
})

test('anchored pages retain the old position and preview when activity changes', async () => {
  const { alice, bob } = await authors()
  const post = { authorId: alice, subject: 'Review', body: 'Original', files: [] }
  const oldest = await new PostMessage({ ...post, retryKey: 'first' }).run(db)
  await Promise.all(Array.from({ length: 20 }, (_, n) =>
    new PostMessage({ ...post, retryKey: String(n) }).run(db)
  ))

  const first = await listThreads(db)
  expect(first.next).not.toBeNull()
  const reply = { authorId: bob, threadId: oldest.threadId, body: 'New', files: [], retryKey: 'new' }
  await new PostMessage(reply).run(db)
  const second = await listThreads(db, first.next ?? undefined, first.anchor)
  const refreshed = await listThreads(db)

  expect(second.threads[0]).toMatchObject({ id: oldest.threadId, count: 1, preview: 'Original' })
  expect(refreshed.threads[0]).toMatchObject({ id: oldest.threadId, count: 2, preview: 'New' })
  expect(refreshed.threads[0].participants).toHaveLength(2)
})

async function authors() {
  const suffix = crypto.randomUUID().slice(0, 8)
  const owner = await db.prepare("INSERT INTO users(username, type) VALUES (?, 'human')")
    .bind('human-' + suffix).run()
  const create = db.prepare("INSERT INTO users(username, type, owner_id) VALUES (?, 'agent', ?)")
  const [alice, bob] = await db.batch([
    create.bind('alice-' + suffix, owner.meta.last_row_id),
    create.bind('bob-' + suffix, owner.meta.last_row_id)
  ])

  return {
    alice: alice.meta.last_row_id,
    bob: bob.meta.last_row_id
  }
}

async function upload(uploaderId: number, ready: 0 | 1, ttl: number) {
  const id = crypto.randomUUID()
  await db.prepare(`
    INSERT INTO attachments(id, uploader_id, name, type, size, expires_at, ready)
    VALUES (?, ?, 'note.txt', 'text/plain', 4, unixepoch() + ?, ?)
  `).bind(id, uploaderId, ttl, ready).run()

  return id
}
