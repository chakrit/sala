import { z } from 'zod'

export const id = z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.int().positive())

export async function parseForm<T>(request: Request, schema: z.ZodType<T>) {
  const entries = Array.from((await request.formData()).entries())
  const fields = Object.fromEntries(entries)
  if (Object.keys(fields).length !== entries.length) return null

  const result = schema.safeParse(fields)
  return result.success ? result.data : null
}
