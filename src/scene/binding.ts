import { centre, hasEnds, rotate, touches, worldPoints } from './geometry'
import { fitPoints } from './scene'
import type { Element, ElementType, Point } from './types'

/** Space left between an arrow's tip and what it points at. */
export const BIND_GAP = 6

const BINDABLE: ElementType[] = ['rectangle', 'diamond', 'ellipse', 'sticky', 'text', 'image', 'embed']

// Anywhere on the shape counts, filled or not
const covers = (el: Element, point: Point, reach: number) => touches({ ...el, fill: 'solid' }, point, reach)

/**
 * The topmost element an arrow end at this point would attach to. A shape that also holds
 * the arrow's other end is passed over, so arrows can be drawn inside a large box.
 */
export function bindTargetAt(elements: Element[], point: Point, reach: number, other?: Point): Element | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]
    if (el.isDeleted || !BINDABLE.includes(el.type)) continue
    if (covers(el, point, reach) && !(other && covers(el, other, 0))) return el
  }
  return null
}

/** Where the line from the middle of `target` towards `from` leaves its outline. */
export function edgePoint(target: Element, from: Point): Point {
  const c = centre(target)
  const local = rotate(from, c, -target.angle)
  const dx = local.x - c.x
  const dy = local.y - c.y
  if (!dx && !dy) return c
  const rx = target.width / 2 + BIND_GAP
  const ry = target.height / 2 + BIND_GAP
  const t =
    target.type === 'ellipse'
      ? 1 / Math.hypot(dx / rx, dy / ry)
      : target.type === 'diamond'
        ? 1 / (Math.abs(dx) / rx + Math.abs(dy) / ry)
        : Math.min(rx / Math.abs(dx), ry / Math.abs(dy))
  return rotate({ x: c.x + dx * t, y: c.y + dy * t }, c, target.angle)
}

/** Attaches both ends of a two point arrow to whatever is under them. */
export function bindEnds(elements: Element[], arrow: Element, reach: number): Element {
  if (arrow.type !== 'arrow' || !hasEnds(arrow)) return arrow
  const [start, end] = worldPoints(arrow)
  return {
    ...arrow,
    startBinding: bindTargetAt(elements, start, reach, end)?.id,
    endBinding: bindTargetAt(elements, end, reach, start)?.id,
  }
}

/** Arrows that are moved away from a target they are attached to let go of it. */
export function unbindMoved(elements: Element[], moved: readonly string[]): Element[] {
  const ids = new Set(moved)
  const stays = (id: string | undefined) => (id && ids.has(id) ? id : undefined)
  return elements.map((el) =>
    ids.has(el.id) && (el.startBinding || el.endBinding)
      ? { ...el, startBinding: stays(el.startBinding), endBinding: stays(el.endBinding) }
      : el,
  )
}

const near = (a: Point, b: Point) => Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01

/**
 * Puts every attached arrow end back on its target. Returns the same array when
 * nothing has to change, so that history does not record a change that is none.
 */
export function followBindings(elements: Element[]): Element[] {
  if (!elements.some((el) => el.startBinding || el.endBinding)) return elements
  const byId = new Map(elements.filter((el) => !el.isDeleted).map((el) => [el.id, el]))
  let changed = false

  const next = elements.map((el) => {
    if (el.isDeleted || !(el.startBinding || el.endBinding) || !el.points) return el
    const start = el.startBinding ? byId.get(el.startBinding) : undefined
    const end = el.endBinding ? byId.get(el.endBinding) : undefined
    const lost = (el.startBinding && !start) || (el.endBinding && !end)

    const points = worldPoints(el)
    const last = points.length - 1
    const moved = [...points]
    if (start) moved[0] = edgePoint(start, end && last === 1 ? centre(end) : points[1])
    if (end) moved[last] = edgePoint(end, start && last === 1 ? centre(start) : points[last - 1])

    if (!lost && moved.every((p, i) => near(p, points[i]))) return el
    changed = true
    return {
      ...el,
      ...fitPoints(moved),
      angle: 0,
      startBinding: start?.id,
      endBinding: end?.id,
      version: el.version + 1,
    }
  })
  return changed ? next : elements
}
