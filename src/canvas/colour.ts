/** How much of the ink goes into a background tint. */
const TINT = 30

const token = (value: string) => /^(ink|tint)-([1-6])$/.exec(value)

/** For DOM styles. */
export function cssColour(value: string): string {
  const match = token(value)
  if (!match) return value
  const ink = `var(--ink-${match[2]})`
  return match[1] === 'ink' ? ink : `color-mix(in srgb, ${ink} ${TINT}%, var(--color-bg))`
}

function mix(a: string, b: string, percent: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const parts = [0, 1, 2].map((i) => Math.round((channel(a, i) * percent + channel(b, i) * (100 - percent)) / 100))
  return `rgb(${parts.join(',')})`
}

/** Canvas cannot use var(), so token names are resolved against the current theme. */
export function colourReader() {
  const styles = getComputedStyle(document.documentElement)
  const read = (name: string) => styles.getPropertyValue(name).trim()
  return (value: string): string | undefined => {
    if (value === 'transparent') return undefined
    if (value === 'accent') return read('--color-accent')
    const match = token(value)
    if (!match) return value
    const ink = read(`--ink-${match[2]}`)
    return match[1] === 'ink' ? ink : mix(ink, read('--color-bg'), TINT)
  }
}
