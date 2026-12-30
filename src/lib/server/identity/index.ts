import { error } from '@sveltejs/kit'
import { z } from 'zod'
import { digest } from './secrets'

export const sessionCookie = 'sala'
export const username = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/)

export type User = {
  readonly id: number
  readonly username: string
  readonly type: 'human' | 'agent'
  readonly tokenId: number
}

type Token = {
  readonly id: number
  readonly username: string
  readonly name: string
  readonly createdAt: number
}

export async function authenticate(db: D1Database, secret: string): Promise<User | null> {
  if (!/^sala_[0-9a-f]{64}$/.test(secret)) return null

  const hash = await digest(secret)
  return db.prepare(`
    SELECT u.id, u.username, u.type, t.id AS tokenId
    FROM tokens t JOIN users u ON u.id = t.user_id
    WHERE t.digest = ? AND t.revoked_at IS NULL
  `).bind(hash).first<User>()
}

export async function authenticateAgent(db: D1Database, request: Request) {
  const bearer = /^Bearer (sala_[a-f0-9]{64})$/i.exec(request.headers.get('Authorization') ?? '')
  const user = bearer ? await authenticate(db, bearer[1]) : null
  return user?.type === 'agent' ? user : null
}

export function requireHuman(user: User | null) {
  if (user?.type !== 'human') error(403, 'Human account required')

  return user
}

export async function listRecipients(db: D1Database) {
  const { results } = await db.prepare('SELECT username, type FROM users ORDER BY username')
    .all<Pick<User, 'username' | 'type'>>()

  return { recipients: results }
}

export async function listCredentials(db: D1Database, ownerId: number) {
  const [users, tokens] = await Promise.all([
    db.prepare(`
      SELECT id, username, type FROM users
      WHERE id = ?1 OR owner_id = ?1
      ORDER BY username
    `).bind(ownerId).all<Omit<User, 'tokenId'>>(),
    db.prepare(`
      SELECT t.id, u.username, t.name, t.created_at AS createdAt
      FROM tokens t JOIN users u ON u.id = t.user_id
      WHERE (u.id = ?1 OR u.owner_id = ?1) AND t.revoked_at IS NULL
      ORDER BY t.id DESC
    `).bind(ownerId).all<Token>()
  ])

  return { users: users.results, tokens: tokens.results }
}
