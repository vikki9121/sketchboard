import { createElement } from '../scene/scene'
import type { Files, Point } from '../scene/types'
import { useEditor } from '../store/editor'
import { useToast } from '../store/toast'

/** Larger pictures are scaled down, to keep autosave and saved files a sensible size. */
const MAX_SIDE = 2000

const cache = new Map<string, HTMLImageElement>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Not a readable image'))
    image.src = src
  })
}

/** The picture if it is ready; otherwise nothing now, and `onLoad` when it is. */
export function imageFor(id: string, files: Files, onLoad?: () => void): HTMLImageElement | null {
  let image = cache.get(id)
  if (!image) {
    const file = files[id]
    if (!file) return null
    image = new Image()
    image.src = file.dataURL
    cache.set(id, image)
  }
  if (image.complete && image.naturalWidth) return image
  if (onLoad) image.addEventListener('load', onLoad, { once: true })
  return null
}

export const loadFiles = (files: Files) =>
  Promise.all(Object.values(files).map((file) => loadImage(file.dataURL).catch(() => null)))

const readDataURL = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })

async function prepare(file: File) {
  let dataURL = await readDataURL(file)
  let image = await loadImage(dataURL)
  let { naturalWidth: width, naturalHeight: height } = image
  let mimeType = file.type
  const scale = MAX_SIDE / Math.max(width, height)
  // Drawing an SVG or GIF to a canvas would lose what makes it one
  if (scale < 1 && !/svg|gif/.test(mimeType)) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    mimeType = mimeType === 'image/jpeg' ? mimeType : 'image/png'
    dataURL = canvas.toDataURL(mimeType, 0.9)
    image = await loadImage(dataURL)
    ;({ naturalWidth: width, naturalHeight: height } = image)
  }
  // An SVG without a size of its own reports none
  return { dataURL, mimeType, width: width || 300, height: height || 300 }
}

/** Puts pictures on the board, centred on `at` or on the middle of the window. */
export async function insertImages(list: File[], at?: Point) {
  for (const [i, file] of list.entries()) {
    try {
      const { dataURL, mimeType, width, height } = await prepare(file)
      const { view, addFile, add } = useEditor.getState()
      const centre = at ?? {
        x: window.innerWidth / 2 / view.zoom - view.scrollX,
        y: window.innerHeight / 2 / view.zoom - view.scrollY,
      }
      // Fit comfortably in the window at the current zoom
      const fit = Math.min(1, (window.innerWidth * 0.6) / view.zoom / width, (window.innerHeight * 0.6) / view.zoom / height)
      const from = { x: centre.x - (width * fit) / 2 + i * 16, y: centre.y - (height * fit) / 2 + i * 16 }
      const fileId = crypto.randomUUID()
      addFile(fileId, { mimeType, dataURL })
      add(createElement('image', from, { x: from.x + width * fit, y: from.y + height * fit }, { fileId }))
    } catch {
      useToast.getState().show(`${file.name || 'That file'} is not an image this browser can read.`, 'error')
    }
  }
}
