/** Every action by name, for the command palette and the keyboard shortcuts. */
import { showElement } from './canvas/navigate'
import { zoomAt } from './canvas/view'
import { pickDrawing, pickImages, saveDrawing } from './files'
import { canConnect, connectedNode, type Direction } from './scene/flowchart'
import { elementLink } from './scene/link'
import { slidesOf } from './scene/slides'
import { selectedElements, useEditor } from './store/editor'
import { addSelectionToLibrary } from './store/library'
import { useTheme } from './store/theme'
import { useToast } from './store/toast'
import { useUi } from './store/ui'
import { TOOLS } from './tools'

export const BACKGROUNDS = [
  { value: 'bg', label: 'Default' },
  { value: 'surface', label: 'Warm grey' },
  { value: 'paper-4', label: 'Blue' },
  { value: 'paper-3', label: 'Green' },
  { value: 'paper-2', label: 'Orange' },
  { value: 'paper-6', label: 'Pink' },
]

/** The one selected shape a flowchart can grow from, if there is one. */
function flowchartSource() {
  const [source, ...more] = selectedElements(useEditor.getState())
  return source && !more.length && canConnect(source) ? source : undefined
}

/** Adds a connected shape beside the selected one and selects it, ready to carry on. */
export function connectShape(direction: Direction): boolean {
  const source = flowchartSource()
  if (!source) return false
  const state = useEditor.getState()
  const { node, arrow } = connectedNode(state.elements, source, direction)
  state.apply((elements) => [...elements, arrow, node])
  const { view, select } = useEditor.getState()
  const x = (node.x + view.scrollX) * view.zoom
  const y = (node.y + view.scrollY) * view.zoom
  const seen =
    x >= 0 && y >= 0 && x + node.width * view.zoom <= window.innerWidth && y + node.height * view.zoom <= window.innerHeight
  if (seen) select([node.id])
  else showElement(node.id)
  return true
}

export function present() {
  useEditor.getState().finishText()
  if (!slidesOf(useEditor.getState().elements).length) {
    return useToast.getState().show('Draw a frame first: each frame is one slide.', 'error')
  }
  useUi.getState().openDialog('present')
}

export interface Command {
  label: string
  shortcut?: string
  disabled?: boolean
  run: () => void
}

export function setZoom(zoom: number) {
  const { view, setView } = useEditor.getState()
  setView(zoomAt(view, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, zoom))
}

export function openExport() {
  useEditor.getState().finishText()
  useUi.getState().openDialog('export')
}

export function openPalette() {
  useEditor.getState().finishText()
  useUi.getState().openDialog('palette')
}

export function openFind() {
  useEditor.getState().finishText()
  useUi.getState().openSidebar('find')
  // Already open: the key press should still land in the box
  setTimeout(() => document.querySelector<HTMLInputElement>('#find-input')?.select())
}

export function editLink() {
  useEditor.getState().finishText()
  if (useEditor.getState().selectedIds.length !== 1) {
    return useToast.getState().show('Select one element to link from.', 'error')
  }
  useUi.getState().openDialog('link')
}

export async function copyElementLink() {
  const [id, ...more] = useEditor.getState().selectedIds
  const { show } = useToast.getState()
  if (!id || more.length) return show('Select one element to link to.', 'error')
  try {
    await navigator.clipboard.writeText(elementLink(id))
    show('Link copied. Paste it into another element’s link.', 'success')
  } catch {
    show('This browser would not copy the link.', 'error')
  }
}

export function getCommands(): Command[] {
  const s = useEditor.getState()
  const ui = useUi.getState()
  const some = s.selectedIds.length > 0
  const one = s.selectedIds.length === 1
  const linked = s.elements.find((el) => el.id === s.selectedIds[0])?.link

  return [
    ...TOOLS.map((t) => ({ label: `Tool: ${t.label}`, shortcut: t.key, run: () => s.setTool(t.tool) })),
    { label: 'Tool: Laser pointer', shortcut: 'K', run: () => s.setTool('laser') },
    { label: `${ui.shapes ? 'Turn off' : 'Turn on'} draw to shape`, run: () => ui.toggle('shapes') },
    { label: 'Import Mermaid diagram', run: () => ui.openDialog('mermaid') },
    { label: 'Embed a web page', run: () => ui.openDialog('embed') },
    { label: 'Language: English', run: () => ui.setLanguage('en') },
    { label: 'Language: தமிழ்', run: () => ui.setLanguage('ta') },
    { label: 'Keep tool active', shortcut: 'Q', run: s.toggleLock },
    { label: 'Insert image', shortcut: 'I', run: pickImages },
    { label: 'Open a file', shortcut: 'Ctrl+O', run: pickDrawing },
    { label: 'Save to file', shortcut: 'Ctrl+S', run: saveDrawing },
    { label: 'Export image', shortcut: 'Ctrl+Shift+E', run: openExport },
    { label: 'Present frames', run: present },
    ...(['right', 'down', 'left', 'up'] as const).map((direction) => ({
      label: `Flowchart: connect a new shape ${direction}`,
      shortcut: `Ctrl+${direction}`,
      disabled: !flowchartSource(),
      run: () => void connectShape(direction),
    })),
    { label: 'Find on canvas', shortcut: 'Ctrl+F', run: openFind },
    { label: 'Open library', run: () => ui.openSidebar('library') },
    { label: 'Add selection to library', disabled: !some, run: addSelectionToLibrary },
    { label: 'Add or edit link', shortcut: 'Ctrl+K', disabled: !one, run: editLink },
    { label: 'Copy link to element', disabled: !one, run: copyElementLink },
    { label: 'Go to linked element', disabled: !one || !linked?.startsWith('#'), run: () => showElement(linked!.split(':')[1]) },
    { label: `${ui.grid ? 'Hide' : 'Show'} grid and snap`, shortcut: "Ctrl+'", run: () => ui.toggle('grid') },
    { label: `${ui.minimap ? 'Hide' : 'Show'} minimap`, run: () => ui.toggle('minimap') },
    { label: 'Undo', shortcut: 'Ctrl+Z', disabled: !s.history.past.length, run: s.undo },
    { label: 'Redo', shortcut: 'Ctrl+Shift+Z', disabled: !s.history.future.length, run: s.redo },
    { label: 'Select all', shortcut: 'Ctrl+A', run: s.selectAll },
    { label: 'Duplicate', shortcut: 'Ctrl+D', disabled: !some, run: s.duplicate },
    { label: 'Group', shortcut: 'Ctrl+G', disabled: s.selectedIds.length < 2, run: s.group },
    { label: 'Ungroup', shortcut: 'Ctrl+Shift+G', disabled: !some, run: s.ungroup },
    { label: 'Bring to front', shortcut: 'Ctrl+Shift+]', disabled: !some, run: () => s.layer('front') },
    { label: 'Send to back', shortcut: 'Ctrl+Shift+[', disabled: !some, run: () => s.layer('back') },
    { label: 'Delete selection', shortcut: 'Del', disabled: !some, run: s.deleteSelected },
    { label: 'Reset zoom', run: () => setZoom(1) },
    ...BACKGROUNDS.map((b) => ({ label: `Canvas background: ${b.label}`, run: () => s.setBackground(b.value) })),
    ...(['light', 'dark', 'system'] as const).map((theme) => ({
      label: `Theme: ${theme}`,
      run: () => useTheme.getState().setPreference(theme),
    })),
    { label: 'Reset the canvas', run: () => ui.openDialog('reset') },
  ]
}
