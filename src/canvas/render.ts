import rough from 'roughjs'
import type { Drawable, Options } from 'roughjs/bin/core'
import type { RoughCanvas } from 'roughjs/bin/canvas'
import { handlesFor, hasEnds, unionBounds, type Box } from '../scene/geometry'
import type { AppState, Element, Files, Point } from '../scene/types'
import { colourOf, screenPalette, type ColourOf } from './colour'
import { imageFor } from './images'
import { font, layoutText, LINE_HEIGHT } from './text'

/** Screen pixels between an element and its selection box, and up to the rotate handle. */
export const SELECT_PAD = 4
export const ROTATE_GAP = 20
const HANDLE = 8

const generator = rough.generator()
const cache = new Map<string, { key: string; drawables: Drawable[] }>()

function roundedRect(w: number, h: number) {
  const r = Math.min(w, h) * 0.2
  return `M${r} 0 L${w - r} 0 Q${w} 0 ${w} ${r} L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} L0 ${r} Q0 0 ${r} 0 Z`
}

function diamondPoints(w: number, h: number): [number, number][] {
  return [[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]]
}

function roundedDiamond(w: number, h: number) {
  const corners = diamondPoints(w, h)
  const towards = ([x, y]: number[], [tx, ty]: number[]) => `${x + (tx - x) * 0.2} ${y + (ty - y) * 0.2}`
  const parts = corners.map((corner, i) => {
    const previous = corners[(i + 3) % 4]
    const next = corners[(i + 1) % 4]
    return `${i ? 'L' : 'M'}${towards(corner, previous)} Q${corner.join(' ')} ${towards(corner, next)}`
  })
  return `${parts.join(' ')} Z`
}

function arrowhead(points: Point[], options: Options): Drawable[] {
  const tip = points[points.length - 1]
  const from = points[points.length - 2]
  const angle = Math.atan2(tip.y - from.y, tip.x - from.x)
  const length = Math.min(24, Math.hypot(tip.x - from.x, tip.y - from.y) / 2)
  return [-1, 1].map((side) => {
    const a = angle + Math.PI + (side * Math.PI) / 7
    return generator.line(tip.x, tip.y, tip.x + length * Math.cos(a), tip.y + length * Math.sin(a), options)
  })
}

/** Sketchy outlines, drawn at the origin so that moving an element does not regenerate them. */
export function drawablesFor(el: Element, stroke: string, fill: string | undefined): Drawable[] {
  const { width: w, height: h, points = [] } = el
  const key = JSON.stringify([w, h, el.seed, el.strokeWidth, el.roughness, el.fillStyle, el.rounded, el.points, stroke, fill])
  const hit = cache.get(el.id)
  if (hit?.key === key) return hit.drawables

  const sticky = el.type === 'sticky'
  const options: Options = {
    seed: el.seed,
    stroke: sticky ? 'none' : stroke,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    preserveVertices: true,
    fill,
    fillStyle: el.fillStyle,
  }
  let drawables: Drawable[] = []
  if (el.type === 'rectangle' || sticky) {
    drawables = [el.rounded ? generator.path(roundedRect(w, h), options) : generator.rectangle(0, 0, w, h, options)]
  } else if (el.type === 'diamond') {
    drawables = [el.rounded ? generator.path(roundedDiamond(w, h), options) : generator.polygon(diamondPoints(w, h), options)]
  } else if (el.type === 'ellipse') {
    drawables = [generator.ellipse(w / 2, h / 2, w, h, options)]
  } else if (el.type === 'line' || el.type === 'arrow') {
    const line = { ...options, fill: undefined }
    drawables = [generator.linearPath(points.map((p) => [p.x, p.y]), line)]
    if (el.type === 'arrow') drawables.push(...arrowhead(points, line))
  }
  cache.set(el.id, { key, drawables })
  return drawables
}

/** Free-draw is already hand drawn, so it is only smoothed. */
function pencil(ctx: CanvasRenderingContext2D, points: Point[], width: number, colour: string) {
  ctx.strokeStyle = colour
  ctx.lineWidth = width * 1.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length - 1; i++) {
    const next = points[i + 1]
    ctx.quadraticCurveTo(points[i].x, points[i].y, (points[i].x + next.x) / 2, (points[i].y + next.y) / 2)
  }
  const last = points[points.length - 1]
  ctx.lineTo(last.x, last.y)
  ctx.stroke()
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  rc: RoughCanvas,
  el: Element,
  colour: ColourOf,
  image: (id: string) => HTMLImageElement | null,
  hideText = false,
) {
  const stroke = colour(el.stroke) ?? 'transparent'
  ctx.translate(el.x + el.width / 2, el.y + el.height / 2)
  ctx.rotate(el.angle)
  ctx.translate(-el.width / 2, -el.height / 2)

  if (el.type === 'freedraw') pencil(ctx, el.points!, el.strokeWidth, stroke)
  else if (el.type === 'image') {
    const picture = image(el.fileId ?? '')
    if (picture) ctx.drawImage(picture, 0, 0, el.width, el.height)
    else {
      // Still loading, or the file it came from did not include it
      ctx.strokeStyle = stroke
      ctx.strokeRect(0, 0, el.width, el.height)
    }
  } else for (const drawable of drawablesFor(el, stroke, colour(el.fill))) rc.draw(drawable)

  if (hideText || !el.text || !el.fontSize) return
  const { lines, x, y, align } = layoutText(el)
  if (el.type === 'sticky') {
    ctx.beginPath()
    ctx.rect(0, 0, el.width, el.height)
    ctx.clip()
  }
  ctx.font = font(el.fontSize)
  ctx.fillStyle = stroke
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => ctx.fillText(line, x, y + (i + 0.5) * el.fontSize! * LINE_HEIGHT))
}

export interface Frame {
  elements: Element[]
  view: AppState
  files: Files
  /** Called when a picture that was not ready has loaded. */
  redraw: () => void
  selected: Element[]
  hovered: Element | null
  draft: Element | null
  editingId: string | null
  marquee: Box | null
  /** Marked by the eraser, not yet deleted. */
  erasing: Set<string>
}

export function render(canvas: HTMLCanvasElement, frame: Frame) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const dpr = window.devicePixelRatio || 1
  const width = Math.round(canvas.clientWidth * dpr)
  const height = Math.round(canvas.clientHeight * dpr)
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }

  const { view, selected, hovered, draft, editingId, marquee, erasing } = frame
  const colour = colourOf(screenPalette())
  const image = (id: string) => imageFor(id, frame.files, frame.redraw)
  const scale = dpr * view.zoom
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(scale, 0, 0, scale, view.scrollX * scale, view.scrollY * scale)

  const rc = rough.canvas(canvas)
  const all = draft ? [...frame.elements, draft] : frame.elements
  for (const el of all) {
    if (el.isDeleted) continue
    ctx.save()
    ctx.globalAlpha = (el.opacity / 100) * (erasing.has(el.id) ? 0.3 : 1)
    drawElement(ctx, rc, el, colour, image, el.id === editingId)
    ctx.restore()
  }

  // Selection chrome keeps the same size on screen at every zoom
  const px = 1 / view.zoom
  const accent = colour('accent')!
  ctx.strokeStyle = accent
  ctx.lineWidth = px

  const outline = (el: Element) => {
    if (hasEnds(el)) return
    const pad = SELECT_PAD * px
    ctx.save()
    ctx.translate(el.x + el.width / 2, el.y + el.height / 2)
    ctx.rotate(el.angle)
    ctx.strokeRect(-el.width / 2 - pad, -el.height / 2 - pad, el.width + pad * 2, el.height + pad * 2)
    ctx.restore()
  }

  if (hovered && !selected.some((el) => el.id === hovered.id)) {
    ctx.globalAlpha = 0.5
    outline(hovered)
    ctx.globalAlpha = 1
  }
  selected.forEach(outline)
  if (selected.length > 1) {
    const box = unionBounds(selected)
    ctx.setLineDash([4 * px, 4 * px])
    ctx.strokeRect(box.x - SELECT_PAD * px, box.y - SELECT_PAD * px, box.width + SELECT_PAD * 2 * px, box.height + SELECT_PAD * 2 * px)
    ctx.setLineDash([])
  }

  // 'white' rather than a token: handles are white in both themes
  ctx.fillStyle = 'white'
  const size = HANDLE * px
  for (const { handle, at } of handlesFor(selected, SELECT_PAD * px, ROTATE_GAP * px)) {
    ctx.beginPath()
    if (handle === 'rotate' || handle === 'start' || handle === 'end') ctx.arc(at.x, at.y, size / 2 + px, 0, Math.PI * 2)
    else ctx.rect(at.x - size / 2, at.y - size / 2, size, size)
    ctx.fill()
    ctx.stroke()
  }

  if (marquee) {
    ctx.fillStyle = accent
    ctx.globalAlpha = 0.1
    ctx.fillRect(marquee.x, marquee.y, marquee.width, marquee.height)
    ctx.globalAlpha = 1
    ctx.strokeRect(marquee.x, marquee.y, marquee.width, marquee.height)
  }
}
