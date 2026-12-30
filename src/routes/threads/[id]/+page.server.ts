import { inbox } from '$lib/server/inbox'

type ThreadRequest = {
  locals: Pick<App.Locals, 'env'>
  params: { id: string }
  url: URL
}

export function load({ locals, url, params }: ThreadRequest) {
  return inbox(locals.env.DB, url, params.id)
}
