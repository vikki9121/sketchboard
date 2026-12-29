import { expandGroups, fitPoints } from './scene'
import type { Element, Point } from './types'

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'start' | 'end'

export const isPath = (el: Element) => el.type === 'arrow' || el.type === 'line' || el.type === 'freedraw'

/** Lines and arrows with two ends are edited by dragging the ends. */
export const hasEnds = (el: Element) => (el.type === 'arrow' || el.type === 'line') && el.points?.length === 2

export const centre = (box: Box): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

export function rotate(p: Point, about: Point, angle: number): Point {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const dx = p.x - about.x
  const dy = p.y - about.y
  return { x: about.x + dx * cos - dy * sin, y: about.y + dx * sin + dy * cos }
}

export function worldPoints(el: Element): Point[] {
  const c = centre(el)
  return (el.points ?? []).map((p) => rotate({ x: el.x + p.x, y: el.y + p.y }, c, el.angle))
}

/** The upright box around an element as drawn. */
export function boundsOf(el: Element): Box {
  const { x, y, width, height, angle } = el
  if (!angle) return { x, y, width, height }
  const c = centre(el)
  const corners = isPath(el)
    ? worldPoints(el)
    : [
        { x, y },
        { x: x + width, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ].map((p) => rotate(p, c, angle))
  return fitPoints(corners)
}

export function unionBounds(elements: Element[]): Box {
  return fitPoints(
    elements.flatMap((el) => {
      const b = boundsOf(el)
      return [
        { x: b.x, y: b.y },
        { x: b.x + b.width, y: b.y + b.height },
      ]
    }),
  )
}

export const inBox = (p: Point, box: Box, pad = 0) =>
  p.x >= box.x - pad && p.x <= box.x + box.width + pad && p.y >= box.y - pad && p.y <= box.y + box.height + pad

export function elementsWithin(elements: Element[], box: Box): Element[] {
  return elements.filter((el) => {
    if (el.isDeleted) return false
    const b = boundsOf(el)
    return b.x >= box.x && b.y >= box.y && b.x + b.width <= box.x + box.width && b.y + b.height <= box.y + box.height
  })
}

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}

/** How far outside (positive) or inside (negative) a closed shape's outline the point is. Point is unrotated. */
function outlineDistance(el: Element, p: Point): number {
  const c = centre(el)
  const dx = Math.abs(p.x - c.x)
  const dy = Math.abs(p.y - c.y)
  const rx = Math.max(el.width / 2, 0.5)
  const ry = Math.max(el.height / 2, 0.5)
  if (el.type === 'ellipse') return (Math.hypot(dx / rx, dy / ry) - 1) * Math.min(rx, ry)
  if (el.type === 'diamond') return ((dx / rx + dy / ry - 1) * rx * ry) / Math.hypot(rx, ry)
  return Math.max(dx - rx, dy - ry)
}

/** Height of the strip above a frame that holds its name. */
export const FRAME_NAME = 22

/** Whether the point touches something visible: a stroke, a filled area, text. */
export function touches(el: Element, point: Point, tolerance: number): boolean {
  if (el.isDeleted) return false
  const p = rotate(point, centre(el), -el.angle)
  if (isPath(el)) {
    const local = { x: p.x - el.x, y: p.y - el.y }
    const points = el.points ?? []
    return points.some((b, i) => i > 0 && segmentDistance(local, points[i - 1], b) <= tolerance + el.strokeWidth / 2)
  }
  if (el.type === 'text' || el.type === 'sticky' || el.type === 'embed') return inBox(p, el, tolerance)
  if (el.type === 'frame') {
    // Only the border and the name, so that what is inside stays clickable
    const name = { x: el.x, y: el.y - FRAME_NAME, width: Math.min(el.width, (el.text?.length ?? 0) * 8), height: FRAME_NAME }
    return inBox(p, name) || Math.abs(outlineDistance(el, p)) <= tolerance
  }
  const distance = outlineDistance(el, p)
  return el.fill === 'transparent' ? Math.abs(distance) <= tolerance : distance <= tolerance
}

/**
 * The element a click picks: the topmost one touched, otherwise the smallest
 * empty shape around the point, so a frame-like box does not hide what is inside it.
 */
export function hitTest(elements: Element[], point: Point, tolerance = 0): Element | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (touches(elements[i], point, tolerance)) return elements[i]
  }
  let best: Element | null = null
  for (const el of elements) {
    if (el.isDeleted || isPath(el) || el.type === 'frame') continue
    if (outlineDistance(el, rotate(point, centre(el), -el.angle)) > 0) continue
    if (!best || el.width * el.height <= best.width * best.height) best = el
  }
  return best
}

const HANDLE_SPOTS: [Handle, number, number][] = [
  ['nw', 0, 0], ['n', 0.5, 0], ['ne', 1, 0], ['e', 1, 0.5],
  ['se', 1, 1], ['s', 0.5, 1], ['sw', 0, 1], ['w', 0, 0.5],
]

/** Where the handles of a selection sit. `pad` and `rotateGap` are world units. */
export function handlesFor(selected: Element[], pad = 0, rotateGap = 0): { handle: Handle; at: Point }[] {
  if (!selected.length) return []
  const single = selected.length === 1 ? selected[0] : null
  if (single && hasEnds(single)) {
    const [start, end] = worldPoints(single)
    return [
      { handle: 'start', at: start },
      { handle: 'end', at: end },
    ]
  }

  const box = single ?? unionBounds(selected)
  const angle = single?.angle ?? 0
  const c = centre(box)
  const cornersOnly = !single || single.type === 'text'
  const place = (handle: Handle, x: number, y: number) => ({ handle, at: rotate({ x, y }, c, angle) })

  return [
    ...HANDLE_SPOTS.filter(([handle]) => !cornersOnly || handle.length === 2).map(([handle, fx, fy]) =>
      place(handle, box.x + box.width * fx + (fx * 2 - 1) * pad, box.y + box.height * fy + (fy * 2 - 1) * pad),
    ),
    // Frames stay upright, so that what is inside them is easy to tell
    ...(single?.type === 'frame' ? [] : [place('rotate', c.x, box.y - pad - rotateGap)]),
  ]
}

/** Drags one edge or corner of a single element; the opposite side stays put. */
export function resizeElement(el: Element, handle: Handle, pointer: Point, keepRatio = false): Element {
  const c = centre(el)
  const p = rotate(pointer, c, -el.angle)
  let left = el.x
  let top = el.y
  let right = el.x + el.width
  let bottom = el.y + el.height
  if (handle.includes('w')) left = p.x
  if (handle.includes('e')) right = p.x
  if (handle.startsWith('n')) top = p.y
  if (handle.startsWith('s')) bottom = p.y

  if (handle.length === 2 && (keepRatio || el.type === 'text') && el.width && el.height) {
    const scale = Math.max(Math.abs(right - left) / el.width, Math.abs(bottom - top) / el.height)
    const w = el.width * scale * (Math.sign(right - left) || 1)
    const h = el.height * scale * (Math.sign(bottom - top) || 1)
    if (handle.includes('w')) left = right - w
    else right = left + w
    if (handle.startsWith('n')) top = bottom - h
    else bottom = top + h
  }

  const flipX = right < left
  const flipY = bottom < top
  // A flat path cannot be stretched along the axis it has no size on
  const width = isPath(el) && !el.width ? 0 : Math.max(Math.abs(right - left), 1)
  const height = isPath(el) && !el.height ? 0 : Math.max(Math.abs(bottom - top), 1)
  const middle = rotate({ x: (left + right) / 2, y: (top + bottom) / 2 }, c, el.angle)
  const next: Element = {
    ...el,
    x: middle.x - width / 2,
    y: middle.y - height / 2,
    width,
    height,
    version: el.version + 1,
  }

  if (el.points) {
    const sx = el.width ? width / el.width : 1
    const sy = el.height ? height / el.height : 1
    next.points = el.points.map((q) => ({
      x: flipX ? width - q.x * sx : q.x * sx,
      y: flipY ? height - q.y * sy : q.y * sy,
    }))
  }
  if (el.type === 'text' && el.fontSize && el.height) next.fontSize = (el.fontSize * height) / el.height
  return next
}

/** Moves one end of a line or arrow. */
export function moveEnd(el: Element, handle: 'start' | 'end', pointer: Point): Element {
  const points = worldPoints(el)
  points[handle === 'start' ? 0 : 1] = pointer
  return { ...el, ...fitPoints(points), angle: 0, version: el.version + 1 }
}

/** Scales several elements together from the corner opposite the one dragged. */
export function scaleGroup(selected: Element[], handle: Handle, pointer: Point): Element[] {
  const box = unionBounds(selected)
  const anchor = {
    x: handle.includes('w') ? box.x + box.width : box.x,
    y: handle.startsWith('n') ? box.y + box.height : box.y,
  }
  const along = (value: number, size: number) => (size ? value / size : 0)
  const scale = Math.max(
    0.05,
    along((pointer.x - anchor.x) * (handle.includes('w') ? -1 : 1), box.width),
    along((pointer.y - anchor.y) * (handle.startsWith('n') ? -1 : 1), box.height),
  )
  return selected.map((el) => {
    const c = centre(el)
    const width = el.width * scale
    const height = el.height * scale
    return {
      ...el,
      x: anchor.x + (c.x - anchor.x) * scale - width / 2,
      y: anchor.y + (c.y - anchor.y) * scale - height / 2,
      width,
      height,
      points: el.points?.map((p) => ({ x: p.x * scale, y: p.y * scale })),
      fontSize: el.fontSize && el.fontSize * scale,
      version: el.version + 1,
    }
  })
}

export function rotateElements(selected: Element[], about: Point, delta: number): Element[] {
  return selected.map((el) => {
    const c = rotate(centre(el), about, delta)
    const angle = el.type === 'frame' ? 0 : el.angle + delta
    return { ...el, x: c.x - el.width / 2, y: c.y - el.height / 2, angle, version: el.version + 1 }
  })
}

/** Shift-drag: lines go in 15 degree steps. */
export function snapAngle(from: Point, to: Point, step = Math.PI / 12): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const angle = Math.round(Math.atan2(to.y - from.y, to.x - from.x) / step) * step
  return { x: from.x + length * Math.cos(angle), y: from.y + length * Math.sin(angle) }
}

/** The selection plus whatever lies wholly inside any frame in it. */
export function withFrameContents(elements: Element[], ids: readonly string[]): string[] {
  const chosen = new Set(ids)
  const frames = elements.filter((el) => el.type === 'frame' && chosen.has(el.id) && !el.isDeleted)
  const inside = frames.flatMap((frame) => elementsWithin(elements, boundsOf(frame))).map((el) => el.id)
  return [...new Set([...ids, ...expandGroups(elements, inside)])]
}

export const GRID = 20

export const snapToGrid = (p: Point): Point => ({ x: Math.round(p.x / GRID) * GRID, y: Math.round(p.y / GRID) * GRID })
