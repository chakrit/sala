import type { LayoutServerLoad } from './$types'

export const load: LayoutServerLoad = ({ locals }) => {
  const user = locals.user

  return { user: user && { id: user.id, username: user.username, type: user.type } }
}
