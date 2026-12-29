import {
  Circle, Diamond, Eraser, Frame, Hand, MousePointer2, MoveUpRight, PaintBucket, Pencil, Slash, Square, StickyNote, Type,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { Tool } from './store/editor'

export const TOOLS: { tool: Tool; label: string; key: string; icon: ReactNode }[] = [
  { tool: 'hand', label: 'Hand', key: 'H', icon: <Hand size={20} /> },
  { tool: 'select', label: 'Select', key: 'V', icon: <MousePointer2 size={20} /> },
  { tool: 'rectangle', label: 'Rectangle', key: 'R', icon: <Square size={20} /> },
  { tool: 'diamond', label: 'Diamond', key: 'D', icon: <Diamond size={20} /> },
  { tool: 'ellipse', label: 'Ellipse', key: 'O', icon: <Circle size={20} /> },
  { tool: 'arrow', label: 'Arrow', key: 'A', icon: <MoveUpRight size={20} /> },
  { tool: 'line', label: 'Line', key: 'L', icon: <Slash size={20} /> },
  { tool: 'freedraw', label: 'Draw', key: 'P', icon: <Pencil size={20} /> },
  { tool: 'text', label: 'Text', key: 'T', icon: <Type size={20} /> },
  { tool: 'sticky', label: 'Sticky note', key: 'N', icon: <StickyNote size={20} /> },
  { tool: 'frame', label: 'Frame', key: 'F', icon: <Frame size={20} /> },
  { tool: 'bucket', label: 'Bucket fill', key: 'B', icon: <PaintBucket size={20} /> },
  { tool: 'eraser', label: 'Eraser', key: 'E', icon: <Eraser size={20} /> },
]
