import { t } from '../i18n'
import { useId, type InputHTMLAttributes } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  label: string
  value: string
  error?: string
  onChange: (value: string) => void
}

export function TextInput({ label, error, onChange, ...rest }: Props) {
  const id = useId()
  return (
    <div className="text-input">
      <label htmlFor={id}>{t(label)}</label>
      <input
        {...rest}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <p id={`${id}-error`}>{t(error)}</p>}
    </div>
  )
}
