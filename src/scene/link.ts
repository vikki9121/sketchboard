const ELEMENT = '#element:'

export const elementLink = (id: string) => ELEMENT + id

export const linkedElement = (link: string) => (link.startsWith(ELEMENT) ? link.slice(ELEMENT.length) : null)

/**
 * The link as it may be stored and followed, or null. Only web and mail addresses
 * pass: an opened file must not be able to run a script through a link.
 */
export function safeLink(value: string): string | null {
  const text = value.trim()
  if (!text) return null
  if (linkedElement(text) !== null) return /^#element:[\w-]+$/.test(text) ? text : null
  // "example.com/page" means a web address
  const address = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : /^[^\s/]+\.[^\s]+$/.test(text) ? `https://${text}` : null
  if (!address) return null
  try {
    const url = new URL(address)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}
