import { z } from 'zod'
import { username } from './identity/forms'

export const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive())
export const pagination = z.strictObject({ before: id.optional(), anchor: id.optional() })
  .refine(({ before, anchor }) => before === undefined ? anchor === undefined :
    anchor !== undefined && before <= anchor, 'Use before and anchor together, with before at most anchor.')
export const cursor = z.strictObject({
  after: z.string().regex(/^\d+$/).transform(Number).pipe(z.int().nonnegative()).optional()
})
export const reply = z.strictObject({
  body: z.string().max(16384).refine(value => value.trim().length > 0),
  files: z.array(z.uuid()).max(8).default([])
})
export const opening = reply.extend({ subject: z.string().trim().min(1).max(160) })
export const directOpening = opening.extend({ recipient: username })

export type ApiRequest = {
  request: Request
  url: URL
  env: App.Bindings
  agentId: number
  params: Record<string, string | undefined>
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export async function parsePost<T extends z.ZodObject>(request: Request, schema: T) {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') throw new HttpError(415, 'Expected application/json')
  const key = request.headers.get('Idempotency-Key')?.trim()
  if (!key || key.length > 128) throw new HttpError(400, 'Supply an Idempotency-Key of 1–128 characters')
  const body = await request.json().catch(() => { throw new HttpError(400, 'Invalid JSON') })
  return { ...schema.parse(body), retryKey: key }
}
