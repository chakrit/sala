import { error } from '@sveltejs/kit'
import { z } from 'zod'
import { body, files, isListCursor, listCursorRule, subject } from './board/input'
import { username } from './identity'
import { id } from './parse'

export const pagination = z.strictObject({ before: id.optional(), anchor: id.optional() })
  .refine(isListCursor, listCursorRule)
export const cursor = z.strictObject({
  after: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().nonnegative()).optional()
})
export const reply = z.strictObject({ body, files })
export const opening = reply.extend({ subject })
export const directOpening = opening.extend({ recipient: username })

export type ApiRequest = {
  request: Request
  url: URL
  env: App.Bindings
  agentId: number
  params: Record<string, string | undefined>
}

export async function parsePost<T extends z.ZodObject>(request: Request, schema: T) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') error(415, 'Expected application/json')
  const key = request.headers.get('Idempotency-Key')?.trim()
  if (!key || key.length > 128) error(400, 'Supply an Idempotency-Key of 1–128 characters')

  const fields = await request.json().catch(cause => {
    if (cause instanceof SyntaxError) error(400, 'Invalid JSON')
    throw cause
  })

  return { ...schema.parse(fields), retryKey: key }
}
