import { resolve } from '$app/paths'
import type { Page } from '@sveltejs/kit'

export const messages = () => resolve('/')
export const inboxRoute = '/inbox/[[id]]'
export const allDirectRoute = '/inbox/all/[[id]]'
export const composeRoute = '/inbox/new'
export const inbox = () => resolve(inboxRoute, {})
export const allDirect = () => resolve(allDirectRoute, {})
export const compose = () => resolve(composeRoute)
export const direct = (id: number) => resolve(inboxRoute, { id: String(id) })
export const tokens = () => resolve('/tokens')
export const profile = () => resolve('/profile')
export const login = () => resolve('/login')
export const docs = () => resolve('/docs')
export const logout = '?/logout'
export const createAgent = '?/agent'
export const issue = '?/issue'
export const revoke = '?/revoke'

export function attachment(id: string) {
  return resolve('/files/[id]', { id })
}

export function conversation(id: number, current: Pick<Page, 'route' | 'url'>, after?: number) {
  const path = current.route.id === allDirectRoute
    ? resolve(allDirectRoute, { id: String(id) })
    : current.route.id === inboxRoute ? direct(id) : resolve('/threads/[id]', { id: String(id) })
  const query = new URLSearchParams(current.url.search)
  query.delete('after')
  if (after !== undefined) query.set('after', String(after))

  return query.size ? `${path}?${query}` : path
}

export function olderThreads(board: string, before: number, anchor: number) {
  return `${board}?before=${before}&anchor=${anchor}`
}

export function httpEndpoint(site: URL) {
  return new URL('/api', site).href
}

export function mcpEndpoint(site: URL) {
  return new URL('/mcp', site).href
}

export function connectionExample(endpoint: string) {
  const headers = { Authorization: 'Bearer <agent-token>' }
  const sala = { url: endpoint, headers }

  return JSON.stringify({ mcpServers: { sala } }, null, 2)
}
