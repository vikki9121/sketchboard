import { Hand, Menu as MenuIcon, MousePointer2, Square, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTheme, type ThemePreference } from '../store/theme'
import { useToast } from '../store/toast'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { Menu } from '../ui/Menu'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Slider } from '../ui/Slider'
import { Swatches } from '../ui/Swatches'
import { TextInput } from '../ui/TextInput'
import { Toasts } from '../ui/Toasts'
import { Toggle } from '../ui/Toggle'
import { ToolButton } from '../ui/ToolButton'
import { Toolbar, ToolbarDivider } from '../ui/Toolbar'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <div className="design-row">{children}</div>
    </section>
  )
}

export function Design() {
  const { preference, setPreference } = useTheme()
  const [tool, setTool] = useState('select')
  const [on, setOn] = useState(true)
  const [open, setOpen] = useState(false)
  const [ink, setInk] = useState('ink-1')
  const [width, setWidth] = useState(2)
  const [opacity, setOpacity] = useState(100)
  const [name, setName] = useState('my sketch')
  const show = useToast((s) => s.show)
  const [last, setLast] = useState('nothing yet')

  return (
    <main className="design">
      <header>
        <h1>Components</h1>
        <a href={import.meta.env.BASE_URL}>Back to the board</a>
      </header>

      <Section title="Theme">
        {(['light', 'dark', 'system'] as ThemePreference[]).map((value) => (
          <Button key={value} variant={preference === value ? 'primary' : 'secondary'} aria-pressed={preference === value} onClick={() => setPreference(value)}>
            {value}
          </Button>
        ))}
      </Section>

      <Section title="ToolButton">
        <ToolButton icon={<Square size={20} />} label="Default" />
        <ToolButton icon={<Square size={20} />} label="Selected" pressed />
        <ToolButton icon={<Square size={20} />} label="Locked tool" pressed locked />
        <ToolButton icon={<Square size={20} />} label="Disabled" disabled />
      </Section>

      <Section title="Toolbar">
        <Toolbar label="Example tools">
          <ToolButton icon={<Hand size={20} />} label="Hand" shortcut="H" pressed={tool === 'hand'} onClick={() => setTool('hand')} />
          <ToolButton icon={<MousePointer2 size={20} />} label="Select" shortcut="V" pressed={tool === 'select'} onClick={() => setTool('select')} />
          <ToolButton icon={<Square size={20} />} label="Rectangle" shortcut="R" pressed={tool === 'rectangle'} onClick={() => setTool('rectangle')} />
          <ToolbarDivider />
          <ToolButton icon={<Trash2 size={20} />} label="Delete" onClick={() => setLast('Delete')} />
        </Toolbar>
      </Section>

      {(['primary', 'secondary', 'ghost', 'danger'] as const).map((variant) => (
        <Section key={variant} title={`Button: ${variant}`}>
          <Button variant={variant} size="sm">Small</Button>
          <Button variant={variant}>Medium</Button>
          <Button variant={variant} size="lg">Large</Button>
          <Button variant={variant} disabled>Disabled</Button>
          <Button variant={variant} loading>Loading</Button>
        </Section>
      ))}

      <Section title="Toggle">
        <Toggle label="Background" checked={on} onChange={setOn} />
        <Toggle label="Off" checked={false} onChange={() => {}} />
        <Toggle label="Disabled" checked disabled onChange={() => {}} />
      </Section>

      <Section title="Swatch, SegmentedControl, Slider">
        <div className="card design-panel">
          <Swatches
            label="Stroke"
            value={ink}
            onChange={setInk}
            options={[
              { value: 'transparent', name: 'None' },
              { value: 'ink-1', name: 'Default' },
              { value: 'ink-4', name: 'Blue' },
              { value: 'tint-2', name: 'Orange tint' },
            ]}
          />
          <SegmentedControl
            label="Stroke width"
            value={width}
            onChange={setWidth}
            options={[
              { value: 1, label: 'Thin' },
              { value: 2, label: 'Medium' },
              { value: 4, label: 'Bold' },
            ]}
          />
          <Slider label="Opacity" value={opacity} onChange={setOpacity} />
        </div>
      </Section>

      <Section title="TextInput">
        <TextInput label="File name" value={name} onChange={setName} />
        <TextInput label="With an error" value="" error="Give the file a name." onChange={() => {}} />
        <TextInput label="Disabled" value="locked" disabled onChange={() => {}} />
      </Section>

      <Section title="Toast">
        {(['info', 'success', 'error'] as const).map((kind) => (
          <Button key={kind} onClick={() => show(`This is an ${kind} message.`, kind)}>{kind}</Button>
        ))}
        <Toasts />
      </Section>

      <Section title="Dialog">
        <Button onClick={() => setOpen(true)}>Open dialog</Button>
        <Dialog open={open} title="Example dialog" onClose={() => setOpen(false)}>
          <p>Esc, the close button or a click outside closes this.</p>
          <div className="design-row">
            <Button variant="primary" onClick={() => setOpen(false)}>Done</Button>
            <Button onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </Dialog>
      </Section>

      <Section title="Menu">
        <Menu
          label="Example menu"
          icon={<MenuIcon size={20} />}
          items={[
            { label: 'Select all', icon: <MousePointer2 size={16} />, shortcut: 'Ctrl+A', onSelect: () => setLast('Select all') },
            { label: 'Paste', shortcut: 'Ctrl+V', disabled: true },
            { label: 'More', items: [{ label: 'Nested item', onSelect: () => setLast('Nested item') }] },
            { label: 'Reset canvas', icon: <Trash2 size={16} />, destructive: true, onSelect: () => setLast('Reset canvas') },
          ]}
        />
        <span>Last chosen: {last}</span>
      </Section>
    </main>
  )
}
