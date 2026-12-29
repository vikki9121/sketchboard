import { create } from 'zustand'
import { addElement, createScene, deleteElement, moveElement } from '../scene/scene'
import type { AppState, Element, Scene } from '../scene/types'

export type Tool = 'hand' | 'select' | 'rectangle'
export type SaveState = 'loading' | 'saved' | 'pending' | 'error'

interface EditorState {
  elements: Element[]
  files: Scene['files']
  view: AppState
  tool: Tool
  selectedId: string | null
  saveState: SaveState
  hydrated: boolean
  hydrate: (scene: Scene) => void
  setTool: (tool: Tool) => void
  setView: (view: AppState) => void
  select: (id: string | null) => void
  add: (element: Element) => void
  move: (id: string, dx: number, dy: number) => void
  deleteSelected: () => void
}

const empty = createScene()

export const useEditor = create<EditorState>()((set) => ({
  elements: empty.elements,
  files: empty.files,
  view: empty.appState,
  tool: 'select',
  selectedId: null,
  saveState: 'loading',
  hydrated: false,
  hydrate: (scene) => set({ elements: scene.elements, files: scene.files, view: scene.appState, hydrated: true }),
  setTool: (tool) => set(tool === 'select' ? { tool } : { tool, selectedId: null }),
  setView: (view) => set({ view }),
  select: (selectedId) => set({ selectedId }),
  add: (element) => set((s) => ({ elements: addElement(s.elements, element), selectedId: element.id })),
  move: (id, dx, dy) => set((s) => ({ elements: moveElement(s.elements, id, dx, dy) })),
  deleteSelected: () =>
    set((s) => (s.selectedId ? { elements: deleteElement(s.elements, s.selectedId), selectedId: null } : s)),
}))
