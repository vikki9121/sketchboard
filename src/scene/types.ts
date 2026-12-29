export type ElementType =
  | 'rectangle' | 'diamond' | 'ellipse' | 'arrow' | 'line'
  | 'freedraw' | 'text' | 'sticky' | 'image' | 'frame' | 'embed'

export type FillStyle = 'hachure' | 'cross-hatch' | 'solid'

export interface Point {
  x: number
  y: number
}

export interface Element {
  id: string
  type: ElementType
  /** Top left of the unrotated box, in world coordinates. */
  x: number
  y: number
  width: number
  height: number
  /** Radians, around the centre. */
  angle: number
  /** A token name such as 'ink-1' or 'tint-2', or a CSS colour. */
  stroke: string
  fill: string
  fillStyle: FillStyle
  strokeWidth: number
  roughness: number
  /** 0 to 100. */
  opacity: number
  seed: number
  version: number
  isDeleted: boolean
  /** Innermost group first. */
  groupIds: string[]
  /** Arrows, lines and free-draw: relative to x and y. */
  points?: Point[]
  /** Text, sticky notes, labels inside shapes and frame names. */
  text?: string
  fontSize?: number
  /** Rectangles and diamonds. */
  rounded?: boolean
  /** Arrows: the element each end is attached to. */
  startBinding?: string
  endBinding?: string
  /** Images: the key in the scene's files. */
  fileId?: string
  /** A web address, or '#element:<id>' for another element on the board. */
  link?: string
}

export type Files = Record<string, { mimeType: string; dataURL: string }>

export interface AppState {
  scrollX: number
  scrollY: number
  zoom: number
  /** Canvas colour, as a token name or CSS colour. The theme's own when absent. */
  background?: string
}

export interface Scene {
  type: 'sketchboard'
  version: 1
  /** Array order is layer order; the last element is on top. */
  elements: Element[]
  appState: AppState
  files: Files
}
