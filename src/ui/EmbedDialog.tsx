import { t } from '../i18n'
import { useState, type FormEvent } from 'react'
import { embedLink } from '../scene/embed'
import { createElement } from '../scene/scene'
import { useEditor } from '../store/editor'
import { useUi } from '../store/ui'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TextInput } from './TextInput'

const WIDTH = 560
const HEIGHT = 315

/** Mounted only while open. */
export function EmbedDialog({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const link = embedLink(value, location.origin)
    if (!link) return setError('Use an https web address.')
    const { view, add } = useEditor.getState()
    const x = window.innerWidth / 2 / view.zoom - view.scrollX - WIDTH / 2
    const y = window.innerHeight / 2 / view.zoom - view.scrollY - HEIGHT / 2
    const element = createElement('embed', { x, y }, { x: x + WIDTH, y: y + HEIGHT }, { link, roughness: 0, strokeWidth: 1 })
    add(element)
    // The person just typed this address, so it loads straight away
    useUi.setState((s) => ({ loadedEmbeds: [...s.loadedEmbeds, element.id] }))
    onClose()
  }

  return (
    <Dialog open title="Embed a web page" onClose={onClose}>
      <form className="link-form" onSubmit={submit} noValidate>
        <TextInput
          label="Web page or video address"
          placeholder="https://www.youtube.com/watch?v=…"
          data-autofocus
          value={value}
          error={error}
          onChange={(next) => {
            setValue(next)
            setError('')
          }}
        />
        <p className="dialog-note">{t('Many sites refuse to be shown inside another page, and stay blank.')}</p>
        <div className="dialog-actions">
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="primary" type="submit">
            {t('Embed')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
