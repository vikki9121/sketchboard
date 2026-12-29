import { useEffect } from 'react'
import { embedLink, playerUrl } from '../scene/embed'
import { useEditor } from '../store/editor'
import { useUi } from '../store/ui'

/** The frames for loaded web pages, laid over their elements on the canvas. */
export function EmbedLayer() {
  const elements = useEditor((s) => s.elements)
  const view = useEditor((s) => s.view)
  const selectedIds = useEditor((s) => s.selectedIds)
  const loaded = useUi((s) => s.loadedEmbeds)
  const active = useUi((s) => s.activeEmbed)

  // Selecting anything else hands the pointer back to the board
  useEffect(() => {
    if (active && !(selectedIds.length === 1 && selectedIds[0] === active)) useUi.setState({ activeEmbed: null })
  }, [selectedIds, active])

  return (
    <div className="embeds">
      {elements.map((el) => {
        if (el.type !== 'embed' || el.isDeleted || !loaded.includes(el.id)) return null
        const link = embedLink(el.link ?? '', location.origin)
        if (!link) return null
        return (
          <iframe
            key={el.id}
            title={new URL(link).hostname}
            src={playerUrl(link)}
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms allow-presentation"
            allow="fullscreen; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{
              left: (el.x + view.scrollX) * view.zoom,
              top: (el.y + view.scrollY) * view.zoom,
              width: el.width,
              height: el.height,
              transform: `scale(${view.zoom}) rotate(${el.angle}rad)`,
              // Rotation is about the middle; scaling is from the corner the position names
              transformOrigin: '0 0',
              translate: `${((el.width / 2) * (1 - Math.cos(el.angle)) + (el.height / 2) * Math.sin(el.angle)) * view.zoom}px ${((el.height / 2) * (1 - Math.cos(el.angle)) - (el.width / 2) * Math.sin(el.angle)) * view.zoom}px`,
              opacity: el.opacity / 100,
              pointerEvents: active === el.id ? 'auto' : 'none',
            }}
          />
        )
      })}
    </div>
  )
}
