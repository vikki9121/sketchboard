import { wrapText } from '../scene/wrap'

export const LINE_HEIGHT = 1.25
export const STICKY_PADDING = 12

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

export function stickyLines(text: string, size: number, boxWidth: number) {
  return wrapText(text, Math.max(boxWidth - STICKY_PADDING * 2, 1), widthAt(size))
}
