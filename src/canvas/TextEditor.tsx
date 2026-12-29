import { updateElements } from '../scene/scene'
import { useEditor } from '../store/editor'
import { cssColour } from './colour'
import { LINE_HEIGHT, STICKY_PADDING, textSize } from './text'

/** A textarea laid exactly over the element whose words are being typed. */
export function TextEditor() {
  const element = useEditor((s) => s.elements.find((el) => el.id === s.editingId))
  const view = useEditor((s) => s.view)
  if (!element?.fontSize) return null

  const sticky = element.type === 'sticky'
  const { zoom, scrollX, scrollY } = view

  const onChange = (text: string) => {
    const size = sticky ? {} : textSize(text, element.fontSize!)
    useEditor.getState().apply((elements) => updateElements(elements, [element.id], () => ({ text, ...size })))
  }

  return (
    <textarea
      key={element.id}
      className="text-editor"
      aria-label={sticky ? 'Sticky note text' : 'Text'}
      autoFocus
      onFocus={(event) => event.target.setSelectionRange(event.target.value.length, event.target.value.length)}
      wrap={sticky ? 'soft' : 'off'}
      spellCheck={false}
      value={element.text ?? ''}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => useEditor.getState().finishText()}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || (event.key === 'Enter' && (event.ctrlKey || event.metaKey))) {
          event.preventDefault()
          event.stopPropagation()
          event.currentTarget.blur()
        }
      }}
      style={{
        left: (element.x + scrollX) * zoom,
        top: (element.y + scrollY) * zoom,
        // A little spare width keeps the caret from scrolling the box
        width: element.width * zoom + (sticky ? 0 : element.fontSize * zoom),
        height: element.height * zoom,
        padding: sticky ? STICKY_PADDING * zoom : 0,
        fontSize: element.fontSize * zoom,
        lineHeight: LINE_HEIGHT,
        color: cssColour(element.stroke),
        opacity: element.opacity / 100,
        transformOrigin: `${(element.width * zoom) / 2}px ${(element.height * zoom) / 2}px`,
        transform: `rotate(${element.angle}rad)`,
      }}
    />
  )
}
