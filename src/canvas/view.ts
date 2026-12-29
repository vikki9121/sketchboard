import { MAX_ZOOM, MIN_ZOOM } from '../scene/scene'
import type { AppState, Point } from '../scene/types'

export const screenToWorld = (point: Point, view: AppState): Point => ({
  x: point.x / view.zoom - view.scrollX,
  y: point.y / view.zoom - view.scrollY,
})

/** Zooms so that the world point under `anchor` (screen coordinates) stays where it is. */
export function zoomAt(view: AppState, anchor: Point, nextZoom: number): AppState {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom))
  const world = screenToWorld(anchor, view)
  return { zoom, scrollX: anchor.x / zoom - world.x, scrollY: anchor.y / zoom - world.y }
}

export const panBy = (view: AppState, dx: number, dy: number): AppState => ({
  ...view,
  scrollX: view.scrollX + dx / view.zoom,
  scrollY: view.scrollY + dy / view.zoom,
})
