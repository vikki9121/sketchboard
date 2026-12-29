import {
  ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, BookPlus, Copy, ExternalLink, Group, Link, Link2, Trash2,
  Ungroup,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { Element, ElementType, FillStyle } from '../scene/types'
import { isDrawingTool, selectedElements, styleFor, useEditor, type Style } from '../store/editor'
import { followLink } from '../canvas/navigate'
import { copyElementLink, editLink, present } from '../commands'
import { Button } from './Button'
import { updateElements } from '../scene/scene'
import { addSelectionToLibrary } from '../store/library'
import { SegmentedControl } from './SegmentedControl'
import { Slider } from './Slider'
import { Swatches, type Swatch } from './Swatches'
import { TextInput } from './TextInput'
import { Toggle } from './Toggle'
import { useUi } from '../store/ui'
import { t } from '../i18n'

const HUES = ['Default', 'Orange', 'Green', 'Blue', 'Purple', 'Red']
const STROKES: Swatch[] = HUES.map((name, i) => ({ value: `ink-${i + 1}`, name }))
const BACKGROUNDS: Swatch[] = [
  { value: 'transparent', name: 'None' },
  // The first ink is neutral, and a grey wash is not worth a swatch
  ...HUES.slice(1).map((name, i) => ({ value: `tint-${i + 2}`, name })),
]

const SHAPES: ElementType[] = ['rectangle', 'diamond', 'ellipse']
const FILLED: ElementType[] = [...SHAPES, 'sticky']
const OUTLINED: ElementType[] = [...SHAPES, 'line', 'arrow']

function Action({ label, icon, onClick }: { label: string; icon: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="tool-button" aria-label={t(label)} title={t(label)} onClick={onClick}>
      {icon}
    </button>
  )
}

export function PropertiesPanel() {
  const state = useEditor()
  const { tool, defaults, setStyle } = state
  const selected = selectedElements(state)
  const { shapes, toggle } = useUi()
  if (!selected.length && tool === 'bucket') {
    return (
      <aside className="panel card" aria-label={t('Properties')}>
        <Swatches label="Fill colour" options={BACKGROUNDS.slice(1)} value={state.defaults.fill} onChange={(fill) => setStyle({ fill })} />
      </aside>
    )
  }
  if (!selected.length && !isDrawingTool(tool)) return null

  // With nothing selected the panel shows what the next element will look like
  const subjects: Partial<Element>[] = selected.length
    ? selected
    : isDrawingTool(tool)
      ? [{ ...styleFor(tool, defaults), type: tool }]
      : []
  const has = (types: ElementType[]) => subjects.some((el) => types.includes(el.type!))

  /** The value shared by every subject of these types, or undefined if they differ. */
  const common = <K extends keyof Style>(key: K, types?: ElementType[]) => {
    const values = subjects
      .filter((el) => !types || types.includes(el.type!))
      .map((el) => el[key] ?? (key === 'rounded' ? false : undefined))
    return values.every((v) => v === values[0]) ? (values[0] as Style[K] | undefined) : undefined
  }

  const single = selected.length === 1 ? selected[0] : null

  const rename = (text: string) =>
    state.apply((elements) => updateElements(elements, [single!.id], () => ({ text })), `name:${single!.id}`)

  return (
    <aside className="panel card" aria-label={t('Properties')}>
      {single?.type === 'frame' && (
        <div className="field">
          <TextInput label="Frame name" value={single.text ?? ''} onChange={rename} />
          <Button size="sm" onClick={present}>
            {t('Present from here')}
          </Button>
        </div>
      )}
      <Swatches label="Stroke" options={STROKES} value={common('stroke')} onChange={(stroke) => setStyle({ stroke })} />
      {has(FILLED) && (
        <Swatches label="Background" options={BACKGROUNDS} value={common('fill', FILLED)} onChange={(fill) => setStyle({ fill })} />
      )}
      {has(SHAPES) && common('fill', SHAPES) !== 'transparent' && (
        <SegmentedControl<FillStyle>
          label="Fill style"
          value={common('fillStyle', SHAPES)}
          onChange={(fillStyle) => setStyle({ fillStyle })}
          options={[
            { value: 'hachure', label: 'Hatch' },
            { value: 'cross-hatch', label: 'Cross' },
            { value: 'solid', label: 'Solid' },
          ]}
        />
      )}
      {has([...OUTLINED, 'freedraw']) && (
        <SegmentedControl
          label="Stroke width"
          value={common('strokeWidth', [...OUTLINED, 'freedraw'])}
          onChange={(strokeWidth) => setStyle({ strokeWidth })}
          options={[
            { value: 1, label: 'Thin' },
            { value: 2, label: 'Medium' },
            { value: 4, label: 'Bold' },
          ]}
        />
      )}
      {has(OUTLINED) && (
        <SegmentedControl
          label="Roughness"
          value={common('roughness', OUTLINED)}
          onChange={(roughness) => setStyle({ roughness })}
          options={[
            { value: 0, label: 'Clean' },
            { value: 1, label: 'Sketchy' },
            { value: 2, label: 'Wild' },
          ]}
        />
      )}
      {has(['rectangle', 'diamond']) && (
        <SegmentedControl
          label="Corners"
          value={common('rounded', ['rectangle', 'diamond'])}
          onChange={(rounded) => setStyle({ rounded })}
          options={[
            { value: false, label: 'Sharp' },
            { value: true, label: 'Round' },
          ]}
        />
      )}
      {!selected.length && tool === 'freedraw' && <Toggle label="Draw to shape" checked={shapes} onChange={() => toggle('shapes')} />}
      <Slider label="Opacity" value={common('opacity')} onChange={(opacity) => setStyle({ opacity })} />

      {selected.length > 0 && (
        <>
          <div className="field" role="group" aria-label={t('Layer order')}>
            <span>{t('Layer order')}</span>
            <div className="actions">
              <Action label="Send to back" icon={<ArrowDownToLine size={18} />} onClick={() => state.layer('back')} />
              <Action label="Send backward" icon={<ArrowDown size={18} />} onClick={() => state.layer('backward')} />
              <Action label="Bring forward" icon={<ArrowUp size={18} />} onClick={() => state.layer('forward')} />
              <Action label="Bring to front" icon={<ArrowUpToLine size={18} />} onClick={() => state.layer('front')} />
            </div>
          </div>
          <div className="field" role="group" aria-label={t('Actions')}>
            <span>{t('Actions')}</span>
            <div className="actions">
              <Action label="Duplicate" icon={<Copy size={18} />} onClick={state.duplicate} />
              <Action label="Delete" icon={<Trash2 size={18} />} onClick={state.deleteSelected} />
              <Action label="Add to library" icon={<BookPlus size={18} />} onClick={addSelectionToLibrary} />
              {single && <Action label="Add or edit link" icon={<Link size={18} />} onClick={editLink} />}
              {single && <Action label="Copy link to element" icon={<Link2 size={18} />} onClick={copyElementLink} />}
              {single?.link && <Action label="Open link" icon={<ExternalLink size={18} />} onClick={() => followLink(single.link!)} />}
              {selected.length > 1 && <Action label="Group" icon={<Group size={18} />} onClick={state.group} />}
              {selected.some((el) => el.groupIds.length) && (
                <Action label="Ungroup" icon={<Ungroup size={18} />} onClick={state.ungroup} />
              )}
            </div>
          </div>
        </>
      )}
    </aside>
  )
}
