import fontUrl from '@fontsource/caveat/files/caveat-latin-400-normal.woff2?url'
import rough from 'roughjs'
import { colourOf } from '../canvas/colour'
import { imageFor, loadFiles } from '../canvas/images'
import { drawablesFor, drawElement } from '../canvas/render'
import { font, layoutText, LINE_HEIGHT } from '../canvas/text'
import { palette } from '../scene/colour'
import { toExcalidraw } from '../scene/excalidraw'
import { FRAME_NAME, unionBounds, type Box } from '../scene/geometry'
import { slidesOf } from '../scene/slides'
import type { Element, Files, Point } from '../scene/types'
import { addPngText, svgMetadata, toBase64 } from './embed'
import { buildPdf, type PdfPage } from './pdf'
import { buildPptx, type Slide } from './pptx'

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

/** `crop` shows just that part of the board; otherwise everything, with a margin. */
export async function renderImage(input: ExportInput, options: ExportOptions, crop?: Box): Promise<HTMLCanvasElement> {
  await Promise.all([document.fonts.load(font(24)), loadFiles(input.files)])
  const elements = input.elements.filter((el) => !el.isDeleted)
  const area = crop ?? areaOf(elements)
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
  } else if (el.type === 'embed') {
    inner =
      tag('rect', { width: el.width, height: el.height, fill: 'none', stroke, 'stroke-dasharray': '6 4' }) +
      tag(
        'text',
        { x: el.width / 2, y: el.height / 2, fill: stroke, 'font-family': 'Inter, sans-serif', 'font-size': 14, 'text-anchor': 'middle' },
        escape(el.link ?? ''),
      )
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

/** A CSS pixel is three quarters of a point. */
const POINTS = 0.75
const MAX_PAGE = 14400

async function deflate(bytes: Uint8Array<ArrayBuffer>) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

async function pdfPage(input: ExportInput, options: ExportOptions, crop?: Box): Promise<PdfPage> {
  // A page cannot be see-through, and twice the pixels keeps lines sharp when zoomed or printed
  const canvas = await renderImage(input, { ...options, scale: options.scale * 2, withBackground: true }, crop)
  const area = crop ?? areaOf(input.elements.filter((el) => !el.isDeleted))
  const rgba = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data
  const rgb = new Uint8Array(canvas.width * canvas.height * 3)
  for (let from = 0, to = 0; from < rgba.length; from += 4) {
    rgb[to++] = rgba[from]
    rgb[to++] = rgba[from + 1]
    rgb[to++] = rgba[from + 2]
  }
  const points = Math.min(POINTS, MAX_PAGE / Math.max(area.width, area.height))
  return {
    width: area.width * points,
    height: area.height * points,
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    data: await deflate(rgb),
  }
}

/** The whole drawing on one page, or one page for each frame. */
export async function toPdf(input: ExportInput, options: ExportOptions, perFrame: boolean): Promise<Blob> {
  const frames = perFrame ? slidesOf(input.elements) : []
  const pages: PdfPage[] = []
  if (frames.length) {
    const content = { ...input, elements: input.elements.filter((el) => el.type !== 'frame') }
    // One at a time, so that only one large canvas is held
    for (const frame of frames) pages.push(await pdfPage(content, options, frame))
  } else pages.push(await pdfPage(input, options))
  return new Blob([buildPdf(pages)], { type: 'application/pdf' })
}

/** One slide for the whole drawing, or one for each frame. */
export async function toPptx(input: ExportInput, options: ExportOptions, perFrame: boolean): Promise<Blob> {
  const colours = palette(options.dark)
  const hex = (value: string) => value.replace('#', '').slice(0, 6)
  const back = colourOf(colours)(input.background)!
  const background = /^#[0-9a-f]{6}$/i.test(back) ? hex(back) : hex(colours.bg)
  const frames = perFrame ? slidesOf(input.elements) : []
  const content = frames.length ? { ...input, elements: input.elements.filter((el) => el.type !== 'frame') } : input
  const slides: Slide[] = []
  for (const crop of frames.length ? frames : [undefined]) {
    const canvas = await renderImage(content, { ...options, scale: options.scale * 2, withBackground: true }, crop)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture is too large to export'))), 'image/png'),
    )
    slides.push({ png: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height, background })
  }
  // Text, page, then the inks as accent colours
  const theme = [colours.inks[0], colours.bg, colours.inks[0], colours.surface, ...colours.inks].map(hex)
  const type = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  return new Blob([buildPptx(slides, theme)], { type })
}
