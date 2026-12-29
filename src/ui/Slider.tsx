import { t } from '../i18n'
interface Props {
  label: string
  value: number | undefined
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  onChange: (value: number) => void
}

export function Slider({ label, value, min = 0, max = 100, step = 10, disabled, onChange }: Props) {
  return (
    <label className="field slider">
      <span className="slider-label">
        {t(label)}
        <output>{value ?? '—'}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={value ?? max}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}
