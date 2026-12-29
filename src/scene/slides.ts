import type { Element } from './types'

/** Frames in reading order: top row first, each row from left to right. */
export function slidesOf(elements: Element[]): Element[] {
  const frames = elements.filter((el) => el.type === 'frame' && !el.isDeleted).sort((a, b) => a.y - b.y)
  const rows: Element[][] = []
  for (const frame of frames) {
    const row = rows.at(-1)
    // Frames drawn by hand are rarely level, so half a height still counts as the same row
    if (row && frame.y < row[0].y + row[0].height / 2) row.push(frame)
    else rows.push([frame])
  }
  return rows.flatMap((row) => row.sort((a, b) => a.x - b.x))
}
