/**
 * Reads and writes .excalidraw files. The public documentation describes only the top level
 * (type, version, source, elements, appState, files), so the element fields below have not been
 * checked against a specification. Reading therefore accepts anything that is missing.
 */
import { palette, resolveColour } from './colour'
import { embedLink } from './embed'
import { elementsWithin } from './geometry'
import { safeLink } from './link'
import { createElement, fitPoints, readFiles } from './scene'
import type { Element, ElementType, Files, FillStyle } from './types'

export interface Drawing {
  elements: Element[]
  files: Files
  background: string
}

/** Colours that came from a token go back to being one, so they follow the theme again. */
function toToken(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value) return fallback
  if (value === 'transparent') return value
  const p = palette(false)
  const names = ['bg', 'surface']
  for (const kind of ['ink', 'tint', 'paper']) for (let i = 1; i <= 6; i++) names.push(`${kind}-${i}`)
  const found = names.find((name) => resolveColour(name, p).toLowerCase() === value.toLowerCase())
  if (found) return found
  // The other app's plain black and white would vanish into one of our themes
  if (/^#(000|000000|1e1e1e)$/i.test(value)) return 'ink-1'
  if (/^#(fff|ffffff)$/i.test(value)) return 'bg'
  return value
}

const LINE_HEIGHT = 1.25
export const FRAME_FONT = 14

export function toExcalidraw({ elements, files, background }: Drawing): string {
  const p = palette(false)
  const live = elements.filter((el) => !el.isDeleted)
  const labelled = (el: Element) => el.type !== 'text' && el.type !== 'frame' && !!el.text?.trim()
  // Smaller frames are written last, so the innermost one wins
  const frameOf = new Map<string, string>()
  for (const frame of live.filter((el) => el.type === 'frame').sort((a, b) => b.width * b.height - a.width * a.height)) {
    for (const el of elementsWithin(live, frame)) if (el.id !== frame.id) frameOf.set(el.id, frame.id)
  }
  const labelId = (el: Element) => `${el.id}-label`

  const base = (el: Element, type: string) => ({
    id: el.id,
    type,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    angle: el.angle,
    strokeColor: resolveColour(el.stroke, p),
    backgroundColor: resolveColour(el.fill, p),
    fillStyle: el.fillStyle,
    strokeWidth: el.strokeWidth,
    strokeStyle: 'solid',
    roughness: el.roughness,
    opacity: el.opacity,
    groupIds: el.groupIds,
    frameId: frameOf.get(el.id) ?? null,
    roundness: el.rounded ? { type: 3 } : null,
    seed: el.seed,
    version: el.version,
    versionNonce: el.seed,
    isDeleted: false,
    boundElements: [] as { id: string; type: string }[],
    updated: Date.now(),
    link: el.link ?? null,
    locked: false,
  })

  const text = (el: Element, id: string, containerId: string | null) => ({
    ...base(el, 'text'),
    id,
    backgroundColor: 'transparent',
    text: el.text,
    originalText: el.text,
    fontSize: el.fontSize,
    fontFamily: 1,
    textAlign: containerId ? 'center' : 'left',
    verticalAlign: containerId ? 'middle' : 'top',
    containerId,
    lineHeight: LINE_HEIGHT,
  })

  const out = live.flatMap((el): object[] => {
    if (el.type === 'text') return [text(el, el.id, null)]
    const shape = {
      ...base(el, el.type === 'sticky' ? 'rectangle' : el.type === 'embed' ? 'embeddable' : el.type),
      ...(el.type === 'frame' && { name: el.text ?? null }),
      ...(el.type === 'sticky' && { strokeColor: 'transparent', customData: { sketchboard: 'sticky' } }),
      ...(el.points && { points: el.points.map((q) => [q.x - el.points![0].x, q.y - el.points![0].y]) }),
      // Points are measured from the first one, which is then where the element is
      ...(el.points && { x: el.x + el.points[0].x, y: el.y + el.points[0].y }),
      ...((el.type === 'line' || el.type === 'arrow') && {
        startArrowhead: null,
        endArrowhead: el.type === 'arrow' ? 'arrow' : null,
        startBinding: el.startBinding ? { elementId: el.startBinding, focus: 0, gap: 6 } : null,
        endBinding: el.endBinding ? { elementId: el.endBinding, focus: 0, gap: 6 } : null,
      }),
      ...(el.type === 'freedraw' && { pressures: [], simulatePressure: true }),
      ...(el.type === 'image' && { fileId: el.fileId, status: 'saved', scale: [1, 1] }),
    }
    shape.boundElements = [
      ...live
        .filter((a) => a.startBinding === el.id || a.endBinding === el.id)
        .map((a) => ({ id: a.id, type: 'arrow' })),
      ...(labelled(el) ? [{ id: labelId(el), type: 'text' }] : []),
    ]
    if (!labelled(el)) return [shape]
    const stroke = el.type === 'sticky' ? { strokeColor: resolveColour(el.stroke, p) } : {}
    return [shape, { ...text(el, labelId(el), el.id), ...stroke }]
  })

  const used = new Set(live.map((el) => el.fileId))
  return JSON.stringify(
    {
      type: 'excalidraw',
      version: 2,
      source: 'sketchboard',
      elements: out,
      appState: { gridSize: null, viewBackgroundColor: resolveColour(background, p) },
      files: Object.fromEntries(
        Object.entries(files)
          .filter(([id]) => used.has(id))
          .map(([id, file]) => [id, { id, ...file, created: Date.now() }]),
      ),
    },
    null,
    2,
  )
}

type Raw = Record<string, unknown>

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null
const num = (value: unknown, fallback = 0) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const str = (value: unknown) => (typeof value === 'string' && value ? value : undefined)

const TYPES: ElementType[] = ['rectangle', 'diamond', 'ellipse', 'arrow', 'line', 'freedraw', 'text', 'image', 'frame', 'embed']
const FILLS: FillStyle[] = ['hachure', 'cross-hatch', 'solid']

/** Returns null when the text is not an .excalidraw file. Element types we do not have are skipped. */
export function fromExcalidraw(source: string): (Drawing & { skipped: number }) | null {
  let data: unknown
  try {
    data = JSON.parse(source)
  } catch {
    return null
  }
  if (!isObject(data) || data.type !== 'excalidraw' || !Array.isArray(data.elements)) return null

  const raw = data.elements.filter((el): el is Raw => isObject(el) && el.isDeleted !== true)
  const elements: Element[] = []
  const byId = new Map<string, Element>()
  const labels: Raw[] = []
  let skipped = 0

  for (const item of raw) {
    let type = (item.type === 'embeddable' || item.type === 'iframe' ? 'embed' : item.type) as ElementType
    if (!TYPES.includes(type)) {
      skipped++
      continue
    }
    if (type === 'text' && str(item.containerId)) {
      labels.push(item)
      continue
    }
    if (isObject(item.customData) && item.customData.sketchboard === 'sticky') type = 'sticky'

    const x = num(item.x)
    const y = num(item.y)
    const el = createElement(type, { x, y }, { x, y }, {
      id: str(item.id) ?? crypto.randomUUID(),
      width: Math.abs(num(item.width)),
      height: Math.abs(num(item.height)),
      angle: num(item.angle),
      stroke: toToken(item.strokeColor, 'ink-1'),
      fill: toToken(item.backgroundColor, 'transparent'),
      fillStyle: FILLS.includes(item.fillStyle as FillStyle) ? (item.fillStyle as FillStyle) : 'hachure',
      strokeWidth: num(item.strokeWidth, 2),
      roughness: num(item.roughness, 1),
      opacity: num(item.opacity, 100),
      seed: num(item.seed) || 1,
      groupIds: Array.isArray(item.groupIds) ? item.groupIds.filter((g) => typeof g === 'string') : [],
      rounded: isObject(item.roundness),
    })

    if (type === 'arrow' || type === 'line' || type === 'freedraw') {
      const points = (Array.isArray(item.points) ? item.points : [])
        .filter((q): q is [number, number] => Array.isArray(q))
        .map((q) => ({ x: x + num(q[0]), y: y + num(q[1]) }))
      if (points.length < 2) {
        skipped++
        continue
      }
      Object.assign(el, fitPoints(points))
    }
    if (type === 'arrow') {
      if (isObject(item.startBinding)) el.startBinding = str(item.startBinding.elementId)
      if (isObject(item.endBinding)) el.endBinding = str(item.endBinding.elementId)
    }
    if (type === 'text') {
      el.text = String(item.text ?? '')
      el.fontSize = num(item.fontSize, 20)
    }
    if (type === 'sticky') {
      // The note's words arrive as its label, which also carries their colour
      Object.assign(el, { text: '', fontSize: 24, stroke: 'ink-1', fillStyle: 'solid' as const })
    }
    if (type === 'image') el.fileId = str(item.fileId)
    if (type === 'frame') Object.assign(el, { text: str(item.name) ?? 'Frame', fontSize: FRAME_FONT })
    const link = safeLink(String(item.link ?? ''))
    if (link) el.link = link
    if (type === 'embed' && !embedLink(el.link ?? '')) {
      skipped++
      continue
    }

    elements.push(el)
    byId.set(el.id, el)
  }

  for (const label of labels) {
    const container = byId.get(String(label.containerId))
    const words = String(label.text ?? '')
    const fontSize = num(label.fontSize, 20)
    if (container && ['rectangle', 'diamond', 'ellipse', 'sticky'].includes(container.type)) {
      // Unwrapped words, so that they wrap to our own metrics
      Object.assign(container, { text: str(label.originalText) ?? words, fontSize })
      if (container.type === 'sticky') container.stroke = toToken(label.strokeColor, 'ink-1')
    } else {
      // Labels on arrows become text of their own
      const x = num(label.x)
      const y = num(label.y)
      elements.push(
        createElement('text', { x, y }, { x: x + num(label.width), y: y + num(label.height) }, {
          text: words,
          fontSize,
          stroke: toToken(label.strokeColor, 'ink-1'),
        }),
      )
    }
  }

  const app = isObject(data.appState) ? data.appState : {}
  return { elements, files: readFiles(data.files), background: toToken(app.viewBackgroundColor, 'bg'), skipped }
}
