import { t } from '../i18n'
import type { ReactNode } from 'react'

interface Props {
  icon: ReactNode
  label: string
  shortcut?: string
  /** Given for toggle tools; left out for one-shot actions. */
  pressed?: boolean
  /** The tool stays selected after use. */
  locked?: boolean
  disabled?: boolean
  onClick?: () => void
}

export function ToolButton({ icon, label, shortcut, pressed, locked, disabled, onClick }: Props) {
  const name = shortcut ? `${t(label)} (${shortcut})` : t(label)
  return (
    <button
      type="button"
      className="tool-button"
      aria-label={locked ? `${name}, locked` : name}
      aria-pressed={pressed}
      data-tooltip={name}
      disabled={disabled}
      onClick={onClick}
      // A mouse click leaves focus on the canvas, so Space keeps meaning "pan"
      onMouseDown={(event) => event.preventDefault()}
    >
      {icon}
      {locked && <span className="tool-button-lock" aria-hidden="true" />}
    </button>
  )
}
