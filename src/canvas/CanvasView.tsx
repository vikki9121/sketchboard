import { useEffect, useRef } from 'react'
import { createElement, hitTest } from '../scene/scene'
import type { Element, Point } from '../scene/types'
import { useEditor, type Tool } from '../store/editor'
import { useTheme } from '../store/theme'
import { render } from './render'
import { panBy, screenToWorld, zoomAt } from './view'

/** Screen pixels the pointer must travel before a press becomes a drag. */
const DRAG_THRESHOLD = 3

type Gesture =
  | { kind: 'idle' }
  | { kind: 'pan'; last: Point }
  | { kind: 'draw'; start: Point; screenStart: Point }
  | { kind: 'move'; id: string; screenStart: Point; last: Point; moved: Point; dragging: boolean }
  | { kind: 'pinch'; distance: number; middle: Point }

const SHORTCUTS: Record<string, Tool> = { h: 'hand', v: 'select', '1': 'select', r: 'rectangle', '2': 'rectangle' }

export function CanvasView() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const pointers = new Map<number, Point>()
    let gesture: Gesture = { kind: 'idle' }
    let draft: Element | null = null
    let hoverId: string | null = null
    let spaceHeld = false
    let frame = 0

    const draw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const { elements, view, selectedId } = useEditor.getState()
        render(canvas, { elements, view, selectedId, hoverId, draft })
      })
    }

    const updateCursor = () => {
      const { tool } = useEditor.getState()
      let cursor = tool === 'rectangle' ? 'crosshair' : hoverId ? 'move' : 'default'
      if (tool === 'hand' || spaceHeld) cursor = 'grab'
      if (gesture.kind === 'pan') cursor = 'grabbing'
      canvas.style.cursor = cursor
    }

    const local = (event: MouseEvent): Point => {
      const rect = canvas.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    const pinchState = () => {
      const [a, b] = [...pointers.values()]
      return {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      }
    }

    /** Drops the current gesture and puts back anything it had changed. */
    const cancel = () => {
      if (gesture.kind === 'move' && gesture.dragging) {
        useEditor.getState().move(gesture.id, -gesture.moved.x, -gesture.moved.y)
      }
      draft = null
      gesture = { kind: 'idle' }
      draw()
    }

    const onPointerDown = (event: PointerEvent) => {
      const state = useEditor.getState()
      if (!state.hydrated) return
      event.preventDefault()
      // Leave whatever had focus without focusing the canvas, which would ring the whole page on the next key
      ;(document.activeElement as HTMLElement | null)?.blur()
      canvas.setPointerCapture(event.pointerId)
      const screen = local(event)
      pointers.set(event.pointerId, screen)

      if (pointers.size === 2) {
        cancel()
        gesture = { kind: 'pinch', ...pinchState() }
        return
      }
      if (pointers.size > 2) return

      const world = screenToWorld(screen, state.view)
      hoverId = null
      if (event.button === 1 || (event.button === 0 && (spaceHeld || state.tool === 'hand'))) {
        gesture = { kind: 'pan', last: screen }
      } else if (event.button !== 0) {
        return
      } else if (state.tool === 'rectangle') {
        state.select(null)
        gesture = { kind: 'draw', start: world, screenStart: screen }
      } else {
        const hit = hitTest(state.elements, world, 8 / state.view.zoom)
        state.select(hit?.id ?? null)
        if (hit) {
          gesture = { kind: 'move', id: hit.id, screenStart: screen, last: world, moved: { x: 0, y: 0 }, dragging: false }
        }
      }
      updateCursor()
      draw()
    }

    const onPointerMove = (event: PointerEvent) => {
      const state = useEditor.getState()
      const screen = local(event)
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, screen)
      const world = screenToWorld(screen, state.view)

      switch (gesture.kind) {
        case 'idle': {
          const next =
            state.tool === 'select' && !spaceHeld
              ? (hitTest(state.elements, world, 8 / state.view.zoom)?.id ?? null)
              : null
          if (next === hoverId) return
          hoverId = next
          updateCursor()
          break
        }
        case 'pan':
          state.setView(panBy(state.view, screen.x - gesture.last.x, screen.y - gesture.last.y))
          gesture.last = screen
          break
        case 'draw':
          draft = createElement('rectangle', gesture.start, world, { id: 'draft', seed: draft?.seed ?? 1 })
          break
        case 'move': {
          const { screenStart, last, id } = gesture
          if (!gesture.dragging && Math.hypot(screen.x - screenStart.x, screen.y - screenStart.y) < DRAG_THRESHOLD) return
          gesture.dragging = true
          const dx = world.x - last.x
          const dy = world.y - last.y
          gesture.last = world
          gesture.moved = { x: gesture.moved.x + dx, y: gesture.moved.y + dy }
          state.move(id, dx, dy)
          break
        }
        case 'pinch': {
          if (pointers.size < 2) return
          const next = pinchState()
          const panned = panBy(state.view, next.middle.x - gesture.middle.x, next.middle.y - gesture.middle.y)
          state.setView(zoomAt(panned, next.middle, panned.zoom * (next.distance / (gesture.distance || 1))))
          gesture = { kind: 'pinch', ...next }
          break
        }
      }
      draw()
    }

    const onPointerUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return
      const state = useEditor.getState()
      if (gesture.kind === 'draw') {
        const screen = local(event)
        const big =
          Math.abs(screen.x - gesture.screenStart.x) >= DRAG_THRESHOLD &&
          Math.abs(screen.y - gesture.screenStart.y) >= DRAG_THRESHOLD
        if (big) {
          const end = screenToWorld(screen, state.view)
          state.add(createElement('rectangle', gesture.start, end, draft ? { seed: draft.seed } : {}))
          state.setTool('select')
        }
        draft = null
      }
      gesture = { kind: 'idle' }
      updateCursor()
      draw()
    }

    const onPointerCancel = (event: PointerEvent) => {
      pointers.delete(event.pointerId)
      cancel()
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { view, setView } = useEditor.getState()
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
      // A trackpad pinch arrives as ctrl+wheel with small deltas
      const speed = event.ctrlKey || event.metaKey ? 0.01 : 0.0015
      const delta = Math.max(-100, Math.min(100, event.deltaY * unit))
      setView(zoomAt(view, local(event), view.zoom * Math.exp(-delta * speed)))
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select, [contenteditable], [role="menu"], dialog')) return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      const state = useEditor.getState()

      if (event.code === 'Space') {
        // Space still presses a button that was reached with the keyboard
        if (target.matches('button:focus-visible')) return
        event.preventDefault()
        spaceHeld = true
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        cancel()
        state.deleteSelected()
      } else if (event.key === 'Escape') {
        cancel()
        state.select(null)
      } else {
        const tool = SHORTCUTS[event.key.toLowerCase()]
        if (!tool) return
        cancel()
        state.setTool(tool)
      }
      updateCursor()
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return
      spaceHeld = false
      updateCursor()
    }

    const onBlur = () => {
      spaceHeld = false
      pointers.clear()
      cancel()
      updateCursor()
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerCancel)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)

    const resize = new ResizeObserver(draw)
    resize.observe(canvas)
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', draw)
    const unsubscribeTheme = useTheme.subscribe(draw)
    const unsubscribeEditor = useEditor.subscribe(() => {
      updateCursor()
      draw()
    })
    updateCursor()
    draw()

    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      resize.disconnect()
      system.removeEventListener('change', draw)
      unsubscribeTheme()
      unsubscribeEditor()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      className="canvas"
      role="application"
      tabIndex={0}
      aria-label="Drawing canvas. R draws rectangles, V selects, H pans, Delete removes the selection."
    />
  )
}
