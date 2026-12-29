import type { Element } from '../scene/types'
import { wrapText } from '../scene/wrap'

export const LINE_HEIGHT = 1.25
/** Space kept between the edge of a sticky note or shape and its words. */
export const PADDING = 12

export const font = (size: number) => `${size}px Caveat, cursive`

let context: CanvasRenderingContext2D | null = null

function widthAt(size: number) {
  context ??= document.createElement('canvas').getContext('2d')!
  context.font = font(size)
  const ctx = context
  return (line: string) => ctx.measureText(line).width
}

export function textSize(text: string, size: number) {
  const width = widthAt(size)
  const lines = text.split('\n')
  return {
    // Never zero, so an empty box still has somewhere for the caret
    width: Math.max(size / 2, ...lines.map(width)),
    height: lines.length * size * LINE_HEIGHT,
  }
}

/** The share of a shape's box that words can use before they cross its outline. */
const room = (type: Element['type']) => (type === 'diamond' ? 0.5 : type === 'ellipse' ? 0.7 : 1)

export const isShape = (el: Element) => el.type === 'rectangle' || el.type === 'diamond' || el.type === 'ellipse'

/** Where an element's words go, relative to its top left. */
export function layoutText(el: Element) {
  const size = el.fontSize ?? 24
  const text = el.text ?? ''
  if (el.type === 'text') {
    return { lines: text.split('\n'), x: 0, y: 0, width: el.width, align: 'left' as const }
  }
  const width = Math.max(el.width * room(el.type) - PADDING * 2, 1)
  const lines = wrapText(text, width, widthAt(size))
  if (el.type === 'sticky') return { lines, x: PADDING, y: PADDING, width, align: 'left' as const }
  const y = (el.height - lines.length * size * LINE_HEIGHT) / 2
  return { lines, x: el.width / 2, y, width, align: 'center' as const }
}

/** The height a shape needs for its label. */
export function labelHeight(el: Element): number {
  const lines = layoutText(el).lines.length
  return (lines * (el.fontSize ?? 24) * LINE_HEIGHT + PADDING) / room(el.type)
}
