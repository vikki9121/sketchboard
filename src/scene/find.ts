import type { Element } from './types'

/** Elements whose words, label or frame name contain the query. */
export function findText(elements: Element[], query: string): Element[] {
  const wanted = query.trim().toLowerCase()
  if (!wanted) return []
  return elements.filter((el) => !el.isDeleted && el.text?.toLowerCase().includes(wanted))
}
