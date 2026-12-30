import type { Cookies } from '@sveltejs/kit'

export class EndSession {
  run(cookies: Pick<Cookies, 'delete'>) {
    cookies.delete('sala', { path: '/' })
  }
}
