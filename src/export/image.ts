import fontUrl from '@fontsource/caveat/files/caveat-latin-400-normal.woff2?url'
import rough from 'roughjs'
import { colourOf } from '../canvas/colour'
import { imageFor, loadFiles } from '../canvas/images'
import { drawablesFor, drawElement } from '../canvas/render'
import { font, layoutText, LINE_HEIGHT } from '../canvas/text'
import { palette } from '../scene/colour'
import { toExcalidraw } from '../scene/excalidraw'
import { FRAME_NAME, unionBounds } from '../scene/geometry'
import type { Element, Files, Point } from '../scene/types'
import { addPngText, svgMetadata, toBase64 } from './embed'

const MARGIN = 16
/** Browsers refuse canvases much larger than this. */
const MAX_PIXELS = 50_000_000

export interface ExportInput {
  elements: Element[]
  files: Files
  background: string
}

export interface ExportOptions {
  scale: number
  withBackground: boolean
  dark: boolean
  embed: boolean
}

function areaOf(elements: Element[]) {
  const box = elements.length ? unionBounds(elements) : { x: 0, y: 0, width: 0, height: 0 }
  // Frame names sit above their frames
  const names = elements.some((el) => el.type === 'frame') ? FRAME_NAME : 0
  return {
    x: box.x - MARGIN,
    y: box.y - MARGIN - names,
    width: Math.ceil(box.width + MARGIN * 2),
    height: Math.ceil(box.height + MARGIN * 2 + names),
  }
}

export async function renderImage(input: ExportInput, options: ExportOptions): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(font(24)), loadFiles(input.files)])
  const elements = input.elements.filter((el) => !el.isDeleted)
  const area = areaOf(elements)
  const scale = Math.min(options.scale, Math.sqrt(MAX_PIXELS / (area.width * area.height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(area.width * scale)
  canvas.height = Math.round(area.height * scale)

  const ctx = canvas.getContext('2d')!
  const colour = colourOf(palette(options.dark))
  if (options.withBackground) {
    ctx.fillStyle = colour(input.background)!
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  ctx.setTransform(scale, 0, 0, scale, -area.x * scale, -area.y * scale)
  const rc = rough.canvas(canvas)
  for (const el of elements) {
    ctx.save()
    ctx.globalAlpha = el.opacity / 100
    drawElement(ctx, rc, el, colour, (id) => imageFor(id, input.files))
    ctx.restore()
  }
  return canvas
}

export async function toPng(input: ExportInput, options: ExportOptions): Promise<Blob> {
  const canvas = await renderImage(input, options)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture is too large to export'))), 'image/png'),
  )
  if (!options.embed) return blob
  const bytes = new Uint8Array(await blob.arrayBuffer())
  return new Blob([addPngText(bytes, toExcalidraw(input))], { type: 'image/png' })
}

// Everything that reaches the markup goes through this: an opened file controls colours and words
const escape = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')

const attributes = (list: Record<string, string | number>) =>
  Object.entries(list)
    .map(([name, value]) => ` ${name}="${escape(String(value))}"`)
    .join('')

const tag = (name: string, list: Record<string, string | number>, inner?: string) =>
  inner === undefined ? `<${name}${attributes(list)}/>` : `<${name}${attributes(list)}>${inner}</${name}>`

function pencilPath(points: Point[]) {
  let d = `M${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const next = points[i + 1]
    d += ` Q${points[i].x} ${points[i].y} ${(points[i].x + next.x) / 2} ${(points[i].y + next.y) / 2}`
  }
  const last = points[points.length - 1]
  return `${d} L${last.x} ${last.y}`
}

function elementMarkup(el: Element, files: Files, colour: ReturnType<typeof colourOf>): string {
  const stroke = colour(el.stroke) ?? 'none'
  let inner = ''
  if (el.type === 'frame') {
    inner =
      tag('rect', { width: el.width, height: el.height, fill: 'none', stroke }) +
      tag('text', { x: 0, y: -6, fill: stroke, 'font-family': 'Inter, sans-serif', 'font-size': el.fontSize! }, escape(el.text ?? ''))
    inner = tag('g', { opacity: 0.5 }, inner)
  } else if (el.type === 'freedraw') {
    inner = tag('path', {
      d: pencilPath(el.points!),
      fill: 'none',
      stroke,
      'stroke-width': el.strokeWidth * 1.5,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    })
  } else if (el.type === 'image') {
    const file = files[el.fileId ?? '']
    if (file) inner = tag('image', { href: file.dataURL, width: el.width, height: el.height, preserveAspectRatio: 'none' })
  } else {
    const generator = rough.generator()
    inner = drawablesFor(el, stroke, colour(el.fill))
      .flatMap((drawable) => generator.toPaths(drawable))
      .map((path) =>
        tag('path', { d: path.d, stroke: path.stroke, 'stroke-width': path.strokeWidth, fill: path.fill ?? 'none' }),
      )
      .join('')
  }

  if (el.text && el.fontSize && el.type !== 'frame') {
    const { lines, x, y, align } = layoutText(el)
    let words = lines
      .map((line, i) =>
        tag(
          'text',
          {
            x,
            y: y + (i + 0.5) * el.fontSize! * LINE_HEIGHT,
            fill: stroke,
            'font-family': 'Caveat, cursive',
            'font-size': el.fontSize!,
            'text-anchor': align === 'center' ? 'middle' : 'start',
            'dominant-baseline': 'central',
            'xml:space': 'preserve',
          },
          escape(line),
        ),
      )
      .join('')
    // A note hides what does not fit, as it does on screen
    if (el.type === 'sticky') words = tag('svg', { width: el.width, height: el.height, overflow: 'hidden' }, words)
    inner += words
  }

  const transform = `translate(${el.x + el.width / 2} ${el.y + el.height / 2}) rotate(${(el.angle * 180) / Math.PI}) translate(${-el.width / 2} ${-el.height / 2})`
  return tag('g', { transform, opacity: el.opacity / 100 }, inner)
}

async function fontFace() {
  const bytes = new Uint8Array(await (await fetch(fontUrl)).arrayBuffer())
  return `<style>@font-face{font-family:Caveat;src:url(data:font/woff2;base64,${toBase64(bytes)}) format('woff2')}</style>`
}

export async function toSvg(input: ExportInput, options: ExportOptions): Promise<string> {
  // Wrapping is measured with the real font
  await document.fonts.load(font(24))
  const elements = input.elements.filter((el) => !el.isDeleted)
  const area = areaOf(elements)
  const colour = colourOf(palette(options.dark))
  const parts = [
    options.embed ? svgMetadata(toExcalidraw(input)) : '',
    elements.some((el) => el.text) ? await fontFace() : '',
    options.withBackground
      ? tag('rect', { x: area.x, y: area.y, width: area.width, height: area.height, fill: colour(input.background)! })
      : '',
    ...elements.map((el) => elementMarkup(el, input.files, colour)),
  ]
  return tag(
    'svg',
    {
      xmlns: 'http://www.w3.org/2000/svg',
      width: area.width * options.scale,
      height: area.height * options.scale,
      viewBox: `${area.x} ${area.y} ${area.width} ${area.height}`,
    },
    parts.join(''),
  )
}
