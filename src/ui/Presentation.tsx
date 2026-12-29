import { ChevronLeft, ChevronRight, Wand2, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Laser } from '../canvas/Laser'
import { renderImage } from '../export/image'
import { slidesOf } from '../scene/slides'
import { useEditor } from '../store/editor'
import { useTheme } from '../store/theme'

/** Shows the frames one at a time over the whole window. Mounted only while presenting. */
export function Presentation({ onClose }: { onClose: () => void }) {
  const [{ elements, files, background, start }] = useState(() => {
    const state = useEditor.getState()
    const slides = slidesOf(state.elements)
    const chosen = slides.findIndex((frame) => state.selectedIds.includes(frame.id))
    return { elements: state.elements, files: state.files, background: state.background, start: Math.max(0, chosen) }
  })
  const [slides] = useState(() => slidesOf(elements))
  const [index, setIndex] = useState(start)
  const [picture, setPicture] = useState<string>()
  const [laser, setLaser] = useState(false)
  const ref = useRef<HTMLDialogElement>(null)
  const preference = useTheme((s) => s.preference)
  const slide = slides[index]

  const go = (step: number) => setIndex((i) => Math.max(0, Math.min(slides.length - 1, i + step)))

  useEffect(() => {
    ref.current!.showModal()
    // Not every browser allows full screen; the dialog covers the window either way
    document.documentElement.requestFullscreen?.().catch(() => {})
    const onFullscreen = () => !document.fullscreenElement && onClose()
    document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreen)
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    }
    // Entered once: a new onClose on every render must not restart full screen
  }, [])

  useEffect(() => {
    let stale = false
    const dpr = window.devicePixelRatio || 1
    const scale = Math.min((screen.width * dpr) / slide.width, (screen.height * dpr) / slide.height)
    const dark = preference === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : preference === 'dark'
    renderImage(
      { elements: elements.filter((el) => el.type !== 'frame'), files, background },
      { scale, dark, withBackground: true, embed: false },
      slide,
    ).then((canvas) => !stale && setPicture(canvas.toDataURL()))
    return () => {
      stale = true
    }
  }, [slide, preference])

  // Keys must keep working: not on the close button at the start, nor lost when a button turns off
  useEffect(() => ref.current!.focus(), [index])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() === 'k') return setLaser((on) => !on)
    // A focused button keeps Space and Enter for itself
    if ((event.target as HTMLElement).closest('button') && (event.key === ' ' || event.key === 'Enter')) return
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(event.key)) go(1)
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(event.key)) go(-1)
    else return
    event.preventDefault()
  }

  return (
    <dialog
      ref={ref}
      className="presentation"
      aria-label="Presentation"
      tabIndex={-1}
      style={{ background: 'var(--color-bg)' }}
      onClose={onClose}
      onKeyDown={onKeyDown}
    >
      {picture && <img src={picture} alt={slide.text ?? 'Frame'} draggable={false} onClick={() => !laser && go(1)} />}
      {laser && <Laser />}
      {/* Clicks leave the focus where it is */}
      <div className="presentation-bar card" onMouseDown={(event) => event.preventDefault()}>
        <button type="button" className="tool-button" aria-label="Previous slide" disabled={index === 0} onClick={() => go(-1)}>
          <ChevronLeft size={20} />
        </button>
        <span role="status">
          {index + 1} / {slides.length}
        </span>
        <button
          type="button"
          className="tool-button"
          aria-label="Next slide"
          disabled={index === slides.length - 1}
          onClick={() => go(1)}
        >
          <ChevronRight size={20} />
        </button>
        <button
          type="button"
          className="tool-button"
          aria-label="Laser pointer (K)"
          aria-pressed={laser}
          onClick={() => setLaser((on) => !on)}
        >
          <Wand2 size={20} />
        </button>
        <button type="button" className="tool-button" aria-label="Stop presenting" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
    </dialog>
  )
}
