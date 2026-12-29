import { boundsOf, centre, type Box } from './geometry'
import { createElement, fitPoints } from './scene'
import type { Element, ElementType } from './types'

export type Direction = 'up' | 'down' | 'left' | 'right'

const GAP = 80
const NODES: ElementType[] = ['rectangle', 'diamond', 'ellipse', 'sticky']
const STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const

export const canConnect = (el: Element) => NODES.includes(el.type)

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

/**
 * A new shape like `source` in the given direction and an arrow attached to both. When the
 * place is taken it steps to one side and then the other, so that branches fan out.
 */
export function connectedNode(elements: Element[], source: Element, direction: Direction) {
  const [dx, dy] = STEP[direction]
  const { width, height } = source
  const x = source.x + dx * (width + GAP)
  const y = source.y + dy * (height + GAP)
  const taken = elements.filter((el) => !el.isDeleted && !['frame', 'arrow', 'line'].includes(el.type)).map(boundsOf)

  let at = { x, y }
  for (let i = 1; taken.some((box) => overlaps(box, { ...at, width, height })); i++) {
    const offset = Math.ceil(i / 2) * (i % 2 ? 1 : -1)
    at = { x: x + Math.abs(dy) * offset * (width + GAP / 2), y: y + Math.abs(dx) * offset * (height + GAP / 2) }
  }

  const { stroke, strokeWidth, roughness, opacity, fill, fillStyle, rounded, fontSize, angle } = source
  const look = { stroke, strokeWidth, roughness, opacity }
  const node = createElement(source.type, at, { x: at.x + width, y: at.y + height }, {
    ...look,
    fill,
    fillStyle,
    angle,
    ...(rounded !== undefined && { rounded }),
    ...(source.type === 'sticky' && { fontSize, text: '' }),
  })
  const ends = [centre(source), centre(node)]
  const arrow: Element = {
    ...createElement('arrow', ends[0], ends[1], look),
    ...fitPoints(ends),
    startBinding: source.id,
    endBinding: node.id,
  }
  return { node, arrow }
}
