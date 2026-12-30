import { z } from 'zod'
import { id } from '../parse'
import { username } from '.'

const name = z.string().trim().min(1).max(64).regex(/^[\p{L}\p{M}\p{N}\p{P}\p{S} ]+$/u)

export const login = z.strictObject({ token: z.string() })
export const createAgent = z.strictObject({ username, name })
export const issueToken = z.strictObject({ userId: id, name })
export const revokeToken = z.strictObject({ tokenId: id })
