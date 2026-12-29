import { t } from '../i18n'
import { useState, type FormEvent } from 'react'
import { safeLink } from '../scene/link'
import { updateElements } from '../scene/scene'
import { selectedElements, useEditor } from '../store/editor'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { TextInput } from './TextInput'

/** Mounted only while open. */
export function LinkDialog({ onClose }: { onClose: () => void }) {
  const [element] = useState(() => selectedElements(useEditor.getState())[0])
  const [value, setValue] = useState(element?.link ?? '')
  const [error, setError] = useState('')

  const store = (link: string | undefined) => {
    useEditor.getState().apply((elements) => updateElements(elements, [element.id], () => ({ link })))
    onClose()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!value.trim()) return store(undefined)
    const link = safeLink(value)
    if (link) store(link)
    else setError('Use a web or mail address, or a copied element link.')
  }

  return (
    <Dialog open title="Link" onClose={onClose}>
      <form className="link-form" onSubmit={submit} noValidate>
        <TextInput
          label="Web address or element link"
          placeholder="https://example.com"
          data-autofocus
          value={value}
          error={error}
          onChange={(next) => {
            setValue(next)
            setError('')
          }}
        />
        <div className="dialog-actions">
          {element?.link && (
            <Button variant="ghost" onClick={() => store(undefined)}>
              {t('Remove link')}
            </Button>
          )}
          <Button onClick={onClose}>{t('Cancel')}</Button>
          <Button variant="primary" type="submit">
            {t('Save')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
