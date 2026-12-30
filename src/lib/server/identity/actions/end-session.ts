import type { Cookies } from '@sveltejs/kit'
import { sessionCookie } from '..'

export class EndSession {
  run(cookies: Pick<Cookies, 'delete'>) {
    cookies.delete(sessionCookie, { path: '/' })
  }
}
