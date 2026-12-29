import { describe, expect, it } from 'vitest'
import { palette, resolveColour } from '../src/scene/colour'
import { fromExcalidraw, toExcalidraw } from '../src/scene/excalidraw'
import { findText } from '../src/scene/find'
import { handlesFor, hitTest, rotateElements, snapToGrid, withFrameContents } from '../src/scene/geometry'
import { createItem, readLibrary, writeLibrary } from '../src/scene/library'
import { elementLink, safeLink } from '../src/scene/link'
import { cloneElements, createElement, deleteElements } from '../src/scene/scene'

const rect = (id: string, x: number, y: number, size = 50) =>
  createElement('rectangle', { x, y }, { x: x + size, y: y + size }, { id })
const frame = createElement('frame', { x: 0, y: 0 }, { x: 300, y: 300 }, { id: 'f', text: 'Intro', fontSize: 14 })

describe('frames', () => {
  const board = [frame, rect('in', 100, 100), rect('out', 280, 280)]

  it('take what is wholly inside them along', () => {
    expect(withFrameContents(board, ['f'])).toEqual(['f', 'in'])
    expect(withFrameContents(board, ['out'])).toEqual(['out'])
  })

  it('are picked by their border or name, not by their inside', () => {
    expect(hitTest([frame], { x: 0, y: 150 }, 4)?.id).toBe('f')
    expect(hitTest([frame], { x: 10, y: -10 }, 4)?.id).toBe('f')
    expect(hitTest([frame], { x: 150, y: 150 }, 4)).toBeNull()
  })

  it('stay upright', () => {
    expect(handlesFor([frame]).map((h) => h.handle)).not.toContain('rotate')
    expect(rotateElements([frame], { x: 0, y: 0 }, 1)[0].angle).toBe(0)
  })

  it('are kept in .excalidraw files with what they hold', () => {
    const text = toExcalidraw({ elements: board, files: {}, background: 'bg' })
    expect(JSON.parse(text).elements.map((el: { frameId: string }) => el.frameId)).toEqual([null, 'f', null])
    expect(fromExcalidraw(text)!.elements[0]).toMatchObject({ type: 'frame', text: 'Intro' })
  })
})

describe('links', () => {
  it('allows web, mail and element links only', () => {
    expect(safeLink(' example.com/a ')).toBe('https://example.com/a')
    expect(safeLink('mailto:a@example.com')).toBe('mailto:a@example.com')
    expect(safeLink(elementLink('abc-1'))).toBe('#element:abc-1')
    for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'data:text/html,x', 'file:///c:/x', 'just words', '', '#element:"x']) {
      expect(safeLink(bad)).toBeNull()
    }
  })

  it('drops an unsafe link from an opened file', () => {
    const file = { type: 'excalidraw', elements: [{ type: 'rectangle', link: 'javascript:alert(1)' }] }
    expect(fromExcalidraw(JSON.stringify(file))!.elements[0].link).toBeUndefined()
  })

  it('points copies at the copied target', () => {
    const [a, b] = cloneElements([{ ...rect('a', 0, 0), link: elementLink('b') }, rect('b', 0, 0)], { x: 0, y: 0 })
    expect(a.link).toBe(elementLink(b.id))
  })
})

describe('grid and find', () => {
  it('snaps to the nearest grid point', () => {
    expect(snapToGrid({ x: 29, y: -31 })).toEqual({ x: 20, y: -40 })
  })

  it('finds words whatever their case, but not in deleted elements', () => {
    const board = [frame, { ...rect('a', 0, 0), text: 'An INTRO note' }, { ...rect('b', 0, 0), text: 'other' }]
    expect(findText(board, 'intro').map((el) => el.id)).toEqual(['f', 'a'])
    expect(findText(deleteElements(board, ['f']), 'intro').map((el) => el.id)).toEqual(['a'])
    expect(findText(board, '  ')).toEqual([])
  })
})

describe('library', () => {
  const file = { mimeType: 'image/png', dataURL: 'data:image/png;base64,AAAA' }
  const image = createElement('image', { x: 500, y: 400 }, { x: 510, y: 410 }, { id: 'i', fileId: 'used' })
  const item = createItem('Box and picture', [rect('a', 540, 420), image], { used: file, unused: file })

  it('stores items at the origin with only their own pictures', () => {
    expect(item.elements.map((el) => [el.x, el.y])).toEqual([[40, 20], [0, 0]])
    expect(Object.keys(item.files)).toEqual(['used'])
  })

  it('survives a library file', () => {
    const [read] = readLibrary(writeLibrary([item]))!
    expect(read).toMatchObject({ id: item.id, name: item.name, files: item.files })
    expect(read.elements.map((el) => [el.type, el.x, el.y])).toEqual([['rectangle', 40, 20], ['image', 0, 0]])
  })

  it('reads the older layout and refuses other files', () => {
    const old = { type: 'excalidrawlib', version: 1, library: [[{ type: 'ellipse', width: 5, height: 5 }]] }
    expect(readLibrary(JSON.stringify(old))![0].elements[0].type).toBe('ellipse')
    expect(readLibrary('{"type":"excalidraw","elements":[]}')).toBeNull()
    expect(readLibrary('nope')).toBeNull()
  })
})

describe('colours', () => {
  it('resolves every token the canvas asks for', () => {
    for (const name of ['bg', 'surface', 'accent', 'ink-1', 'tint-6', 'paper-2']) {
      expect(resolveColour(name, palette(false))).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })
})
