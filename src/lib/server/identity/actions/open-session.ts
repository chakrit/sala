import type { Cookies } from '@sveltejs/kit'

export class OpenSession {
  constructor(private readonly token: string) {}

  run(cookies: Pick<Cookies, 'set'>) {
    cookies.set('sala', this.token, { path: '/', sameSite: 'strict' })
  }
}
