import { describe, expect, it } from 'vitest'
import { addPngText, readPngText, readSvgText, svgMetadata } from '../src/export/embed'
import { BIND_GAP, bindEnds, bindTargetAt, edgePoint, followBindings, unbindMoved } from '../src/scene/binding'
import { palette, resolveColour } from '../src/scene/colour'
import { fromExcalidraw, toExcalidraw } from '../src/scene/excalidraw'
import { worldPoints } from '../src/scene/geometry'
import { cloneElements, createElement, createPath, createScene, deleteElements, moveElements, restore, serialize } from '../src/scene/scene'

const box = (id: string, x: number, type: 'rectangle' | 'ellipse' | 'diamond' = 'rectangle') =>
  createElement(type, { x, y: 0 }, { x: x + 100, y: 100 }, { id })
const arrow = () => createPath('arrow', [{ x: 50, y: 50 }, { x: 350, y: 50 }], { id: 'arrow' })

const bound = () => {
  const boxes = [box('a', 0), box('b', 300)]
  return followBindings([...boxes, bindEnds(boxes, arrow(), 8)])
}

describe('arrow binding', () => {
  it('attaches both ends and pulls them to the edges', () => {
    const [, , line] = bound()
    expect(line).toMatchObject({ startBinding: 'a', endBinding: 'b' })
    expect(worldPoints(line)).toEqual([{ x: 100 + BIND_GAP, y: 50 }, { x: 300 - BIND_GAP, y: 50 }])
  })

  it('follows a moved shape', () => {
    const [, , line] = followBindings(moveElements(bound(), ['b'], 0, 300))
    const [, end] = worldPoints(line)
    expect(end.y).toBeGreaterThan(200)
  })

  it('changes nothing when nothing moved', () => {
    const elements = bound()
    expect(followBindings(elements)).toBe(elements)
  })

  it('lets go of a deleted shape and keeps its place', () => {
    const [, , line] = followBindings(deleteElements(bound(), ['b']))
    expect(line).toMatchObject({ startBinding: 'a', endBinding: undefined })
    expect(worldPoints(line)[1]).toEqual({ x: 300 - BIND_GAP, y: 50 })
  })

  it('lets go when the arrow is moved away on its own', () => {
    expect(unbindMoved(bound(), ['arrow'])[2].startBinding).toBeUndefined()
    expect(unbindMoved(bound(), ['arrow', 'a'])[2]).toMatchObject({ startBinding: 'a', endBinding: undefined })
  })

  it('ignores a box that holds both ends', () => {
    const big = createElement('rectangle', { x: -50, y: -50 }, { x: 500, y: 200 }, { id: 'big' })
    expect(bindEnds([big], arrow(), 8)).toMatchObject({ startBinding: undefined, endBinding: undefined })
    const inner = box('a', 0)
    expect(bindTargetAt([inner, big], { x: 50, y: 50 }, 8, { x: 350, y: 50 })?.id).toBe('a')
  })

  it('finds the outline of round and pointed shapes', () => {
    for (const type of ['ellipse', 'diamond'] as const) {
      expect(edgePoint(box('s', 0, type), { x: 500, y: 50 })).toEqual({ x: 100 + BIND_GAP, y: 50 })
    }
  })

  it('keeps a copied arrow attached only to copied shapes', () => {
    const elements = bound()
    const all = cloneElements(elements, { x: 0, y: 0 })
    expect(all[2]).toMatchObject({ startBinding: all[0].id, endBinding: all[1].id })
    expect(cloneElements([elements[2]], { x: 0, y: 0 })[0].startBinding).toBeUndefined()
  })
})

describe('.excalidraw files', () => {
  const files = { pic: { mimeType: 'image/png', dataURL: 'data:image/png;base64,AAAA' } }
  const drawing = () => {
    const elements = bound()
    elements[0] = { ...elements[0], text: 'label', fontSize: 24, fill: 'tint-4', stroke: 'ink-2', rounded: true }
    elements.push(
      createElement('sticky', { x: 0, y: 200 }, { x: 160, y: 360 }, { id: 's', text: 'note', fontSize: 24, fill: 'tint-2', fillStyle: 'solid' }),
      createElement('text', { x: 0, y: 400 }, { x: 50, y: 430 }, { id: 't', text: 'words', fontSize: 24 }),
      createPath('freedraw', [{ x: 10, y: 500 }, { x: 0, y: 520 }], { id: 'f' }),
      createElement('image', { x: 0, y: 600 }, { x: 10, y: 610 }, { id: 'i', fileId: 'pic' }),
    )
    return { elements, files, background: 'paper-3' }
  }

  it('writes plain colours and binds labels to their shape', () => {
    const data = JSON.parse(toExcalidraw(drawing()))
    expect(data).toMatchObject({ type: 'excalidraw', version: 2 })
    expect(data.elements[0].strokeColor).toBe(resolveColour('ink-2', palette(false)))
    expect(data.elements[0].boundElements).toEqual([{ id: 'arrow', type: 'arrow' }, { id: 'a-label', type: 'text' }])
    expect(data.elements[1]).toMatchObject({ type: 'text', containerId: 'a', text: 'label' })
    expect(data.files.pic.id).toBe('pic')
  })

  it('reads back what it wrote', () => {
    const original = drawing()
    const read = fromExcalidraw(toExcalidraw(original))!
    expect(read.background).toBe('paper-3')
    expect(read.files).toEqual(files)
    expect(read.skipped).toBe(0)
    const keep = ['id', 'type', 'stroke', 'fill', 'text', 'startBinding', 'endBinding', 'fileId'] as const
    const pick = (list: typeof original.elements) => list.map((el) => Object.fromEntries(keep.map((k) => [k, el[k]])))
    expect(pick(read.elements)).toEqual(pick(original.elements))
    read.elements.forEach((el, i) => {
      expect(el.x).toBeCloseTo(original.elements[i].x)
      expect(el.y).toBeCloseTo(original.elements[i].y)
    })
  })

  it('accepts sparse elements and counts the kinds it does not have', () => {
    const read = fromExcalidraw(
      JSON.stringify({ type: 'excalidraw', elements: [{ type: 'rectangle', x: 1, y: 2 }, { type: 'embeddable' }] }),
    )!
    expect(read.elements).toHaveLength(1)
    expect(read.skipped).toBe(1)
  })

  it('refuses other files, and images that are not embedded', () => {
    expect(fromExcalidraw('hello')).toBeNull()
    expect(fromExcalidraw('{"type":"other","elements":[]}')).toBeNull()
    const remote = { type: 'excalidraw', elements: [], files: { x: { dataURL: 'https://example.com/a.png' } } }
    expect(fromExcalidraw(JSON.stringify(remote))!.files).toEqual({})
  })
})

describe('data inside exported pictures', () => {
  it('survives a PNG', () => {
    // signature and an empty IEND chunk
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130])
    const out = addPngText(png, 'héllo ✓')
    expect(readPngText(out)).toBe('héllo ✓')
    expect(out.slice(-12)).toEqual(png.slice(-12))
    expect(readPngText(png)).toBeNull()
  })

  it('survives an SVG', () => {
    expect(readSvgText(`<svg>${svgMetadata('héllo </metadata>')}</svg>`)).toBe('héllo </metadata>')
    expect(readSvgText('<svg/>')).toBeNull()
  })
})

describe('saved scene', () => {
  it('keeps the background and only the pictures in use', () => {
    const scene = createScene()
    const file = { mimeType: 'image/png', dataURL: 'data:image/png;base64,AAAA' }
    scene.elements = [createElement('image', { x: 0, y: 0 }, { x: 1, y: 1 }, { fileId: 'used' })]
    scene.files = { used: file, unused: file }
    scene.appState.background = 'paper-4'
    const read = restore(serialize(scene))!.scene
    expect(Object.keys(read.files)).toEqual(['used'])
    expect(read.appState.background).toBe('paper-4')
  })
})
