/** A zip file with its entries stored as they are, which is all a .pptx needs. */
const TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff
  for (const byte of bytes) c = TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export function zip(entries: { name: string; data: Uint8Array | string }[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  const directory: Uint8Array[] = []
  let offset = 0

  // Fields are [value, size in bytes], little end first
  const record = (fields: [number, number][], tail: Uint8Array) => {
    const out = new Uint8Array(fields.reduce((sum, [, size]) => sum + size, 0) + tail.length)
    const view = new DataView(out.buffer)
    let at = 0
    for (const [value, size] of fields) {
      if (size === 2) view.setUint16(at, value, true)
      else view.setUint32(at, value, true)
      at += size
    }
    out.set(tail, at)
    return out
  }

  for (const entry of entries) {
    const name = encoder.encode(entry.name)
    const data = typeof entry.data === 'string' ? encoder.encode(entry.data) : entry.data
    const sum = crc32(data)
    // Version, flags, method, time, date (1 January 1980), checksum, sizes, name and extra lengths
    const shared: [number, number][] = [
      [20, 2], [0, 2], [0, 2], [0, 2], [33, 2], [sum, 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2],
    ]
    const local = record([[0x04034b50, 4], ...shared], name)
    directory.push(record([[0x02014b50, 4], [20, 2], ...shared, [0, 2], [0, 2], [0, 2], [0, 4], [offset, 4]], name))
    parts.push(local, data)
    offset += local.length + data.length
  }

  const size = directory.reduce((sum, d) => sum + d.length, 0)
  const end = record(
    [[0x06054b50, 4], [0, 2], [0, 2], [entries.length, 2], [entries.length, 2], [size, 4], [offset, 4], [0, 2]],
    new Uint8Array(),
  )
  const all = [...parts, ...directory, end]
  const out = new Uint8Array(all.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of all) {
    out.set(part, at)
    at += part.length
  }
  return out
}
