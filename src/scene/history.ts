import type { Element } from './types'

const LIMIT = 100

export interface History {
  past: Element[][]
  future: Element[][]
}

export const emptyHistory: History = { past: [], future: [] }

/** Call with the elements as they were before a change. */
export const record = (history: History, before: Element[]): History => ({
  past: [...history.past.slice(1 - LIMIT), before],
  future: [],
})

export function undo(history: History, current: Element[]) {
  const elements = history.past.at(-1)
  if (!elements) return null
  return { elements, history: { past: history.past.slice(0, -1), future: [current, ...history.future] } }
}

export function redo(history: History, current: Element[]) {
  const elements = history.future[0]
  if (!elements) return null
  return { elements, history: { past: [...history.past, current], future: history.future.slice(1) } }
}
