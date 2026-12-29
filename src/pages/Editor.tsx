import { Hand, Menu as MenuIcon, Minus, Monitor, Moon, MousePointer2, Plus, Square, Sun, SunMoon, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { CanvasView } from '../canvas/CanvasView'
import { zoomAt } from '../canvas/view'
import { startAutosave } from '../persist/autosave'
import { useEditor } from '../store/editor'
import { useTheme, type ThemePreference } from '../store/theme'
import { Button } from '../ui/Button'
import { Menu } from '../ui/Menu'
import { ToolButton } from '../ui/ToolButton'
import { Toolbar, ToolbarDivider } from '../ui/Toolbar'

const THEMES: { value: ThemePreference; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun size={16} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={16} /> },
  { value: 'system', label: 'System', icon: <Monitor size={16} /> },
]

function setZoom(zoom: number) {
  const { view, setView } = useEditor.getState()
  setView(zoomAt(view, { x: window.innerWidth / 2, y: window.innerHeight / 2 }, zoom))
}

export function Editor() {
  const tool = useEditor((s) => s.tool)
  const setTool = useEditor((s) => s.setTool)
  const selectedId = useEditor((s) => s.selectedId)
  const deleteSelected = useEditor((s) => s.deleteSelected)
  const zoom = useEditor((s) => s.view.zoom)
  const saveState = useEditor((s) => s.saveState)
  const isEmpty = useEditor((s) => s.hydrated && !s.elements.some((el) => !el.isDeleted))
  const { preference, setPreference } = useTheme()

  useEffect(() => startAutosave(), [])

  return (
    <main className="editor" data-save-state={saveState}>
      <div className="top-left">
        <Menu
          label="Main menu"
          icon={<MenuIcon size={20} />}
          items={[
            {
              label: 'Delete selection',
              icon: <Trash2 size={16} />,
              shortcut: 'Del',
              disabled: !selectedId,
              destructive: true,
              onSelect: deleteSelected,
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
          <ToolButton icon={<Hand size={20} />} label="Hand" shortcut="H" pressed={tool === 'hand'} onClick={() => setTool('hand')} />
          <ToolButton icon={<MousePointer2 size={20} />} label="Select" shortcut="V" pressed={tool === 'select'} onClick={() => setTool('select')} />
          <ToolButton icon={<Square size={20} />} label="Rectangle" shortcut="R" pressed={tool === 'rectangle'} onClick={() => setTool('rectangle')} />
          <ToolbarDivider />
          <ToolButton icon={<Trash2 size={20} />} label="Delete" shortcut="Del" disabled={!selectedId} onClick={deleteSelected} />
        </Toolbar>
      </div>

      <CanvasView />

      {isEmpty && (
        <div className="welcome">
          <h1>Sketchboard</h1>
          <p>
            Your drawings are kept in this browser only.
            <br />
            Pick the rectangle, then drag to draw a box.
          </p>
        </div>
      )}

      <div className="bottom-left card" role="group" aria-label="Zoom">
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

      {saveState === 'error' && (
        <p className="save-error card" role="alert">
          Not saved: this browser's storage is unavailable.
        </p>
      )}
    </main>
  )
}
