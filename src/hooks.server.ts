import { error, redirect, type Handle } from '@sveltejs/kit'
import { authenticate, sessionCookie } from '$lib/server/identity'

export const handle: Handle = async ({ event, resolve }) => {
  if (!event.platform) error(503, 'Worker bindings unavailable')

  const { env } = event.platform
  const token = event.cookies.get(sessionCookie)
  const identity = token ? await authenticate(env.DB, token) : null
  const user = identity?.type === 'human' ? identity : null

  const login = event.route.id === '/login'
  const publicPage = login || event.route.id === '/docs'
  if (!publicPage && !user) redirect(303, '/login')
  if (login && user) redirect(303, '/')

  event.locals.env = env
  event.locals.user = user
  const response = await resolve(event)
  response.headers.set('Cache-Control', 'private, no-store')

  return response
}
