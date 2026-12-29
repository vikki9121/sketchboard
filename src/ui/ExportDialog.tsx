import { t } from '../i18n'
import { Copy, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { renderImage, toPdf, toPng, toPptx, toSvg, type ExportInput, type ExportOptions } from '../export/image'
import { defaultName, download, safeName } from '../files'
import { slidesOf } from '../scene/slides'
import { copyable, selectedElements, useEditor } from '../store/editor'
import { useToast } from '../store/toast'
import { useTheme } from '../store/theme'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { SegmentedControl } from './SegmentedControl'
import { TextInput } from './TextInput'
import { Toggle } from './Toggle'

const isDarkNow = () => {
  const { preference } = useTheme.getState()
  return preference === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : preference === 'dark'
}

/** Mounted only while open, so it starts from the current drawing and theme each time. */
export function ExportDialog({ onClose }: { onClose: () => void }) {
  const state = useEditor()
  const selected = selectedElements(state)
  const [format, setFormat] = useState<'png' | 'svg' | 'pdf' | 'pptx'>('png')
  /** PDF and PowerPoint hold pictures of pages: always with a background, never with drawing data. */
  const paged = format === 'pdf' || format === 'pptx'
  const [perFrame, setPerFrame] = useState(true)
  const [name, setName] = useState(defaultName)
  const [scale, setScale] = useState(1)
  const [withBackground, setBackground] = useState(true)
  const [dark, setDark] = useState(isDarkNow)
  const [embed, setEmbed] = useState(false)
  const [onlySelection, setOnlySelection] = useState(false)
  const [preview, setPreview] = useState<string>()
  const show = useToast((s) => s.show)

  const { elements, files, background } = state
  const empty = !elements.some((el) => !el.isDeleted)
  const input: ExportInput = { elements: onlySelection ? copyable(state) : elements, files, background }
  const options: ExportOptions = { scale, withBackground, dark, embed }
  const frames = slidesOf(input.elements).length

  useEffect(() => {
    let stale = false
    renderImage(input, { ...options, scale: 1 }).then((canvas) => !stale && setPreview(canvas.toDataURL()))
    return () => {
      stale = true
    }
    // The drawing cannot change under a modal dialog, so only the options matter
  }, [withBackground, dark, onlySelection])

  const failed = () => show('The picture could not be made. Try a smaller scale.', 'error')

  const save = async () => {
    const blob =
      format === 'png'
        ? await toPng(input, options)
        : format === 'pdf'
          ? await toPdf(input, options, perFrame)
          : format === 'pptx'
            ? await toPptx(input, options, perFrame)
          : new Blob([await toSvg(input, options)], { type: 'image/svg+xml' })
    download(blob, `${safeName(name)}.${format}`)
  }

  const copy = async () => {
    // Handed over as a promise, which Safari needs to keep the click's permission
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(input, options) })])
    show('Copied to the clipboard.', 'success')
  }

  return (
    <Dialog open title="Export image" onClose={onClose}>
      <div className="export">
        <div className="export-preview">
          {preview && !empty ? <img src={preview} alt="Preview of the export" /> : <p>{t('Nothing to export yet.')}</p>}
        </div>
        <div className="export-options">
          <SegmentedControl
            label="Format"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'png', label: 'PNG' },
              { value: 'svg', label: 'SVG' },
              { value: 'pdf', label: 'PDF' },
              { value: 'pptx', label: 'PPTX' },
            ]}
          />
          <TextInput label="File name" value={name} onChange={setName} />
          <SegmentedControl
            label="Scale"
            value={scale}
            onChange={setScale}
            options={[1, 1.25, 2, 3].map((value) => ({ value, label: `${value}x` }))}
          />
          {!paged && <Toggle label="Background" checked={withBackground} onChange={setBackground} />}
          <Toggle label="Dark mode" checked={dark} onChange={setDark} />
          {!paged && <Toggle label="Include drawing data" checked={embed} onChange={setEmbed} />}
          {paged && frames > 0 && <Toggle label="One page per frame" checked={perFrame} onChange={setPerFrame} />}
          {selected.length > 0 && <Toggle label="Only the selection" checked={onlySelection} onChange={setOnlySelection} />}
          <div className="export-actions">
            <Button variant="primary" disabled={empty} onClick={() => save().catch(failed)}>
              <Download size={16} />
              Download {format.toUpperCase()}
            </Button>
            {!paged && (
              <Button disabled={empty} onClick={() => copy().catch(() => show('This browser would not copy the picture.', 'error'))}>
                <Copy size={16} />
                {t('Copy')}
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
