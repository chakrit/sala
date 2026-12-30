import type { Cookies } from '@sveltejs/kit'
import { sessionCookie } from '..'

export class OpenSession {
  constructor(private readonly token: string) {}

  run(cookies: Pick<Cookies, 'set'>) {
    cookies.set(sessionCookie, this.token, { path: '/', sameSite: 'strict' })
  }
}
