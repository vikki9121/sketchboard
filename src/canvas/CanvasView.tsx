import { useEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { pickImages } from '../files'
import { bindEnds, bindTargetAt, BIND_GAP, followBindings, unbindMoved } from '../scene/binding'
import { fromClipboard, toClipboard } from '../scene/clipboard'
import {
  elementsWithin, handlesFor, hitTest, inBox, moveEnd, resizeElement, rotateElements, scaleGroup,
  snapAngle, snapToGrid, touches, unionBounds, withFrameContents,
} from '../scene/geometry'
import { createElement, createPath, expandGroups, fitPoints, moveElements, updateElements } from '../scene/scene'
import type { Element, Point } from '../scene/types'
import { copyable, selectedElements, styleFor, useEditor, type Tool } from '../store/editor'
import { useTheme } from '../store/theme'
import { useUi } from '../store/ui'
import { insertImages } from './images'
import { followLink } from './navigate'
import { connectShape } from '../commands'
import { recognise } from '../scene/recognize'
import type { Direction } from '../scene/flowchart'
import { angleTo, pivotOf, squareCorner, type Gesture } from './gestures'
import { linkBadge, render, ROTATE_GAP, SELECT_PAD } from './render'
import { isShape, textSize } from './text'
import { panBy, screenToWorld, zoomAt } from './view'

/** Screen pixels the pointer must travel before a press becomes a drag. */
const DRAG_THRESHOLD = 3
const STICKY_SIZE = 160

const SHORTCUTS: Record<string, Tool> = {
  h: 'hand', v: 'select', '1': 'select', r: 'rectangle', '2': 'rectangle', d: 'diamond', '3': 'diamond',
  o: 'ellipse', '4': 'ellipse', a: 'arrow', '5': 'arrow', l: 'line', '6': 'line', p: 'freedraw', '7': 'freedraw',
  f: 'frame', b: 'bucket', k: 'laser', t: 'text', '8': 'text', n: 'sticky', '9': 'sticky', e: 'eraser', '0': 'eraser',
}

const CURSORS: Partial<Record<Tool, string>> = { select: 'default', text: 'text', hand: 'grab', bucket: 'cell' }
const FILLABLE = ['rectangle', 'diamond', 'ellipse', 'sticky']

/** Where typing, or a focused control, needs the keys for itself. */
function keysTaken(event: Event) {
  const target = event.target as HTMLElement
  if (target.closest('textarea, input:not([type="radio"], [type="range"]), [role="menu"], dialog')) return true
  const { code } = event as KeyboardEvent
  return target.matches('input') && /^(Arrow|Space|Home|End)/.test(code ?? '')
}

export function CanvasView() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const pointers = new Map<number, Point>()
    const erasing = new Set<string>()
    let gesture: Gesture = { kind: 'idle' }
    let draft: Element | null = null
    let marquee: { x: number; y: number; width: number; height: number } | null = null
    let hovered: Element | null = null
    let pointerAt: Point | null = null
    let spaceHeld = false
    let frame = 0

    const draw = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const state = useEditor.getState()
        const { elements, view, editingId, files } = state
        // Looked up again, as it may have moved or been deleted since the pointer found it
        const current = elements.find((el) => el.id === hovered?.id && !el.isDeleted) ?? null
        render(canvas, {
          elements, view, files, redraw: draw, grid: useUi.getState().grid, editingId, draft, marquee, erasing, hovered: current, selected: selectedElements(state),
        })
      })
    }

    const local = (event: MouseEvent): Point => {
      const rect = canvas.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    const tolerance = () => 8 / useEditor.getState().view.zoom
    const reach = () => tolerance() + BIND_GAP

    /** Onto the grid when it is shown; Ctrl or Cmd held places freely. */
    const snap = (p: Point, event: MouseEvent) =>
      useUi.getState().grid && !event.ctrlKey && !event.metaKey ? snapToGrid(p) : p

    const editable = (el: Element | null): el is Element =>
      !!el && (el.type === 'text' || el.type === 'sticky' || isShape(el))
    const openText = (id: string) => flushSync(() => useEditor.getState().editText(id))

    /** The selection handle under a world point, if any. */
    const handleAt = (world: Point, touch: boolean) => {
      const state = useEditor.getState()
      const px = 1 / state.view.zoom
      const reach = (touch ? 16 : 8) * px
      return handlesFor(selectedElements(state), SELECT_PAD * px, ROTATE_GAP * px)
        .reverse()
        .find(({ at }) => Math.hypot(at.x - world.x, at.y - world.y) <= reach)
    }

    const updateCursor = () => {
      const { tool } = useEditor.getState()
      let cursor = CURSORS[tool] ?? 'crosshair'
      if (tool === 'select' && hovered) cursor = 'move'
      if (tool === 'select' && pointerAt) {
        const handle = handleAt(pointerAt, false)?.handle
        if (handle) cursor = handle === 'rotate' ? 'grab' : handle === 'start' || handle === 'end' ? 'move' : `${handle}-resize`
      }
      if (spaceHeld) cursor = 'grab'
      if (gesture.kind === 'pan') cursor = 'grabbing'
      canvas.style.cursor = cursor
    }

    const pinchState = () => {
      const [a, b] = [...pointers.values()]
      return { distance: Math.hypot(a.x - b.x, a.y - b.y), middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
    }

    const reset = () => {
      draft = null
      marquee = null
      erasing.clear()
      hovered = null
      gesture = { kind: 'idle' }
    }

    /** Drops the current gesture and puts back anything it had changed. */
    const cancel = () => {
      if (gesture.kind === 'move' || gesture.kind === 'resize' || gesture.kind === 'rotate') {
        useEditor.getState().rollback()
      }
      reset()
      draw()
    }

    const eraseAlong = (from: Point, to: Point) => {
      const { elements, view } = useEditor.getState()
      const steps = Math.max(1, Math.ceil((Math.hypot(to.x - from.x, to.y - from.y) * view.zoom) / 4))
      for (let i = 0; i <= steps; i++) {
        const p = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }
        const hit = elements.filter((el) => touches(el, p, tolerance())).map((el) => el.id)
        for (const id of expandGroups(elements, hit)) erasing.add(id)
      }
    }

    /** The element being dragged out, from the gesture's start to the pointer. */
    const dragged = (to: Point, shift: boolean, seed: number): Element | null => {
      const { defaults } = useEditor.getState()
      if (gesture.kind === 'shape') {
        const end = shift ? squareCorner(gesture.start, to) : to
        const name =
          gesture.type === 'frame'
            ? { text: `Frame ${useEditor.getState().elements.filter((el) => el.type === 'frame' && !el.isDeleted).length + 1}` }
            : {}
        return createElement(gesture.type, gesture.start, end, { ...styleFor(gesture.type, defaults), ...name, seed })
      }
      if (gesture.kind === 'path') {
        const end = shift ? snapAngle(gesture.start, to) : to
        const path = createPath(gesture.type, [gesture.start, end], { ...styleFor(gesture.type, defaults), seed })
        // Attach and pull the ends to the shapes' edges, as they will be once released
        return followBindings([...useEditor.getState().elements, bindEnds(useEditor.getState().elements, path, reach())]).at(-1)!
      }
      if (gesture.kind === 'freedraw') {
        return createPath('freedraw', gesture.points, { ...styleFor('freedraw', defaults), seed })
      }
      return null
    }

    const newText = (at: Point) => {
      const state = useEditor.getState()
      const size = state.defaults.fontSize
      const origin = { x: at.x, y: at.y - (size * 1.25) / 2 }
      const box = textSize('', size)
      const end = { x: origin.x + box.width, y: origin.y + box.height }
      // Rendered at once so the text box can take focus while still handling the tap
      flushSync(() => state.startText(createElement('text', origin, end, styleFor('text', state.defaults))))
    }

    /** Fills the topmost shape around the point with the current colour. */
    const pour = (at: Point) => {
      const { elements, defaults, apply } = useEditor.getState()
      // Anywhere inside counts, filled or not
      const shape = [...elements]
        .reverse()
        .find((el) => !el.isDeleted && FILLABLE.includes(el.type) && touches({ ...el, fill: 'solid' }, at, tolerance()))
      if (!shape) return
      const fill = defaults.fill === 'transparent' ? 'tint-4' : defaults.fill
      apply((all) => updateElements(all, [shape.id], () => ({ fill, fillStyle: 'solid' })))
    }

    /** A first double-click or Enter loads a web page; after that it can be used. */
    const openEmbed = (id: string) => {
      useEditor.getState().select([id])
      useUi.setState((s) => ({ loadedEmbeds: [...new Set([...s.loadedEmbeds, id])], activeEmbed: id }))
    }

    const startSelect = (event: PointerEvent, world: Point, screen: Point) => {
      const state = useEditor.getState()
      const selected = selectedElements(state)

      const grabbed = handleAt(world, event.pointerType === 'touch')
      if (grabbed) {
        state.begin()
        if (grabbed.handle === 'rotate') {
          const about = pivotOf(selected, unionBounds(selected))
          gesture = { kind: 'rotate', about, from: angleTo(about, world), originals: selected }
        } else {
          // Drag from where the handle really is, not from its padded position on screen
          const exact = handlesFor(selected).find((h) => h.handle === grabbed.handle)!.at
          const offset = { x: world.x - exact.x, y: world.y - exact.y }
          gesture = { kind: 'resize', handle: grabbed.handle, offset, originals: selected }
        }
        return
      }

      const hit = hitTest(state.elements, world, tolerance())
      let ids = state.selectedIds
      if (hit) {
        const whole = expandGroups(state.elements, [hit.id])
        if (event.shiftKey) {
          ids = ids.includes(hit.id) ? ids.filter((id) => !whole.includes(id)) : [...new Set([...ids, ...whole])]
          state.select(ids)
          if (!ids.includes(hit.id)) return
        } else if (!ids.includes(hit.id)) {
          ids = whole
          state.select(ids)
        }
      } else if (!(selected.length > 1 && inBox(world, unionBounds(selected)))) {
        const keep = event.shiftKey ? ids : []
        state.select(keep)
        gesture = { kind: 'marquee', start: world, keep }
        return
      }
      state.begin()
      gesture = { kind: 'move', start: world, screenStart: screen, ids: withFrameContents(state.elements, ids), dragging: false }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!useEditor.getState().hydrated) return
      event.preventDefault()
      // Leave whatever had focus (which finishes any text) without focusing the canvas,
      // which would ring the whole page on the next key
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

      const state = useEditor.getState()
      const world = screenToWorld(screen, state.view)
      const { tool } = state
      hovered = null
      if (event.button === 1 || (event.button === 0 && (spaceHeld || tool === 'hand'))) {
        gesture = { kind: 'pan', last: screen }
      } else if (event.button !== 0) {
        return
      } else if (tool === 'laser') {
        // The trail is drawn by its own layer
        pointers.delete(event.pointerId)
        return
      } else if (tool === 'bucket') {
        pour(world)
      } else if (tool === 'rectangle' || tool === 'diamond' || tool === 'ellipse' || tool === 'sticky' || tool === 'frame') {
        state.select([])
        gesture = { kind: 'shape', type: tool, start: snap(world, event), screenStart: screen }
      } else if (tool === 'arrow' || tool === 'line') {
        state.select([])
        gesture = { kind: 'path', type: tool, start: snap(world, event), screenStart: screen }
      } else if (tool === 'freedraw') {
        state.select([])
        gesture = { kind: 'freedraw', points: [world] }
      } else if (tool === 'text') {
        gesture = { kind: 'text', at: world }
      } else if (tool === 'eraser') {
        gesture = { kind: 'erase', last: world }
        eraseAlong(world, world)
      } else {
        const linked = state.elements.find((el) => {
          if (el.isDeleted || !el.link) return false
          const at = linkBadge(el, state.view.zoom)
          return Math.hypot(at.x - world.x, at.y - world.y) <= 10 / state.view.zoom
        })
        if (linked) {
          pointers.delete(event.pointerId)
          followLink(linked.link!)
        } else startSelect(event, world, screen)
      }
      updateCursor()
      draw()
    }

    const onPointerMove = (event: PointerEvent) => {
      const state = useEditor.getState()
      const screen = local(event)
      if (pointers.has(event.pointerId)) pointers.set(event.pointerId, screen)
      const world = screenToWorld(screen, state.view)
      pointerAt = world

      switch (gesture.kind) {
        case 'idle': {
          hovered = state.tool === 'select' && !spaceHeld ? hitTest(state.elements, world, tolerance()) : null
          updateCursor()
          break
        }
        case 'pan':
          state.setView(panBy(state.view, screen.x - gesture.last.x, screen.y - gesture.last.y))
          gesture.last = screen
          break
        case 'pinch': {
          if (pointers.size < 2) return
          const next = pinchState()
          const panned = panBy(state.view, next.middle.x - gesture.middle.x, next.middle.y - gesture.middle.y)
          state.setView(zoomAt(panned, next.middle, panned.zoom * (next.distance / (gesture.distance || 1))))
          gesture = { kind: 'pinch', ...next }
          break
        }
        case 'shape':
        case 'path':
          draft = dragged(snap(world, event), event.shiftKey, draft?.seed ?? 1)
          if (draft) draft.id = 'draft'
          if (gesture.kind === 'path' && gesture.type === 'arrow') {
            hovered = bindTargetAt(state.elements, world, reach(), gesture.start)
          }
          break
        case 'freedraw': {
          const last = gesture.points[gesture.points.length - 1]
          if (Math.hypot(world.x - last.x, world.y - last.y) * state.view.zoom < 2) return
          gesture.points.push(world)
          draft = { ...dragged(world, false, 1)!, id: 'draft' }
          break
        }
        case 'move': {
          const { start, screenStart, ids } = gesture
          if (!gesture.dragging && Math.hypot(screen.x - screenStart.x, screen.y - screenStart.y) < DRAG_THRESHOLD) return
          gesture.dragging = true
          state.update((before) => {
            let dx = world.x - start.x
            let dy = world.y - start.y
            // The selection's top left corner is what lands on the grid
            const box = unionBounds(before.filter((el) => ids.includes(el.id)))
            const to = snap({ x: box.x + dx, y: box.y + dy }, event)
            dx = to.x - box.x
            dy = to.y - box.y
            return moveElements(unbindMoved(before, ids), ids, dx, dy)
          })
          break
        }
        case 'resize': {
          const { handle, offset, originals } = gesture
          const to = snap({ x: world.x - offset.x, y: world.y - offset.y }, event)
          let next: Element[]
          if (handle === 'start' || handle === 'end') {
            const other = handlesFor(originals).find((h) => h.handle !== handle)!.at
            const end = event.shiftKey ? snapAngle(other, to) : to
            next = [bindEnds(state.elements.filter((el) => el.id !== originals[0].id), moveEnd(originals[0], handle, end), reach())]
            if (originals[0].type === 'arrow') hovered = bindTargetAt(state.elements, end, reach(), other)
          } else if (originals.length === 1) {
            next = [resizeElement(originals[0], handle, to, event.shiftKey !== (originals[0].type === 'image'))]
            const [el] = next
            if (el.type === 'text') Object.assign(el, textSize(el.text!, el.fontSize!))
          } else {
            next = scaleGroup(originals, handle, to)
          }
          const ids = originals.map((el) => el.id)
          // Stretching attached arrows along with other things takes them off targets left behind
          const loose = handle !== 'start' && handle !== 'end' && originals.length > 1
          state.update((before) => (loose ? unbindMoved(replace(before, next), ids) : replace(before, next)))
          break
        }
        case 'rotate': {
          const { about, from, originals } = gesture
          let delta = angleTo(about, world) - from
          if (event.shiftKey) {
            const step = Math.PI / 12
            const base = originals.length === 1 ? originals[0].angle : 0
            delta = Math.round((base + delta) / step) * step - base
          }
          const ids = originals.map((el) => el.id)
          state.update((before) => unbindMoved(replace(before, rotateElements(originals, about, delta)), ids))
          break
        }
        case 'marquee': {
          const { start, keep } = gesture
          marquee = fitPoints([start, world])
          const inside = elementsWithin(state.elements, marquee).map((el) => el.id)
          state.select([...new Set([...keep, ...expandGroups(state.elements, inside)])])
          break
        }
        case 'erase':
          eraseAlong(gesture.last, world)
          gesture.last = world
          break
      }
      draw()
    }

    const onPointerUp = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return
      const state = useEditor.getState()
      const screen = local(event)
      const world = screenToWorld(screen, state.view)

      if (gesture.kind === 'shape' || gesture.kind === 'path') {
        const dx = Math.abs(screen.x - gesture.screenStart.x)
        const dy = Math.abs(screen.y - gesture.screenStart.y)
        const big = gesture.kind === 'path' ? Math.hypot(dx, dy) >= DRAG_THRESHOLD : Math.min(dx, dy) >= DRAG_THRESHOLD
        if (gesture.kind === 'shape' && gesture.type === 'sticky') {
          const { x, y } = gesture.start
          const element = big
            ? dragged(snap(world, event), event.shiftKey, 1)!
            : createElement('sticky', { x, y }, { x: x + STICKY_SIZE, y: y + STICKY_SIZE }, styleFor('sticky', state.defaults))
          flushSync(() => state.startText(element))
        } else if (big) {
          state.add(dragged(snap(world, event), event.shiftKey, draft?.seed && draft.seed > 1 ? draft.seed : randomSeed())!)
        }
      } else if (gesture.kind === 'freedraw') {
        // A single tap still leaves a dot
        const [first] = gesture.points
        // Canvas skips a line of no length, so the dot is given a very short one
        const points = gesture.points.length > 1 ? gesture.points : [first, { x: first.x + 0.1, y: first.y }]
        const found = useUi.getState().shapes ? recognise(points) : null
        if (!found) state.add(createPath('freedraw', points, styleFor('freedraw', state.defaults)))
        else if (found.type === 'line') {
          state.add(createPath('line', [found.from, found.to], styleFor('line', state.defaults)))
        } else state.add(createElement(found.type, found.from, found.to, styleFor(found.type, state.defaults)))
        // Pencil strokes follow one another, so the pencil stays in hand
        state.setTool('freedraw')
      } else if (gesture.kind === 'text') {
        const hit = hitTest(state.elements, gesture.at, tolerance())
        if (hit?.type === 'text') openText(hit.id)
        else newText(gesture.at)
      } else if (gesture.kind === 'erase') {
        state.remove([...erasing])
      } else if (gesture.kind === 'move' || gesture.kind === 'resize' || gesture.kind === 'rotate') {
        state.commit()
      }
      reset()
      updateCursor()
      draw()
    }

    const onPointerCancel = (event: PointerEvent) => {
      pointers.delete(event.pointerId)
      cancel()
    }

    const onPointerLeave = () => {
      pointerAt = null
      hovered = null
      draw()
    }

    const onDoubleClick = (event: MouseEvent) => {
      const state = useEditor.getState()
      if (state.tool !== 'select' || !state.hydrated) return
      const world = screenToWorld(local(event), state.view)
      const hit = hitTest(state.elements, world, tolerance())
      if (hit?.type === 'embed') openEmbed(hit.id)
      else if (editable(hit)) openText(hit.id)
      else if (!hit) newText(world)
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

    const onCommandKey = (event: KeyboardEvent) => {
      const state = useEditor.getState()
      const key = event.key.toLowerCase()
      if (key.startsWith('arrow') && !event.shiftKey) {
        // Only taken over when a shape is there to grow from
        if (connectShape(key.slice(5) as Direction)) event.preventDefault()
        return
      }
      const commands: Record<string, () => void> = {
        z: event.shiftKey ? state.redo : state.undo,
        y: state.redo,
        a: state.selectAll,
        d: state.duplicate,
        g: event.shiftKey ? state.ungroup : state.group,
      }
      const bracket = { BracketLeft: ['backward', 'back'], BracketRight: ['forward', 'front'] } as const
      const layer = bracket[event.code as keyof typeof bracket]
      const run = layer ? () => state.layer(layer[event.shiftKey ? 1 : 0]) : commands[key]
      if (!run) return
      event.preventDefault()
      cancel()
      run()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (keysTaken(event) || event.altKey) return
      if (event.ctrlKey || event.metaKey) return onCommandKey(event)
      const state = useEditor.getState()

      if (event.code === 'Space') {
        // Space still presses a button that was reached with the keyboard
        if ((event.target as HTMLElement).matches('button:focus-visible')) return
        event.preventDefault()
        spaceHeld = true
      } else if (event.key === 'Enter') {
        // Enter still presses a focused button; otherwise it types into the selected shape
        const selected = selectedElements(state)
        if ((event.target as HTMLElement).closest('button, a') || selected.length !== 1) return
        if (selected[0].type === 'embed') openEmbed(selected[0].id)
        else if (editable(selected[0])) openText(selected[0].id)
        else return
        event.preventDefault()
      } else if (event.key.toLowerCase() === 'i') {
        pickImages()
      } else if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        cancel()
        state.deleteSelected()
      } else if (event.key === 'Escape') {
        cancel()
        state.select([])
        state.setTool('select')
      } else if (event.key.toLowerCase() === 'q') {
        state.toggleLock()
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

    const onCopy = (event: ClipboardEvent) => {
      // Text the user highlighted on the page is what they meant to copy
      if (keysTaken(event) || window.getSelection()?.toString()) return
      const state = useEditor.getState()
      const selected = copyable(state)
      if (!selected.length) return
      event.preventDefault()
      event.clipboardData?.setData('text/plain', toClipboard(selected))
      if (event.type === 'cut') state.deleteSelected()
    }

    const onPaste = (event: ClipboardEvent) => {
      if (keysTaken(event)) return
      const pictures = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith('image/'))
      if (pictures.length) {
        event.preventDefault()
        insertImages(pictures, pointerAt ?? undefined)
        return
      }
      const sources = fromClipboard(event.clipboardData?.getData('text/plain') ?? '')
      if (!sources.length) return
      event.preventDefault()
      // Under the pointer if it is over the canvas, otherwise just off the original
      const box = unionBounds(sources)
      const offset = pointerAt
        ? { x: pointerAt.x - box.x - box.width / 2, y: pointerAt.y - box.y - box.height / 2 }
        : { x: 12, y: 12 }
      useEditor.getState().insert(sources, offset)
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
    canvas.addEventListener('pointerleave', onPointerLeave)
    canvas.addEventListener('dblclick', onDoubleClick)
    canvas.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCopy)
    document.addEventListener('paste', onPaste)

    const resize = new ResizeObserver(draw)
    resize.observe(canvas)
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    system.addEventListener('change', draw)
    // Text measured or drawn before the handwriting font arrives would be wrong
    document.fonts.load('24px Caveat').then(draw)
    const unsubscribeTheme = useTheme.subscribe(draw)
    const unsubscribeUi = useUi.subscribe(draw)
    const unsubscribeEditor = useEditor.subscribe((state, previous) => {
      if (state.tool !== previous.tool) {
        hovered = null
        updateCursor()
      }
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
      canvas.removeEventListener('pointerleave', onPointerLeave)
      canvas.removeEventListener('dblclick', onDoubleClick)
      canvas.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCopy)
      document.removeEventListener('paste', onPaste)
      resize.disconnect()
      system.removeEventListener('change', draw)
      unsubscribeTheme()
      unsubscribeUi()
      unsubscribeEditor()
    }
  }, [])

  return (
    <canvas
      ref={ref}
      className="canvas"
      role="application"
      tabIndex={0}
      aria-label="Drawing canvas. Press a tool's key, shown on its toolbar button, then drag. Delete removes the selection."
    />
  )
}

const randomSeed = () => 1 + Math.floor(Math.random() * 2 ** 31)

function replace(elements: Element[], changed: Element[]) {
  const byId = new Map(changed.map((el) => [el.id, el]))
  return elements.map((el) => byId.get(el.id) ?? el)
}
