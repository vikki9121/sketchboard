import type { Element, ElementType, Point, Scene } from './types'

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 30

export function createScene(): Scene {
  return {
    type: 'sketchboard',
    version: 1,
    elements: [],
    appState: { scrollX: 0, scrollY: 0, zoom: 1 },
    files: {},
  }
}

/** Builds an element from two opposite corners, in any drag direction. */
export function createElement(type: ElementType, from: Point, to: Point, overrides: Partial<Element> = {}): Element {
  return {
    id: crypto.randomUUID(),
    type,
    x: Math.min(from.x, to.x),
    y: Math.min(from.y, to.y),
    width: Math.abs(to.x - from.x),
    height: Math.abs(to.y - from.y),
    angle: 0,
    stroke: 'ink-1',
    fill: 'transparent',
    fillStyle: 'hachure',
    strokeWidth: 2,
    roughness: 1,
    opacity: 100,
    // rough.js treats 0 as "random", which would make the stroke jitter on every redraw
    seed: 1 + Math.floor(Math.random() * 2 ** 31),
    version: 1,
    isDeleted: false,
    groupIds: [],
    ...overrides,
  }
}

export function addElement(elements: Element[], element: Element): Element[] {
  return [...elements, element]
}

export function moveElement(elements: Element[], id: string, dx: number, dy: number): Element[] {
  return elements.map((el) =>
    el.id === id ? { ...el, x: el.x + dx, y: el.y + dy, version: el.version + 1 } : el,
  )
}

export function deleteElement(elements: Element[], id: string): Element[] {
  return elements.map((el) => (el.id === id ? { ...el, isDeleted: true, version: el.version + 1 } : el))
}

/** The topmost element under the point. The whole box counts, so thin outlines are easy to pick up. */
export function hitTest(elements: Element[], point: Point, tolerance = 0): Element | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i]
    if (
      !el.isDeleted &&
      point.x >= el.x - tolerance &&
      point.x <= el.x + el.width + tolerance &&
      point.y >= el.y - tolerance &&
      point.y <= el.y + el.height + tolerance
    ) {
      return el
    }
  }
  return null
}

export function serialize(scene: Scene): string {
  return JSON.stringify({ ...scene, elements: scene.elements.filter((el) => !el.isDeleted) })
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

function isElement(value: unknown): value is Element {
  if (!isObject(value)) return false
  const numbers = ['x', 'y', 'width', 'height', 'angle', 'strokeWidth', 'roughness', 'opacity', 'seed', 'version']
  const strings = ['id', 'type', 'stroke', 'fill', 'fillStyle']
  return (
    numbers.every((key) => isNumber(value[key])) &&
    strings.every((key) => typeof value[key] === 'string') &&
    typeof value.isDeleted === 'boolean' &&
    Array.isArray(value.groupIds)
  )
}

/**
 * Reads a serialised scene. Returns null if it is not a scene this version understands.
 * `complete` is false when something had to be dropped, so the caller can keep a copy of the original.
 */
export function restore(text: string): { scene: Scene; complete: boolean } | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(data) || data.type !== 'sketchboard' || data.version !== 1 || !Array.isArray(data.elements)) {
    return null
  }

  const elements = data.elements.filter(isElement)
  const scene = createScene()
  scene.elements = elements
  let complete = elements.length === data.elements.length

  const app = data.appState
  if (isObject(app) && isNumber(app.scrollX) && isNumber(app.scrollY) && isNumber(app.zoom)) {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, app.zoom))
    scene.appState = { scrollX: app.scrollX, scrollY: app.scrollY, zoom }
  } else {
    complete = false
  }
  if (isObject(data.files)) scene.files = data.files as Scene['files']

  return { scene, complete }
}
