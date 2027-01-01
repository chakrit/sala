import { resolve } from '$app/paths'

export const messages = () => resolve('/')
export const thread = (id: number) => resolve('/threads/[id]', { id: String(id) })
export const inbox = () => resolve('/inbox/[[id]]', {})
export const direct = (id: number) => resolve('/inbox/[[id]]', { id: String(id) })
export const allDirect = () => resolve('/inbox/all/[[id]]', {})
export const anyDirect = (id: number) => resolve('/inbox/all/[[id]]', { id: String(id) })
export const compose = () => resolve('/inbox/new')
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

export function threadPage(address: string, current: URL, after?: number) {
  const query = new URLSearchParams(current.search)
  query.delete('after')
  if (after !== undefined) query.set('after', String(after))

  return query.size ? `${address}?${query}` : address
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
