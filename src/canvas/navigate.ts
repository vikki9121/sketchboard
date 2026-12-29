import { centre } from '../scene/geometry'
import { linkedElement, safeLink } from '../scene/link'
import { useEditor } from '../store/editor'
import { useToast } from '../store/toast'

/** Selects an element and brings it to the middle of the window. */
export function showElement(id: string): boolean {
  const { elements, view, setView, select, setTool } = useEditor.getState()
  const element = elements.find((el) => el.id === id && !el.isDeleted)
  if (!element) return false
  const c = centre(element)
  setTool('select')
  setView({
    zoom: view.zoom,
    scrollX: window.innerWidth / 2 / view.zoom - c.x,
    scrollY: window.innerHeight / 2 / view.zoom - c.y,
  })
  select([id])
  return true
}

export function followLink(value: string) {
  const link = safeLink(value)
  const { show } = useToast.getState()
  if (!link) return show('That link is not a web address.', 'error')
  const target = linkedElement(link)
  if (target === null) window.open(link, '_blank', 'noopener,noreferrer')
  else if (!showElement(target)) show('The linked element is no longer on the board.', 'error')
}
