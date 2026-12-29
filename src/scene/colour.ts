import dark from '../../replica/design/tokens.dark.json'
import light from '../../replica/design/tokens.json'

export interface Palette {
  bg: string
  surface: string
  accent: string
  inks: string[]
}

/** How much ink goes into a shape background and into a canvas background. */
export const TINT = 30
export const PAPER = 8

export const palette = (isDark: boolean): Palette => {
  const tokens = isDark ? dark : light
  return { bg: tokens.color.bg, surface: tokens.color.surface, accent: tokens.color.accent, inks: tokens.ink }
}

export function mix(a: string, b: string, percent: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2]
    .map((i) => Math.round((channel(a, i) * percent + channel(b, i) * (100 - percent)) / 100))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`
}

/** A stored colour (token name or CSS colour) as a value that stands on its own. */
export function resolveColour(value: string, p: Palette): string {
  if (value === 'bg') return p.bg
  if (value === 'surface') return p.surface
  if (value === 'accent') return p.accent
  const match = /^(ink|tint|paper)-([1-6])$/.exec(value)
  if (!match) return value
  const ink = p.inks[Number(match[2]) - 1]
  return match[1] === 'ink' ? ink : mix(ink, p.bg, match[1] === 'tint' ? TINT : PAPER)
}
