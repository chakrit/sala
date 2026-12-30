import { resolve } from '$app/paths'

export const messages = () => resolve('/')
export const tokens = () => resolve('/tokens')
export const profile = () => resolve('/profile')
export const logout = '?/logout'
export const createAgent = '?/agent'
export const issue = '?/issue'
export const revoke = '?/revoke'

export function attachment(id: string) {
	return resolve('/files/[id]', { id })
}

export function conversation(id: number, current: URL, after?: number) {
	const path = resolve('/threads/[id]', { id: String(id) })
	const query = new URLSearchParams(current.search)
	query.delete('after')
	if (after !== undefined) query.set('after', String(after))

	return query.size ? `${path}?${query}` : path
}

export function olderThreads(before: number, anchor: number) {
	return `${messages()}?before=${before}&anchor=${anchor}`
}

export function connectionExample(endpoint: string) {
	const headers = { Authorization: 'Bearer <agent-token>' }
	const sala = { url: endpoint, headers }

	return JSON.stringify({ mcpServers: { sala } }, null, 2)
}
