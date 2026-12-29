import {
  Circle, Copy, Diamond, Eraser, Group, Hand, Lock, LockOpen, Menu as MenuIcon, Minus, Monitor, Moon,
  MousePointer2, MoveUpRight, Pencil, Plus, Redo2, Slash, Square, StickyNote, Sun, SunMoon, Trash2, Type, Undo2,
  Ungroup,
} from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { CanvasView } from '../canvas/CanvasView'
import { TextEditor } from '../canvas/TextEditor'
import { zoomAt } from '../canvas/view'
import { startAutosave } from '../persist/autosave'
import { useEditor, type Tool } from '../store/editor'
import { useTheme, type ThemePreference } from '../store/theme'
import { Button } from '../ui/Button'
import { Menu } from '../ui/Menu'
import { PropertiesPanel } from '../ui/PropertiesPanel'
import { ToolButton } from '../ui/ToolButton'
import { Toolbar, ToolbarDivider } from '../ui/Toolbar'

const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: 'hand', label: 'Hand', key: 'H', icon: <Hand size={20} /> },
  { tool: 'select', label: 'Select', key: 'V', icon: <MousePointer2 size={20} /> },
  { tool: 'rectangle', label: 'Rectangle', key: 'R', icon: <Square size={20} /> },
  { tool: 'diamond', label: 'Diamond', key: 'D', icon: <Diamond size={20} /> },
  { tool: 'ellipse', label: 'Ellipse', key: 'O', icon: <Circle size={20} /> },
  { tool: 'arrow', label: 'Arrow', key: 'A', icon: <MoveUpRight size={20} /> },
  { tool: 'line', label: 'Line', key: 'L', icon: <Slash size={20} /> },
  { tool: 'freedraw', label: 'Draw', key: 'P', icon: <Pencil size={20} /> },
  { tool: 'text', label: 'Text', key: 'T', icon: <Type size={20} /> },
  { tool: 'sticky', label: 'Sticky note', key: 'N', icon: <StickyNote size={20} /> },
  { tool: 'eraser', label: 'Eraser', key: 'E', icon: <Eraser size={20} /> },
]

const THEMES: { value: ThemePreference; label: string; icon: ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun size={16} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={16} /> },
  { value: 'system', label: 'System', icon: <Monitor size={16} /> },
]

function setZoom(zoom: number) {
  const { view, setView } = useEditor.getState()
  setView(zoomAt(view, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, zoom))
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

  useEffect(() => startAutosave(), [])

  return (
    <main className="editor" data-save-state={saveState}>
      <div className="top-left">
        <Menu
          label="Main menu"
          icon={<MenuIcon size={20} />}
          items={[
            { label: 'Undo', icon: <Undo2 size={16} />, shortcut: 'Ctrl+Z', disabled: !canUndo, onSelect: state.undo },
            { label: 'Redo', icon: <Redo2 size={16} />, shortcut: 'Ctrl+Shift+Z', disabled: !canRedo, onSelect: state.redo },
            { label: 'Select all', shortcut: 'Ctrl+A', disabled: isEmpty, onSelect: state.selectAll },
            { label: 'Duplicate', icon: <Copy size={16} />, shortcut: 'Ctrl+D', disabled: !some, onSelect: state.duplicate },
            { label: 'Group', icon: <Group size={16} />, shortcut: 'Ctrl+G', disabled: selectedIds.length < 2, onSelect: state.group },
            { label: 'Ungroup', icon: <Ungroup size={16} />, shortcut: 'Ctrl+Shift+G', disabled: !some, onSelect: state.ungroup },
            {
              label: 'Delete selection',
              icon: <Trash2 size={16} />,
              shortcut: 'Del',
              disabled: !some,
              destructive: true,
              onSelect: state.deleteSelected,
            },
            { label: 'Reset zoom', onSelect: () => setZoom(1) },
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
          ]}
        />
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
            Your drawings are kept in this browser only.
            <br />
            Pick a shape, then drag to draw it.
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

      {saveState === 'error' && (
        <p className="save-error card" role="alert">
          Not saved: this browser's storage is unavailable.
        </p>
      )}
    </main>
  )
}
