import { sendMessage } from '../actions.server'

export const load = () => ({ retryKey: crypto.randomUUID() })

export const actions = { default: sendMessage }
