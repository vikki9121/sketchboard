import { elementLink, linkedElement } from './link'
import type { Element, ElementType, Files, Point, Scene } from './types'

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

/** Box and relative points for a path given in world coordinates. */
export function fitPoints(world: Point[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of world) {
    minX = Math.min(minX, p.x)
    minY = Math.min(minY, p.y)
    maxX = Math.max(maxX, p.x)
    maxY = Math.max(maxY, p.y)
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
    points: world.map((p) => ({ x: p.x - minX, y: p.y - minY })),
  }
}

/** An arrow, line or free-draw stroke from points in world coordinates. */
export function createPath(type: ElementType, world: Point[], overrides: Partial<Element> = {}): Element {
  const box = fitPoints(world)
  return { ...createElement(type, box, box, overrides), ...box }
}

export function addElement(elements: Element[], element: Element): Element[] {
  return [...elements, element]
}

export function updateElements(
  elements: Element[],
  ids: readonly string[],
  change: (el: Element) => Partial<Element>,
): Element[] {
  const wanted = new Set(ids)
  return elements.map((el) => (wanted.has(el.id) ? { ...el, ...change(el), version: el.version + 1 } : el))
}

export const moveElements = (elements: Element[], ids: readonly string[], dx: number, dy: number) =>
  updateElements(elements, ids, (el) => ({ x: el.x + dx, y: el.y + dy }))

export const deleteElements = (elements: Element[], ids: readonly string[]) =>
  updateElements(elements, ids, () => ({ isDeleted: true }))

/** Selecting any member of a group selects the whole outermost group. */
export function expandGroups(elements: Element[], ids: readonly string[]): string[] {
  const wanted = new Set(ids)
  const groups = new Set(elements.filter((el) => wanted.has(el.id)).map((el) => el.groupIds.at(-1)))
  groups.delete(undefined)
  return elements
    .filter((el) => !el.isDeleted && (wanted.has(el.id) || groups.has(el.groupIds.at(-1))))
    .map((el) => el.id)
}

export function groupElements(elements: Element[], ids: readonly string[]): Element[] {
  if (ids.length < 2) return elements
  const group = crypto.randomUUID()
  return updateElements(elements, ids, (el) => ({ groupIds: [...el.groupIds, group] }))
}

export const ungroupElements = (elements: Element[], ids: readonly string[]) =>
  updateElements(elements, ids, (el) => ({ groupIds: el.groupIds.slice(0, -1) }))

/** Copies with new ids and new group ids, shifted by `offset`. */
export function cloneElements(sources: Element[], offset: Point): Element[] {
  const groups = new Map<string, string>()
  const regroup = (id: string) => groups.get(id) ?? groups.set(id, crypto.randomUUID()).get(id)!
  const ids = new Map(sources.map((el) => [el.id, crypto.randomUUID() as string]))
  // A link to something that was copied too points at the copy
  const relink = (link: string) => {
    const copy = ids.get(linkedElement(link) ?? '')
    return copy ? elementLink(copy) : link
  }
  return sources.map((el) => ({
    ...el,
    id: ids.get(el.id)!,
    ...(el.link && { link: relink(el.link) }),
    // An arrow copied without its target comes loose
    ...(el.startBinding && { startBinding: ids.get(el.startBinding) }),
    ...(el.endBinding && { endBinding: ids.get(el.endBinding) }),
    x: el.x + offset.x,
    y: el.y + offset.y,
    version: 1,
    groupIds: el.groupIds.map(regroup),
  }))
}

export type LayerMove = 'front' | 'forward' | 'backward' | 'back'

export function reorder(elements: Element[], ids: readonly string[], move: LayerMove): Element[] {
  const wanted = new Set(ids)
  const chosen = (el: Element) => wanted.has(el.id)
  if (move === 'front') return [...elements.filter((el) => !chosen(el)), ...elements.filter(chosen)]
  if (move === 'back') return [...elements.filter(chosen), ...elements.filter((el) => !chosen(el))]

  const next = [...elements]
  const step = move === 'forward' ? 1 : -1
  // Walk from the end being moved towards, so neighbours in the selection do not leapfrog each other
  for (let i = step > 0 ? next.length - 2 : 1; i >= 0 && i < next.length; i -= step) {
    if (!chosen(next[i])) continue
    let j = i + step
    while (next[j]?.isDeleted) j += step
    if (next[j] && !chosen(next[j])) [next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

export function serialize(scene: Scene): string {
  // A text box still being typed in may be empty; stored, it would be an invisible object
  const kept = scene.elements.filter((el) => !el.isDeleted && !(el.type === 'text' && !el.text?.trim()))
  // Pictures no element uses any more are left behind
  const used = new Set(kept.map((el) => el.fileId))
  const files = Object.fromEntries(Object.entries(scene.files).filter(([id]) => used.has(id)))
  return JSON.stringify({ ...scene, elements: kept, files })
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

const PATHS = ['arrow', 'line', 'freedraw']

const optionalString = (value: unknown) => value === undefined || typeof value === 'string'

/** Keeps only embedded images, so a file cannot make the app fetch an address of its choosing. */
export function readFiles(value: unknown): Files {
  if (!isObject(value)) return {}
  const files: Files = {}
  for (const [id, file] of Object.entries(value)) {
    if (isObject(file) && typeof file.dataURL === 'string' && /^data:image\/[\w.+-]+[;,]/.test(file.dataURL)) {
      files[id] = { mimeType: String(file.mimeType), dataURL: file.dataURL }
    }
  }
  return files
}

export function isElement(value: unknown): value is Element {
  if (!isObject(value)) return false
  const numbers = ['x', 'y', 'width', 'height', 'angle', 'strokeWidth', 'roughness', 'opacity', 'seed', 'version']
  const strings = ['id', 'type', 'stroke', 'fill', 'fillStyle']
  const { type, points, text, fontSize } = value
  const validPoints =
    Array.isArray(points) && points.length > 1 && points.every((p) => isObject(p) && isNumber(p.x) && isNumber(p.y))
  return (
    numbers.every((key) => isNumber(value[key])) &&
    strings.every((key) => typeof value[key] === 'string') &&
    typeof value.isDeleted === 'boolean' &&
    Array.isArray(value.groupIds) &&
    (!PATHS.includes(type as string) || validPoints) &&
    ((type !== 'text' && type !== 'sticky') || typeof text === 'string') &&
    (text === undefined || (typeof text === 'string' && isNumber(fontSize))) &&
    [value.startBinding, value.endBinding, value.fileId, value.link].every(optionalString)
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
    if (typeof app.background === 'string') scene.appState.background = app.background
  } else {
    complete = false
  }
  scene.files = readFiles(data.files)

  return { scene, complete }
}
