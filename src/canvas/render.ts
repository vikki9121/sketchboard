import rough from 'roughjs'
import type { Drawable } from 'roughjs/bin/core'
import type { AppState, Element } from '../scene/types'

const generator = rough.generator()
const cache = new Map<string, { key: string; drawable: Drawable }>()

/** Canvas cannot use var(), so token names are resolved against the current theme. */
function colourReader() {
  const styles = getComputedStyle(document.documentElement)
  return (value: string) => {
    if (value === 'transparent') return undefined
    const token = /^ink-\d$/.test(value) ? `--${value}` : value === 'accent' ? '--color-accent' : null
    return token ? styles.getPropertyValue(token).trim() : value
  }
}

function drawableFor(el: Element, stroke: string | undefined, fill: string | undefined): Drawable {
  const key = [el.width, el.height, el.seed, el.strokeWidth, el.roughness, el.fillStyle, stroke, fill].join('|')
  const hit = cache.get(el.id)
  if (hit?.key === key) return hit.drawable
  // Drawn at the origin and translated, so moving an element does not regenerate it
  const drawable = generator.rectangle(0, 0, el.width, el.height, {
    seed: el.seed,
    stroke,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    fill,
    fillStyle: el.fillStyle,
  })
  cache.set(el.id, { key, drawable })
  return drawable
}

export interface Frame {
  elements: Element[]
  view: AppState
  selectedId: string | null
  hoverId: string | null
  draft: Element | null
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

  const { view, selectedId, hoverId, draft } = frame
  const colour = colourReader()
  const scale = dpr * view.zoom
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(scale, 0, 0, scale, view.scrollX * scale, view.scrollY * scale)

  const rc = rough.canvas(canvas)
  const all = draft ? [...frame.elements, draft] : frame.elements
  for (const el of all) {
    if (el.isDeleted || el.type !== 'rectangle') continue
    ctx.save()
    ctx.translate(el.x, el.y)
    ctx.globalAlpha = el.opacity / 100
    rc.draw(drawableFor(el, colour(el.stroke), colour(el.fill)))
    ctx.restore()
  }

  // Selection chrome keeps the same size on screen at every zoom
  const outline = (id: string | null, alpha: number) => {
    const el = frame.elements.find((e) => e.id === id && !e.isDeleted)
    if (!el) return
    const pad = 4 / view.zoom
    ctx.globalAlpha = alpha
    ctx.strokeStyle = colour('accent')!
    ctx.lineWidth = 1 / view.zoom
    ctx.strokeRect(el.x - pad, el.y - pad, el.width + pad * 2, el.height + pad * 2)
    ctx.globalAlpha = 1
  }
  if (hoverId !== selectedId) outline(hoverId, 0.5)
  outline(selectedId, 1)
}
