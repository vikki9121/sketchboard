/**
 * Library items and the .excalidrawlib file they are kept in. As with .excalidraw files,
 * the fields are not publicly specified, so reading accepts anything that is missing.
 */
import { fromExcalidraw, toExcalidraw } from './excalidraw'
import { unionBounds } from './geometry'
import { cloneElements } from './scene'
import type { Element, Files } from './types'

export interface LibraryItem {
  id: string
  name: string
  created: number
  elements: Element[]
  files: Files
}

/** A copy of the elements with their top left corner at the origin, and the pictures they use. */
export function createItem(name: string, elements: Element[], files: Files): LibraryItem {
  const box = unionBounds(elements)
  const used = new Set(elements.map((el) => el.fileId))
  return {
    id: crypto.randomUUID(),
    name,
    created: Date.now(),
    elements: cloneElements(elements, { x: -box.x, y: -box.y }),
    files: Object.fromEntries(Object.entries(files).filter(([id]) => used.has(id))),
  }
}

export function writeLibrary(items: LibraryItem[]): string {
  const libraryItems = items.map(({ id, name, created, elements, files }) => {
    const data = JSON.parse(toExcalidraw({ elements, files, background: 'bg' }))
    return { id, status: 'unpublished', created, name, elements: data.elements, files: data.files }
  })
  return JSON.stringify({ type: 'excalidrawlib', version: 2, source: 'sketchboard', libraryItems })
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** Returns null if the text is not a library file. Version 1 files hold bare lists of elements. */
export function readLibrary(text: string): LibraryItem[] | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(data) || data.type !== 'excalidrawlib') return null
  const list = data.libraryItems ?? data.library
  if (!Array.isArray(list)) return null

  return list.flatMap((raw: unknown, i) => {
    const item: Record<string, unknown> = Array.isArray(raw) ? { elements: raw } : isObject(raw) ? raw : {}
    const drawing = fromExcalidraw(
      JSON.stringify({ type: 'excalidraw', elements: item.elements, files: item.files }),
    )
    if (!drawing?.elements.length) return []
    return [
      {
        id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
        name: typeof item.name === 'string' && item.name ? item.name : `Item ${i + 1}`,
        created: typeof item.created === 'number' ? item.created : Date.now(),
        elements: drawing.elements,
        files: drawing.files,
      },
    ]
  })
}
