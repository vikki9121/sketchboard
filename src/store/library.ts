import { create } from 'zustand'
import { download, pick } from '../files'
import { read, write } from '../persist/db'
import { createItem, readLibrary, writeLibrary, type LibraryItem } from '../scene/library'
import { unionBounds } from '../scene/geometry'
import type { Point } from '../scene/types'
import { copyable, useEditor } from './editor'
import { useToast } from './toast'

const KEY = 'library'
const toast = (message: string, kind: 'success' | 'error') => useToast.getState().show(message, kind)

export const useLibrary = create<{
  items: LibraryItem[]
  /** Nothing may be written until what was stored has been read. */
  loaded: boolean
}>()(() => ({ items: [], loaded: false }))

let loading: Promise<void> | null = null

export function loadLibrary() {
  loading ??= read(KEY).then(
    async (text) => {
      const items = text === undefined ? [] : readLibrary(text)
      // Keep what could not be read before anything is saved over it
      if (!items) await write(`library-backup-${Date.now()}`, text!)
      useLibrary.setState({ items: items ?? [], loaded: true })
    },
    () => toast('The library could not be read from browser storage.', 'error'),
  )
  return loading
}

async function change(update: (items: LibraryItem[]) => LibraryItem[]) {
  await loadLibrary()
  if (!useLibrary.getState().loaded) return
  const items = update(useLibrary.getState().items)
  useLibrary.setState({ items })
  await write(KEY, writeLibrary(items)).catch(() => toast('The library could not be saved.', 'error'))
}

export async function addSelectionToLibrary() {
  const state = useEditor.getState()
  const selected = copyable(state)
  if (!selected.length) return toast('Select something to add to the library.', 'error')
  const words = selected.find((el) => el.text?.trim())?.text?.trim()
  const item = createItem(words?.slice(0, 40) ?? `${selected[0].type} item`, selected, state.files)
  await change((items) => [item, ...items])
  toast('Added to the library.', 'success')
}

export const removeItem = (id: string) => change((items) => items.filter((item) => item.id !== id))

/** Puts a copy on the board, centred on `at` or on the middle of the window. */
export function insertItem(id: string, at?: Point) {
  const item = useLibrary.getState().items.find((i) => i.id === id)
  if (!item) return
  const { view, addFile, insert } = useEditor.getState()
  for (const [fileId, file] of Object.entries(item.files)) addFile(fileId, file)
  const box = unionBounds(item.elements)
  const centre = at ?? {
    x: window.innerWidth / 2 / view.zoom - view.scrollX,
    y: window.innerHeight / 2 / view.zoom - view.scrollY,
  }
  insert(item.elements, { x: centre.x - box.x - box.width / 2, y: centre.y - box.y - box.height / 2 })
}

export const importLibrary = () =>
  pick('.excalidrawlib,.json', false, async ([file]) => {
    if (!file) return
    const added = readLibrary(await file.text())
    if (!added) return toast(`${file.name} is not a library file.`, 'error')
    await change((items) => {
      const have = new Set(items.map((item) => item.id))
      return [...items, ...added.filter((item) => !have.has(item.id))]
    })
    toast(`Imported ${added.length} item(s).`, 'success')
  })

export const exportLibrary = () =>
  download(new Blob([writeLibrary(useLibrary.getState().items)], { type: 'application/json' }), 'library.excalidrawlib')
