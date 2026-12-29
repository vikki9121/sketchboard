import { PAPER, resolveColour, TINT, type Palette } from '../scene/colour'

/** For DOM styles, where the theme can be left to CSS. */
export function cssColour(value: string): string {
  if (value === 'bg' || value === 'surface') return `var(--color-${value})`
  const match = /^(ink|tint|paper)-([1-6])$/.exec(value)
  if (!match) return value
  const ink = `var(--ink-${match[2]})`
  return match[1] === 'ink' ? ink : `color-mix(in srgb, ${ink} ${match[1] === 'tint' ? TINT : PAPER}%, var(--color-bg))`
}

/** Canvas cannot use var(), so the current theme is read off the page. */
export function screenPalette(): Palette {
  const styles = getComputedStyle(document.documentElement)
  const read = (name: string) => styles.getPropertyValue(name).trim()
  return {
    bg: read('--color-bg'),
    surface: read('--color-surface'),
    accent: read('--color-accent'),
    inks: [1, 2, 3, 4, 5, 6].map((i) => read(`--ink-${i}`)),
  }
}

export type ColourOf = (value: string) => string | undefined

export const colourOf = (palette: Palette): ColourOf => (value) =>
  value === 'transparent' ? undefined : resolveColour(value, palette)
