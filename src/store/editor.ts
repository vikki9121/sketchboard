import { create } from 'zustand'
import { followBindings } from '../scene/binding'
import { FRAME_FONT } from '../scene/excalidraw'
import { withFrameContents } from '../scene/geometry'
import { emptyHistory, record, redo, undo, type History } from '../scene/history'
import {
  addElement, cloneElements, createScene, deleteElements, expandGroups, groupElements, reorder,
  ungroupElements, updateElements, type LayerMove,
} from '../scene/scene'
import type { AppState, Element, ElementType, Point, Scene } from '../scene/types'

export type ShapeTool = 'rectangle' | 'diamond' | 'ellipse' | 'frame'
export type DrawingTool = ShapeTool | 'arrow' | 'line' | 'freedraw' | 'text' | 'sticky'
export type Tool = 'hand' | 'select' | 'eraser' | 'bucket' | 'laser' | DrawingTool
export type SaveState = 'loading' | 'saved' | 'pending' | 'error'

export type Style = Required<
  Pick<Element, 'stroke' | 'fill' | 'fillStyle' | 'strokeWidth' | 'roughness' | 'opacity' | 'rounded' | 'fontSize'>
>

interface Defaults extends Style {
  /** Sticky notes keep their own background, so it does not leak into shapes. */
  stickyFill: string
}

export const isDrawingTool = (tool: Tool): tool is DrawingTool =>
  !['hand', 'select', 'eraser', 'bucket', 'laser'].includes(tool)

/** The style a new element of this type gets. */
export function styleFor(type: ElementType, defaults: Defaults): Partial<Element> {
  const { stroke, fill, fillStyle, strokeWidth, roughness, opacity, rounded, fontSize, stickyFill } = defaults
  const common = { stroke, opacity, strokeWidth, roughness }
  if (type === 'frame') return { fontSize: FRAME_FONT, strokeWidth: 1, roughness: 0 }
  if (type === 'sticky') return { ...common, fill: stickyFill, fillStyle: 'solid', fontSize, text: '' }
  if (type === 'text') return { ...common, fontSize, text: '' }
  if (type === 'rectangle' || type === 'diamond') return { ...common, fill, fillStyle, rounded }
  return { ...common, fill, fillStyle }
}

interface EditorState {
  elements: Element[]
  files: Scene['files']
  background: string
  view: AppState
  tool: Tool
  /** Keeps the drawing tool selected after it has been used. */
  locked: boolean
  selectedIds: string[]
  editingId: string | null
  defaults: Defaults
  history: History
  /** The elements as they were when the change in progress began. */
  before: Element[] | null
  saveState: SaveState
  hydrated: boolean

  hydrate: (scene: Scene) => void
  setBackground: (background: string) => void
  addFile: (id: string, file: Scene['files'][string]) => void
  /** Replaces the drawing with one read from a file. Undo brings the old one back. */
  load: (drawing: { elements: Element[]; files: Scene['files']; background: string }, view: AppState) => void
  reset: () => void
  setTool: (tool: Tool) => void
  toggleLock: () => void
  setView: (view: AppState) => void
  select: (ids: string[]) => void

  begin: () => void
  /** Replaces elements inside a change; `change` receives them as they were at `begin`. */
  update: (change: (before: Element[]) => Element[]) => void
  commit: () => void
  rollback: () => void
  /** A whole change in one step. Calls sharing a `merge` key in quick succession undo together. */
  apply: (change: (elements: Element[]) => Element[], merge?: string) => void
  undo: () => void
  redo: () => void

  add: (element: Element) => void
  startText: (element: Element) => void
  editText: (id: string) => void
  finishText: () => void
  remove: (ids: string[]) => void
  deleteSelected: () => void
  insert: (elements: Element[], offset: Point) => void
  duplicate: () => void
  selectAll: () => void
  group: () => void
  ungroup: () => void
  layer: (move: LayerMove) => void
  setStyle: (patch: Partial<Style>) => void
}

export const selectedElements = (s: Pick<EditorState, 'elements' | 'selectedIds'>) => {
  const wanted = new Set(s.selectedIds)
  return s.elements.filter((el) => wanted.has(el.id) && !el.isDeleted)
}

/** What copying takes: the selection, and the contents of any selected frame. */
export const copyable = (s: Pick<EditorState, 'elements' | 'selectedIds'>) =>
  selectedElements({ elements: s.elements, selectedIds: withFrameContents(s.elements, s.selectedIds) })

const empty = createScene()
let lastMerge = { key: '', at: 0 }

export const useEditor = create<EditorState>()((set, get) => ({
  elements: empty.elements,
  files: empty.files,
  background: 'bg',
  view: empty.appState,
  tool: 'select',
  locked: false,
  selectedIds: [],
  editingId: null,
  defaults: {
    stroke: 'ink-1',
    fill: 'transparent',
    fillStyle: 'hachure',
    strokeWidth: 2,
    roughness: 1,
    opacity: 100,
    rounded: false,
    fontSize: 24,
    stickyFill: 'tint-2',
  },
  history: emptyHistory,
  before: null,
  saveState: 'loading',
  hydrated: false,

  hydrate: (scene) => {
    const { background = 'bg', ...view } = scene.appState
    set({ elements: scene.elements, files: scene.files, background, view, hydrated: true })
  },
  setBackground: (background) => set({ background }),
  addFile: (id, file) => set((s) => ({ files: { ...s.files, [id]: file } })),
  load: (drawing, view) => {
    get().finishText()
    get().commit()
    set((s) => ({
      elements: drawing.elements,
      // Old pictures stay until the page closes, in case of undo
      files: { ...s.files, ...drawing.files },
      background: drawing.background,
      view,
      history: record(s.history, s.elements),
      selectedIds: [],
      tool: 'select',
    }))
  },
  reset: () => {
    get().finishText()
    get().commit()
    const live = get().elements.filter((el) => !el.isDeleted)
    get().remove(live.map((el) => el.id))
    set({ background: 'bg', view: empty.appState, selectedIds: [] })
  },
  setTool: (tool) => {
    // Toolbar clicks leave focus in the text box, so finish it before changing tool
    get().finishText()
    set(tool === 'select' ? { tool } : { tool, selectedIds: [] })
  },
  toggleLock: () => set((s) => ({ locked: !s.locked })),
  setView: (view) => set({ view }),
  select: (selectedIds) => set({ selectedIds }),

  begin: () => set((s) => ({ before: s.before ?? s.elements })),
  update: (change) => set((s) => (s.before ? { elements: followBindings(change(s.before)) } : s)),
  commit: () => {
    lastMerge = { key: '', at: 0 }
    set((s) => {
      if (!s.before) return s
      return { before: null, history: s.before === s.elements ? s.history : record(s.history, s.before) }
    })
  },
  rollback: () => set((s) => (s.before ? { elements: s.before, before: null } : s)),
  apply: (change, merge = '') => {
    const s = get()
    // Attached arrows follow whatever the change moved
    const elements = followBindings(change(s.elements))
    if (elements === s.elements) return
    // Inside another change, that change's commit records this too
    if (s.before) return set({ elements })
    const now = Date.now()
    const merged = merge !== '' && merge === lastMerge.key && now - lastMerge.at < 800
    lastMerge = { key: merge, at: now }
    set({ elements, history: merged ? s.history : record(s.history, s.elements) })
  },
  undo: () => {
    get().finishText()
    get().commit()
    lastMerge = { key: '', at: 0 }
    set((s) => {
      const step = undo(s.history, s.elements)
      return step ? { ...step, selectedIds: stillThere(step.elements, s.selectedIds) } : s
    })
  },
  redo: () => {
    get().finishText()
    get().commit()
    lastMerge = { key: '', at: 0 }
    set((s) => {
      const step = redo(s.history, s.elements)
      return step ? { ...step, selectedIds: stillThere(step.elements, s.selectedIds) } : s
    })
  },

  add: (element) => {
    // A frame goes behind what it is drawn around
    get().apply((elements) => (element.type === 'frame' ? [element, ...elements] : addElement(elements, element)))
    if (get().locked) set({ selectedIds: [] })
    else set({ tool: 'select', selectedIds: [element.id] })
  },
  startText: (element) => {
    get().begin()
    get().apply((elements) => addElement(elements, element))
    set({ editingId: element.id, selectedIds: [] })
  },
  editText: (id) => {
    get().begin()
    const element = get().elements.find((el) => el.id === id)
    // A shape gets its label the first time it is opened
    if (element && element.text === undefined) {
      const { fontSize } = get().defaults
      get().apply((elements) => updateElements(elements, [id], () => ({ text: '', fontSize })))
    }
    set({ editingId: id, selectedIds: [] })
  },
  finishText: () => {
    const { editingId, elements, before, locked, tool } = get()
    if (!editingId) return
    const element = elements.find((el) => el.id === editingId)
    set({ editingId: null })
    const original = before?.find((el) => el.id === editingId)
    let kept = !!element
    const blank = !element?.text?.trim()
    if (element?.type === 'text' && blank) {
      kept = false
      // A text box that never held anything leaves no trace in the history
      if (!original) get().rollback()
      else set({ elements: followBindings(deleteElements(elements, [editingId])) })
    } else if (blank && original && !original.text?.trim()) {
      // Opened a shape or note and typed nothing
      get().rollback()
      kept = true
    }
    get().commit()
    if (!locked) set({ tool: tool === 'hand' ? 'hand' : 'select', selectedIds: kept ? [editingId] : [] })
  },
  remove: (ids) => {
    if (!ids.length) return
    get().apply((elements) => deleteElements(elements, ids))
    set((s) => ({ selectedIds: s.selectedIds.filter((id) => !ids.includes(id)) }))
  },
  deleteSelected: () => get().remove(get().selectedIds),
  insert: (sources, offset) => {
    if (!sources.length) return
    const copies = cloneElements(sources, offset)
    get().apply((elements) => [...elements, ...copies])
    set({ tool: 'select', selectedIds: copies.map((el) => el.id) })
  },
  duplicate: () => get().insert(copyable(get()), { x: 12, y: 12 }),
  selectAll: () =>
    set((s) => ({ tool: 'select', selectedIds: s.elements.filter((el) => !el.isDeleted).map((el) => el.id) })),
  group: () => get().apply((elements) => groupElements(elements, get().selectedIds)),
  ungroup: () => {
    const { selectedIds } = get()
    if (!selectedElements(get()).some((el) => el.groupIds.length)) return
    get().apply((elements) => ungroupElements(elements, selectedIds))
  },
  layer: (move) => {
    const { selectedIds } = get()
    if (selectedIds.length) get().apply((elements) => reorder(elements, selectedIds, move))
  },
  setStyle: (patch) => {
    const s = get()
    const selected = selectedElements(s)
    const stickyOnly = selected.length ? selected.every((el) => el.type === 'sticky') : s.tool === 'sticky'
    const { fill, ...rest } = patch
    const fillPatch = fill === undefined ? {} : stickyOnly ? { stickyFill: fill } : { fill }
    set({ defaults: { ...s.defaults, ...rest, ...fillPatch } })
    if (!selected.length) return
    const ids = selected.map((el) => el.id)
    get().apply((elements) => updateElements(elements, ids, () => patch), `style:${Object.keys(patch)}:${ids}`)
  },
}))

const stillThere = (elements: Element[], ids: string[]) =>
  expandGroups(elements, ids).filter((id) => ids.includes(id))
