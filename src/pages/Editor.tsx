import {
  Command, Copy, Globe, Languages, Play, Shapes, Wand2, Workflow, Download, FolderOpen, Group, ImagePlus, Lock, LockOpen, Menu as MenuIcon, Minus, Monitor, Moon,
  PaintBucket, PanelRight, PencilRuler, Plus, Redo2, RotateCcw, Save, Search, Sun, SunMoon, Trash2, Undo2, Ungroup, View,
} from 'lucide-react'
import { useEffect, type DragEvent, type ReactNode } from 'react'
import { CanvasView } from '../canvas/CanvasView'
import { cssColour } from '../canvas/colour'
import { insertImages } from '../canvas/images'
import { TextEditor } from '../canvas/TextEditor'
import { screenToWorld } from '../canvas/view'
import { isDrawingFile, openDrawing, pickDrawing, pickImages, saveDrawing } from '../files'
import { startAutosave } from '../persist/autosave'
import { BACKGROUNDS, editLink, openExport, openFind, openPalette, present, setZoom } from '../commands'
import { useEditor } from '../store/editor'
import { insertItem } from '../store/library'
import { useUi } from '../store/ui'
import { TOOLS } from '../tools'
import { useTheme, type ThemePreference } from '../store/theme'
import { Button } from '../ui/Button'
import { CommandPalette } from '../ui/CommandPalette'
import { Dialog } from '../ui/Dialog'
import { ExportDialog } from '../ui/ExportDialog'
import { LinkDialog } from '../ui/LinkDialog'
import { Menu } from '../ui/Menu'
import { EmbedLayer } from '../canvas/EmbedLayer'
import { Laser } from '../canvas/Laser'
import { t } from '../i18n'
import { EmbedDialog } from '../ui/EmbedDialog'
import { MermaidDialog } from '../ui/MermaidDialog'
import { Minimap } from '../canvas/Minimap'
import { Presentation } from '../ui/Presentation'
import { PropertiesPanel } from '../ui/PropertiesPanel'
import { LIBRARY_DRAG, Sidebar } from '../ui/Sidebar'
import { Toasts } from '../ui/Toasts'
import { ToolButton } from '../ui/ToolButton'
import { Toolbar, ToolbarDivider } from '../ui/Toolbar'

const THEMES: { value: ThemePreference; label: string; icon: ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun size={16} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={16} /> },
  { value: 'system', label: 'System', icon: <Monitor size={16} /> },
]

function onDrop(event: DragEvent) {
  event.preventDefault()
  const at = () => screenToWorld({ x: event.clientX, y: event.clientY }, useEditor.getState().view)
  const item = event.dataTransfer.getData(LIBRARY_DRAG)
  if (item) return insertItem(item, at())
  const files = [...event.dataTransfer.files]
  const drawing = files.find(isDrawingFile)
  if (drawing) openDrawing(drawing)
  else insertImages(files, at())
}

export function Editor() {
  const state = useEditor()
  const { tool, locked, selectedIds, saveState } = state
  const zoom = state.view.zoom
  const isEmpty = state.hydrated && !state.elements.some((el) => !el.isDeleted)
  const canUndo = state.history.past.length > 0
  const canRedo = state.history.future.length > 0
  const some = selectedIds.length > 0
  const { preference, setPreference } = useTheme()

  const { language, setLanguage, shapes, dialog, openDialog, grid, minimap, sidebar, openSidebar, toggle } = useUi()
  const close = () => openDialog(null)

  useEffect(() => startAutosave(), [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || (event.target as HTMLElement).closest('dialog')) return
      const key = event.key.toLowerCase()
      const shortcuts: Record<string, () => void> = event.shiftKey
        ? { e: openExport }
        : { s: saveDrawing, o: pickDrawing, f: openFind, k: editLink, '/': openPalette, "'": () => useUi.getState().toggle('grid') }
      const run = shortcuts[key]
      if (!run) return
      event.preventDefault()
      run()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <main
      className="editor"
      data-save-state={saveState}
      style={{ background: cssColour(state.background) }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <div className="top-left">
        <Menu
          label="Main menu"
          icon={<MenuIcon size={20} />}
          items={[
            { label: 'Open', icon: <FolderOpen size={16} />, shortcut: 'Ctrl+O', onSelect: pickDrawing },
            { label: 'Save to file', icon: <Save size={16} />, shortcut: 'Ctrl+S', onSelect: saveDrawing },
            { label: 'Export image', icon: <Download size={16} />, shortcut: 'Ctrl+Shift+E', onSelect: openExport },
            { label: 'Insert image', icon: <ImagePlus size={16} />, shortcut: 'I', onSelect: pickImages },
            {
              label: 'More tools',
              icon: <Shapes size={16} />,
              items: [
                { label: 'Import Mermaid diagram', icon: <Workflow size={16} />, onSelect: () => openDialog('mermaid') },
                { label: 'Embed a web page', icon: <Globe size={16} />, onSelect: () => openDialog('embed') },
                { label: 'Laser pointer', icon: <Wand2 size={16} />, shortcut: 'K', onSelect: () => state.setTool('laser') },
              ],
            },
            { label: 'Present frames', icon: <Play size={16} />, onSelect: present },
            { label: 'Command palette', icon: <Command size={16} />, shortcut: 'Ctrl+/', onSelect: openPalette },
            { label: 'Find on canvas', icon: <Search size={16} />, shortcut: 'Ctrl+F', onSelect: openFind },
            {
              label: 'Edit',
              icon: <PencilRuler size={16} />,
              items: [
                { label: 'Undo', icon: <Undo2 size={16} />, disabled: !canUndo, onSelect: state.undo },
                { label: 'Redo', icon: <Redo2 size={16} />, disabled: !canRedo, onSelect: state.redo },
                { label: 'Select all', disabled: isEmpty, onSelect: state.selectAll },
                { label: 'Duplicate', icon: <Copy size={16} />, disabled: !some, onSelect: state.duplicate },
                { label: 'Group', icon: <Group size={16} />, disabled: selectedIds.length < 2, onSelect: state.group },
                { label: 'Ungroup', icon: <Ungroup size={16} />, disabled: !some, onSelect: state.ungroup },
                { label: 'Delete selection', icon: <Trash2 size={16} />, disabled: !some, destructive: true, onSelect: state.deleteSelected },
              ],
            },
            {
              label: 'View',
              icon: <View size={16} />,
              items: [
                { label: 'Grid and snap', checkbox: true, checked: grid, onSelect: () => toggle('grid') },
                { label: 'Draw to shape', checkbox: true, checked: shapes, onSelect: () => toggle('shapes') },
                { label: 'Minimap', checkbox: true, checked: minimap, onSelect: () => toggle('minimap') },
                { label: 'Reset zoom', onSelect: () => setZoom(1) },
              ],
            },
            {
              label: 'Canvas background',
              icon: <PaintBucket size={16} />,
              items: BACKGROUNDS.map(({ value, label }) => ({
                label,
                checked: state.background === value,
                onSelect: () => state.setBackground(value),
              })),
            },
            {
              label: 'Theme',
              icon: <SunMoon size={16} />,
              items: THEMES.map((theme) => ({
                label: theme.label,
                icon: theme.icon,
                checked: preference === theme.value,
                onSelect: () => setPreference(theme.value),
              })),
            },
            { label: 'Reset the canvas', icon: <RotateCcw size={16} />, destructive: true, onSelect: () => openDialog('reset') },
            {
              label: 'Language',
              icon: <Languages size={16} />,
              items: [
                { label: 'English', checked: language === 'en', onSelect: () => setLanguage('en') },
                { label: 'தமிழ்', checked: language === 'ta', onSelect: () => setLanguage('ta') },
              ],
            },
          ]}
        />
        <button
          type="button"
          className="tool-button card"
          aria-label={t('Open a file')}
          data-tooltip={`${t('Open a file')} (Ctrl+O)`}
          onClick={pickDrawing}
        >
          <FolderOpen size={20} />
        </button>
      </div>

      <div className="top-right">
        <button
          type="button"
          className="tool-button card"
          aria-label="Library and find"
          aria-expanded={!!sidebar}
          onClick={() => openSidebar(sidebar ? null : 'library')}
        >
          <PanelRight size={20} />
        </button>
      </div>

      <div className="top-centre">
        <Toolbar label="Tools">
          <ToolButton
            icon={locked ? <Lock size={20} /> : <LockOpen size={20} />}
            label="Keep tool active"
            shortcut="Q"
            pressed={locked}
            onClick={state.toggleLock}
          />
          <ToolbarDivider />
          {TOOLS.map((item) => (
            <ToolButton
              key={item.tool}
              icon={item.icon}
              label={item.label}
              shortcut={item.key}
              pressed={tool === item.tool}
              locked={locked && tool === item.tool && item.tool !== 'hand' && item.tool !== 'select'}
              onClick={() => state.setTool(item.tool)}
            />
          ))}
          <ToolButton icon={<ImagePlus size={20} />} label="Insert image" shortcut="I" onClick={pickImages} />
        </Toolbar>
      </div>

      <CanvasView />
      <TextEditor />
      <PropertiesPanel />

      {/* Makes way once a tool is picked, so it never sits under the panel or a new shape */}
      {isEmpty && !state.editingId && tool === 'select' && (
        <div className="welcome">
          <h1>Sketchboard</h1>
          <p>
            {t('Your drawings are kept in this browser only.')}
            <br />
            {t('Pick a shape, then drag to draw it.')}
          </p>
        </div>
      )}

      <div className="bottom-left">
        <div className="card control-group" role="group" aria-label="Zoom">
          <Button variant="ghost" size="sm" aria-label="Zoom out" onClick={() => setZoom(zoom / 1.2)}>
            <Minus size={16} />
          </Button>
          <Button variant="ghost" size="sm" aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to 100%`} onClick={() => setZoom(1)}>
            {Math.round(zoom * 100)}%
          </Button>
          <Button variant="ghost" size="sm" aria-label="Zoom in" onClick={() => setZoom(zoom * 1.2)}>
            <Plus size={16} />
          </Button>
        </div>
        <div className="card control-group" role="group" aria-label="History">
          <Button variant="ghost" size="sm" aria-label="Undo" disabled={!canUndo} onClick={state.undo}>
            <Undo2 size={16} />
          </Button>
          <Button variant="ghost" size="sm" aria-label="Redo" disabled={!canRedo} onClick={state.redo}>
            <Redo2 size={16} />
          </Button>
        </div>
      </div>

      <EmbedLayer />
      {tool === 'laser' && <Laser />}
      {minimap && <Minimap />}
      <Sidebar />

      {dialog === 'export' && <ExportDialog onClose={close} />}
      {dialog === 'palette' && <CommandPalette onClose={close} />}
      {dialog === 'present' && <Presentation onClose={close} />}
      {dialog === 'mermaid' && <MermaidDialog onClose={close} />}
      {dialog === 'embed' && <EmbedDialog onClose={close} />}
      {dialog === 'link' && <LinkDialog onClose={close} />}
      {dialog === 'reset' && (
        <Dialog open title="Reset the canvas?" onClose={close}>
          <p>This clears everything on the board and resets its background. Undo brings the drawing back until you close the page.</p>
          <div className="dialog-actions">
            <Button
              variant="danger"
              onClick={() => {
                state.reset()
                close()
              }}
            >
              {t('Reset')}
            </Button>
            <Button onClick={close}>{t('Cancel')}</Button>
          </div>
        </Dialog>
      )}
      <Toasts />

      {saveState === 'error' && (
        <p className="save-error card" role="alert">
          Not saved: this browser's storage is unavailable.
        </p>
      )}
    </main>
  )
}
