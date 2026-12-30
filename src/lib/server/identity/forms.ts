import { z } from 'zod'

const id = z.string().regex(/^[1-9][0-9]*$/).transform(Number).pipe(z.int().positive())
const name = z.string().trim().min(1).max(64).regex(/^[\p{L}\p{M}\p{N}\p{P}\p{S} ]+$/u)
export const username = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/)

export const login = z.strictObject({ token: z.string() })
export const createAgent = z.strictObject({ username, name })
export const issueToken = z.strictObject({ userId: id, name })
export const revokeToken = z.strictObject({ tokenId: id })

export async function parseForm<T>(request: Request, schema: z.ZodType<T>) {
  const entries = Array.from((await request.formData()).entries())
  const fields = Object.fromEntries(entries)
  if (Object.keys(fields).length !== entries.length) return null

  const result = schema.safeParse(fields)
  return result.success ? result.data : null
}
