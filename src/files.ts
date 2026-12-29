/** Getting drawings and pictures in and out of the browser. */
import { insertImages, loadFiles } from './canvas/images'
import { readPngText, readSvgText } from './export/embed'
import { fromExcalidraw, toExcalidraw } from './scene/excalidraw'
import { unionBounds } from './scene/geometry'
import { useEditor } from './store/editor'
import { useToast } from './store/toast'

export function download(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  // The download reads the URL after this call returns
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** A file name without the characters some systems refuse. */
export const safeName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'sketch'

export const defaultName = () => `sketch-${new Date().toISOString().slice(0, 10)}`

let picker: HTMLInputElement | null = null

export function pick(accept: string, multiple: boolean, done: (files: File[]) => void) {
  // Held on to, so it is not collected while the system dialog is open
  picker = document.createElement('input')
  picker.type = 'file'
  picker.accept = accept
  picker.multiple = multiple
  picker.onchange = () => done([...(picker?.files ?? [])])
  picker.click()
}

export const pickImages = () => pick('image/*', true, insertImages)
export const pickDrawing = () => pick('.excalidraw,.json,.png,.svg', false, ([file]) => file && openDrawing(file))

export function saveDrawing() {
  useEditor.getState().finishText()
  const { elements, files, background } = useEditor.getState()
  const blob = new Blob([toExcalidraw({ elements, files, background })], { type: 'application/json' })
  download(blob, `${defaultName()}.excalidraw`)
}

export const isDrawingFile = (file: File) => /\.(excalidraw|json)$/i.test(file.name)

async function sourceOf(file: File) {
  if (file.type === 'image/png') return readPngText(new Uint8Array(await file.arrayBuffer()))
  if (file.type === 'image/svg+xml') return readSvgText(await file.text())
  return file.text()
}

export async function openDrawing(file: File) {
  const { show } = useToast.getState()
  const source = await sourceOf(file).catch(() => null)
  const drawing = source === null ? null : fromExcalidraw(source)
  if (!drawing) {
    const picture = file.type.startsWith('image/')
    show(picture ? 'That picture has no drawing data inside it.' : `${file.name} is not a drawing file.`, 'error')
    return
  }
  await loadFiles(drawing.files)

  // Bring the drawing into view, zoomed out if it would not fit
  let view = { scrollX: 0, scrollY: 0, zoom: 1 }
  if (drawing.elements.length) {
    const box = unionBounds(drawing.elements)
    const zoom = Math.max(0.1, Math.min(1, (window.innerWidth * 0.8) / box.width, (window.innerHeight * 0.7) / box.height))
    view = {
      zoom,
      scrollX: window.innerWidth / 2 / zoom - (box.x + box.width / 2),
      scrollY: window.innerHeight / 2 / zoom - (box.y + box.height / 2),
    }
  }
  useEditor.getState().load(drawing, view)
  const skipped = drawing.skipped ? ` ${drawing.skipped} item(s) of a kind not supported were left out.` : ''
  show(`Opened ${file.name}.${skipped}`, drawing.skipped ? 'info' : 'success')
}
