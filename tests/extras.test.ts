import { describe, expect, it } from 'vitest'
import { buildPdf } from '../src/export/pdf'
import { followBindings } from '../src/scene/binding'
import { connectedNode } from '../src/scene/flowchart'
import { createElement } from '../src/scene/scene'
import { slidesOf } from '../src/scene/slides'

const rect = createElement('rectangle', { x: 0, y: 0 }, { x: 100, y: 60 }, { id: 'a', text: 'Start', stroke: 'ink-3' })

describe('flowchart', () => {
  it('adds a like shape beside, joined by an arrow', () => {
    const { node, arrow } = connectedNode([rect], rect, 'right')
    expect(node).toMatchObject({ type: 'rectangle', x: 180, y: 0, width: 100, height: 60, stroke: 'ink-3' })
    expect(node.text).toBeUndefined()
    expect(arrow).toMatchObject({ type: 'arrow', startBinding: 'a', endBinding: node.id })
    // The arrow ends just short of each shape
    const [, , placed] = followBindings([rect, node, arrow])
    expect([placed.x, placed.x + placed.width]).toEqual([106, 174])
  })

  it('fans out when the place is taken', () => {
    const board = [rect]
    for (let i = 0; i < 3; i++) board.push(connectedNode(board, rect, 'down').node)
    expect(board.slice(1).map((el) => [el.x, el.y])).toEqual([
      [0, 140],
      [140, 140],
      [-140, 140],
    ])
  })
})

describe('slides', () => {
  const frame = (id: string, x: number, y: number) =>
    createElement('frame', { x, y }, { x: x + 100, y: y + 100 }, { id })

  it('reads rows from the top, each from the left', () => {
    const board = [frame('c', 0, 300), frame('b', 200, 0), frame('a', 0, 30), rect]
    expect(slidesOf(board).map((el) => el.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('pdf', () => {
  const page = { width: 75, height: 30, pixelWidth: 1, pixelHeight: 1, data: new Uint8Array([120, 156, 1]) }
  const text = new TextDecoder('latin1').decode(buildPdf([page, page]))

  it('has a page for each picture', () => {
    expect(text.startsWith('%PDF-1.5')).toBe(true)
    expect(text).toContain('/Count 2')
    expect(text.match(/\/Type \/Page /g)).toHaveLength(2)
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true)
  })

  it('records where every object starts', () => {
    const table = text.slice(Number(/startxref\n(\d+)/.exec(text)![1]))
    const offsets = [...table.matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]))
    expect(offsets).toHaveLength(8)
    offsets.forEach((offset, i) => expect(text.slice(offset).startsWith(`${i + 1} 0 obj`)).toBe(true))
  })
})
