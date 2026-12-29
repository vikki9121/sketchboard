import { centre, type Handle } from '../scene/geometry'
import type { Element, Point } from '../scene/types'
import type { ShapeTool } from '../store/editor'

export type Gesture =
  | { kind: 'idle' }
  | { kind: 'pan'; last: Point }
  | { kind: 'pinch'; distance: number; middle: Point }
  | { kind: 'shape'; type: ShapeTool | 'sticky'; start: Point; screenStart: Point }
  | { kind: 'path'; type: 'arrow' | 'line'; start: Point; screenStart: Point }
  | { kind: 'freedraw'; points: Point[] }
  | { kind: 'text'; at: Point }
  | { kind: 'move'; start: Point; screenStart: Point; ids: string[]; dragging: boolean }
  | { kind: 'resize'; handle: Handle; offset: Point; originals: Element[] }
  | { kind: 'rotate'; about: Point; from: number; originals: Element[] }
  | { kind: 'marquee'; start: Point; keep: string[] }
  | { kind: 'erase'; last: Point }

export const angleTo = (about: Point, to: Point) => Math.atan2(to.y - about.y, to.x - about.x)

/** Shift-drag keeps shapes square. */
export function squareCorner(from: Point, to: Point): Point {
  const side = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y))
  return { x: from.x + side * (Math.sign(to.x - from.x) || 1), y: from.y + side * (Math.sign(to.y - from.y) || 1) }
}

export const pivotOf = (originals: Element[], box: { x: number; y: number; width: number; height: number }) =>
  centre(originals.length === 1 ? originals[0] : box)
