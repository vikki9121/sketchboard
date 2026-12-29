/** Web pages shown on the board. Only https, and never our own origin. */
export function embedLink(value: string, ownOrigin?: string): string | null {
  const text = value.trim()
  if (!text) return null
  let url: URL
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  // A page from our own origin could reach out of its sandbox
  if (url.protocol !== 'https:' || !url.hostname.includes('.') || url.origin === ownOrigin) return null
  return url.href
}

/** The address to put in the frame: video pages only allow their player to be embedded. */
export function playerUrl(link: string): string {
  const url = new URL(link)
  const host = url.hostname.replace(/^(www|m)\./, '')
  const youtube =
    host === 'youtu.be'
      ? url.pathname.slice(1)
      : host === 'youtube.com'
        ? (url.searchParams.get('v') ?? /^\/(?:shorts|live)\/([\w-]+)/.exec(url.pathname)?.[1])
        : null
  if (youtube && /^[\w-]+$/.test(youtube)) return `https://www.youtube-nocookie.com/embed/${youtube}`
  const vimeo = host === 'vimeo.com' && /^\/(\d+)/.exec(url.pathname)
  return vimeo ? `https://player.vimeo.com/video/${vimeo[1]}` : link
}
