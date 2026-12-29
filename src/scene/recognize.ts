import type { Point } from './types'

export type Recognised =
  | { type: 'rectangle' | 'diamond' | 'ellipse'; from: Point; to: Point }
  | { type: 'line'; from: Point; to: Point }

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function toSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
  return distance(p, { x: a.x + t * dx, y: a.y + t * dy })
}

const toPolygon = (p: Point, corners: Point[]) =>
  Math.min(...corners.map((a, i) => toSegment(p, a, corners[(i + 1) % corners.length])))

/** Points at even spacing, so that slow parts of a stroke do not count for more. */
function resample(points: Point[], step: number): Point[] {
  const out = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const n = Math.ceil(distance(a, b) / step)
    for (let j = 1; j <= n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n })
  }
  return out
}

/** The clean shape a hand-drawn stroke was meant to be, or null to leave it as drawn. */
export function recognise(stroke: Point[]): Recognised | null {
  const xs = stroke.map((p) => p.x)
  const ys = stroke.map((p) => p.y)
  const from = { x: Math.min(...xs), y: Math.min(...ys) }
  const to = { x: Math.max(...xs), y: Math.max(...ys) }
  const width = to.x - from.x
  const height = to.y - from.y
  const diagonal = Math.hypot(width, height)
  if (diagonal < 24) return null

  const points = resample(stroke, diagonal / 60)
  const first = points[0]
  const last = points[points.length - 1]
  const gap = distance(first, last)

  if (gap > diagonal * 0.25) {
    const straight = points.every((p) => toSegment(p, first, last) < gap * 0.07)
    return straight ? { type: 'line', from: first, to: last } : null
  }
  if (width < 16 || height < 16) return null

  const rx = width / 2
  const ry = height / 2
  const cx = from.x + rx
  const cy = from.y + ry
  const corners = [from, { x: to.x, y: from.y }, to, { x: from.x, y: to.y }]
  const tips = [{ x: cx, y: from.y }, { x: to.x, y: cy }, { x: cx, y: to.y }, { x: from.x, y: cy }]
  const off = {
    rectangle: (p: Point) => toPolygon(p, corners),
    diamond: (p: Point) => toPolygon(p, tips),
    ellipse: (p: Point) => Math.abs(Math.hypot((p.x - cx) / rx, (p.y - cy) / ry) - 1) * Math.min(rx, ry),
  }
  const [best] = (['rectangle', 'diamond', 'ellipse'] as const)
    .map((type) => ({ type, error: points.reduce((sum, p) => sum + off[type](p), 0) / points.length }))
    .sort((a, b) => a.error - b.error)
  return best.error < Math.min(width, height) * 0.08 ? { type: best.type, from, to } : null
}
