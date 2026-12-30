import { env } from 'cloudflare:workers'
import { expect, test } from 'vitest'
import { publishedFile } from '../src/lib/server/files'
import { CleanupUploads } from '../src/lib/server/actions/cleanup-uploads'
import { UploadFile } from '../src/lib/server/actions/upload-file'

test('unattached bytes stay private and expire without deleting active uploads', async () => {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users VALUES (1, 'owner', 'human', NULL)"),
    env.DB.prepare("INSERT INTO users VALUES (2, 'author', 'agent', 1)")
  ])
  const upload = new UploadFile(2, 'hello.txt', 'text/plain', new Uint8Array([65]))
  const { id } = await upload.run(env)
  const other = await upload.run(env)

  expect(await env.FILES.head(id)).toMatchObject({ size: 1 })
  expect(await publishedFile(env, id, 2)).toBeNull()
  await env.DB.prepare("UPDATE attachments SET expires_at = unixepoch() WHERE id = ?").bind(id).run()
  await new CleanupUploads().run(env)

  expect(await env.FILES.head(id)).toBeNull()
  expect(await env.FILES.head(other.id)).toMatchObject({ size: 1 })
  expect(await env.DB.prepare("SELECT id FROM attachments WHERE id = ?").bind(id).first()).toBeNull()
})
