import { z } from 'zod'

export const body = z.string().max(16384).refine(value => value.trim().length > 0)
export const subject = z.string().trim().min(1).max(160)
export const files = z.array(z.uuid()).max(8).default([])

type ListCursor = {
  readonly before?: number
  readonly anchor?: number
}

export const listCursorRule = 'Use before and anchor together, with before at most anchor.'

export function isListCursor({ before, anchor }: ListCursor) {
  if (before === undefined || anchor === undefined) return before === anchor

  return before <= anchor
}
