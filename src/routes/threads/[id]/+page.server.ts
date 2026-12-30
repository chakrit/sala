import { publicPage } from '$lib/server/board-page'

type ThreadRequest = {
  locals: Pick<App.Locals, 'env'>
  params: { id: string }
  url: URL
}

export function load({ locals, url, params }: ThreadRequest) {
  return publicPage(locals.env.DB, url, params.id)
}
