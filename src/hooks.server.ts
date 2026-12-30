import { error, redirect, type Handle } from '@sveltejs/kit'
import { authenticate } from '$lib/server/identity'

export const handle: Handle = async ({ event, resolve }) => {
  if (!event.platform) error(503, 'Worker bindings unavailable')
  const { env } = event.platform
  const token = event.cookies.get('sala')
  const user = token ? await authenticate(env.DB, token) : null
  const login = event.route.id === '/login'
  if (!login && user?.type !== 'human') redirect(303, '/login')
  if (login && user?.type === 'human') redirect(303, '/')

  event.locals.env = env
  event.locals.user = user
  const response = await resolve(event)

  response.headers.set('Cache-Control', 'private, no-store')
  return response
}
