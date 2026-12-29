import { useState, type FormEvent } from 'react'
import { unionBounds } from '../scene/geometry'
import { fromMermaid } from '../scene/mermaid'
import { useEditor } from '../store/editor'
import { useToast } from '../store/toast'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { t } from '../i18n'

const EXAMPLE = `flowchart TD
  A[Start] --> B{Works?}
  B -->|yes| C((Done))
  B -->|no| D[Fix it] --> B`

/** Mounted only while open. */
export function MermaidDialog({ onClose }: { onClose: () => void }) {
  const [source, setSource] = useState('')
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const chart = fromMermaid(source)
    if (!chart) return setError('Start with “flowchart TD” or “graph LR”. Only flowcharts are read.')
    const { view, insert } = useEditor.getState()
    const box = unionBounds(chart.elements)
    insert(chart.elements, {
      x: window.innerWidth / 2 / view.zoom - view.scrollX - box.x - box.width / 2,
      y: window.innerHeight / 2 / view.zoom - view.scrollY - box.y - box.height / 2,
    })
    if (chart.skipped) useToast.getState().show(`${chart.skipped} line(s) were not understood and were left out.`, 'info')
    onClose()
  }

  return (
    <Dialog open title="Import Mermaid diagram" onClose={onClose}>
      <form className="link-form" onSubmit={submit}>
        <textarea
          className="search code"
          data-autofocus
          aria-label={t('Mermaid flowchart')}
          aria-invalid={error ? true : undefined}
          rows={9}
          placeholder={EXAMPLE}
          value={source}
          onChange={(event) => {
            setSource(event.target.value)
            setError('')
          }}
        />
        {error && <p role="alert">{t(error)}</p>}
        <div className="dialog-actions">
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="primary" type="submit" disabled={!source.trim()}>
            {t('Import')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
