/** Breaks text into lines no wider than `maxWidth`, splitting a word only if it cannot fit on its own. */
export function wrapText(text: string, maxWidth: number, width: (line: string) => number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = []
    let line = ''
    for (const word of paragraph.split(' ')) {
      const joined = line ? `${line} ${word}` : word
      if (width(joined) <= maxWidth) {
        line = joined
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const char of word) {
        if (line && width(line + char) > maxWidth) {
          lines.push(line)
          line = ''
        }
        line += char
      }
    }
    return [...lines, line]
  })
}
