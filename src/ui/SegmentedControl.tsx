import { useId, type ReactNode } from 'react'

export interface Segment<T> {
  value: T
  label: string
  /** Shown instead of the label, which still names the choice. */
  icon?: ReactNode
}

interface Props<T> {
  label: string
  options: Segment<T>[]
  /** Undefined when the selection has mixed values. */
  value: T | undefined
  onChange: (value: T) => void
}

/** Native radios, so arrow keys and screen readers work without extra code. */
export function SegmentedControl<T extends string | number | boolean>({ label, options, value, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className="field">
      <legend>
        {label}
        {value === undefined && <span aria-label="mixed values"> —</span>}
      </legend>
      <div className="segmented">
        {options.map((option) => (
          <label key={String(option.value)} title={option.label}>
            <input type="radio" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
            <span>{option.icon ?? option.label}</span>
            {option.icon && <span className="visually-hidden">{option.label}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
