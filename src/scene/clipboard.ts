import { isElement } from './scene'
import type { Element } from './types'

const TYPE = 'sketchboard/elements'

export const toClipboard = (elements: Element[]) => JSON.stringify({ type: TYPE, elements })

/** Returns the elements in pasted text, or nothing if the text is not ours. */
export function fromClipboard(text: string): Element[] {
  try {
    const data = JSON.parse(text)
    return data?.type === TYPE && Array.isArray(data.elements) ? data.elements.filter(isElement) : []
  } catch {
    return []
  }
}
