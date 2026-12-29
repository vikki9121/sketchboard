/** Hides the drawing inside an exported picture, so that the picture can be opened again. */

const KEYWORD = 'sketchboard'

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** Adds an uncompressed iTXt chunk, which holds UTF-8, just before the closing IEND chunk. */
export function addPngText(png: Uint8Array, text: string): Uint8Array<ArrayBuffer> {
  // keyword, then: end of keyword, no compression, method, empty language, empty translated keyword
  const data = encoder.encode(`iTXt${KEYWORD}\0\0\0\0\0${text}`)
  const chunk = new Uint8Array(data.length + 8)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length - 4)
  chunk.set(data, 4)
  view.setUint32(data.length + 4, crc32(data))

  const end = png.length - 12
  const out = new Uint8Array(png.length + chunk.length)
  out.set(png.subarray(0, end))
  out.set(chunk, end)
  out.set(png.subarray(end), end + chunk.length)
  return out
}

export function readPngText(png: Uint8Array): string | null {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const prefix = `${KEYWORD}\0\0\0\0\0`
  for (let at = 8; at + 12 <= png.length; ) {
    const length = view.getUint32(at)
    if (decoder.decode(png.subarray(at + 4, at + 8)) === 'iTXt') {
      const data = decoder.decode(png.subarray(at + 8, at + 8 + length))
      if (data.startsWith(prefix)) return data.slice(prefix.length)
    }
    at += length + 12
  }
  return null
}

const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

export { toBase64 }

export const svgMetadata = (text: string) => `<metadata id="${KEYWORD}">${toBase64(encoder.encode(text))}</metadata>`

export function readSvgText(svg: string): string | null {
  const found = new RegExp(`<metadata id="${KEYWORD}">([A-Za-z0-9+/=]*)</metadata>`).exec(svg)
  if (!found) return null
  return decoder.decode(Uint8Array.from(atob(found[1]), (c) => c.charCodeAt(0)))
}
