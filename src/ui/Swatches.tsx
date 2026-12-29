import { t } from '../i18n'
import { Pipette } from 'lucide-react'
import { useId } from 'react'
import { cssColour } from '../canvas/colour'

export interface Swatch {
  value: string
  name: string
}

interface Props {
  label: string
  options: Swatch[]
  value: string | undefined
  onChange: (value: string) => void
}

const isCustom = (value: string | undefined): value is string => !!value?.startsWith('#')

/** The colour picker needs a hex value to open on; the current ink is as good as any. */
const fallback = () => getComputedStyle(document.documentElement).getPropertyValue('--ink-1').trim().toLowerCase()

export function Swatches({ label, options, value, onChange }: Props) {
  const name = useId()
  return (
    <fieldset className="field">
      <legend>
        {t(label)}
        {value === undefined && <span aria-label="mixed values"> —</span>}
      </legend>
      <div className="swatches">
        {options.map((option) => (
          <label key={option.value} title={t(option.name)}>
            <input
              type="radio"
              name={name}
              aria-label={t(option.name)}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span
              className={option.value === 'transparent' ? 'swatch swatch-none' : 'swatch'}
              style={option.value === 'transparent' ? undefined : { background: cssColour(option.value) }}
            />
          </label>
        ))}
        <label className="swatch-custom-wrap" title={t('Custom colour')}>
          <input
            type="color"
            className={isCustom(value) ? 'swatch-custom selected' : 'swatch-custom'}
            aria-label={`Custom ${label.toLowerCase()} colour`}
            value={isCustom(value) ? value : fallback()}
            onChange={(event) => onChange(event.target.value)}
          />
          {/* Until a colour is picked, an icon stands in for the input, which would look like a black swatch */}
          {!isCustom(value) && <Pipette size={14} aria-hidden="true" />}
        </label>
      </div>
    </fieldset>
  )
}
