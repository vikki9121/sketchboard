import rough from 'roughjs'
import { useEffect, useRef, type PointerEvent } from 'react'
import { boundsOf, type Box } from '../scene/geometry'
import { useEditor } from '../store/editor'
import { useTheme } from '../store/theme'
import { colourOf, screenPalette } from './colour'
import { imageFor } from './images'
import { drawElement } from './render'

/** The whole drawing at a glance, with a box round the part on screen. Click or drag to go there. */
export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null)
  /** How the last picture mapped the world, for turning clicks back into places. */
  const map = useRef({ scale: 1, x: 0, y: 0 })

  useEffect(() => {
    const canvas = ref.current!
    let frame = 0

    const paint = () => {
      const { elements, view, files } = useEditor.getState()
      const dpr = window.devicePixelRatio || 1
      const { clientWidth: width, clientHeight: height } = canvas
      canvas.width = width * dpr
      canvas.height = height * dpr

      const screen: Box = {
        x: -view.scrollX,
        y: -view.scrollY,
        width: window.innerWidth / view.zoom,
        height: window.innerHeight / view.zoom,
      }
      const live = elements.filter((el) => !el.isDeleted)
      // Both the drawing and the view must fit
      const boxes = [screen, ...live.map(boundsOf)]
      const left = Math.min(...boxes.map((b) => b.x))
      const top = Math.min(...boxes.map((b) => b.y))
      const right = Math.max(...boxes.map((b) => b.x + b.width))
      const bottom = Math.max(...boxes.map((b) => b.y + b.height))
      const box = { x: left, y: top, width: right - left, height: bottom - top }
      const scale = Math.min(width / box.width, height / box.height) * 0.9
      const x = (width / scale - box.width) / 2 - box.x
      const y = (height / scale - box.height) / 2 - box.y
      map.current = { scale, x, y }

      const ctx = canvas.getContext('2d')!
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, x * scale * dpr, y * scale * dpr)
      const rc = rough.canvas(canvas)
      const palette = screenPalette()
      for (const el of live) {
        ctx.save()
        ctx.globalAlpha = el.opacity / 100
        drawElement(ctx, rc, el, colourOf(palette), (id) => imageFor(id, files, draw))
        ctx.restore()
      }
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 2 / scale
      ctx.strokeRect(screen.x, screen.y, screen.width, screen.height)
    }

    const draw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(paint)
    }

    const stop = [useEditor.subscribe(draw), useTheme.subscribe(draw)]
    window.addEventListener('resize', draw)
    draw()
    return () => {
      cancelAnimationFrame(frame)
      stop.forEach((unsubscribe) => unsubscribe())
      window.removeEventListener('resize', draw)
    }
  }, [])

  const go = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const { scale, x, y } = map.current
    const { view, setView } = useEditor.getState()
    setView({
      zoom: view.zoom,
      scrollX: window.innerWidth / 2 / view.zoom - ((event.clientX - rect.left) / scale - x),
      scrollY: window.innerHeight / 2 / view.zoom - ((event.clientY - rect.top) / scale - y),
    })
  }

  return (
    <canvas
      ref={ref}
      className="minimap card"
      aria-label="Minimap. Click to move the view."
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        go(event)
      }}
      onPointerMove={(event) => event.buttons === 1 && go(event)}
    />
  )
}
