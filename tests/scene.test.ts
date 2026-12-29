import { describe, expect, it } from 'vitest'
import { panBy, screenToWorld, zoomAt } from '../src/canvas/view'
import { fromClipboard, toClipboard } from '../src/scene/clipboard'
import {
  centre, elementsWithin, handlesFor, hitTest, moveEnd, resizeElement, rotate, rotateElements, scaleGroup,
  snapAngle, worldPoints,
} from '../src/scene/geometry'
import { emptyHistory, record, redo, undo } from '../src/scene/history'
import {
  addElement, cloneElements, createElement, createPath, createScene, deleteElements, expandGroups,
  groupElements, moveElements, reorder, restore, serialize, ungroupElements,
} from '../src/scene/scene'
import { wrapText } from '../src/scene/wrap'

const rect = (x = 10, y = 20, id = 'a') => createElement('rectangle', { x, y }, { x: x + 100, y: y + 50 }, { id })
const ids = (list: { id: string }[]) => list.map((el) => el.id)

describe('add, move, delete', () => {
  it('puts the element on top without changing the old list', () => {
    const before = [rect()]
    expect(ids(addElement(before, rect(0, 0, 'b')))).toEqual(['a', 'b'])
    expect(before).toHaveLength(1)
  })

  it('normalises a drag up and to the left', () => {
    const el = createElement('rectangle', { x: 50, y: 40 }, { x: 10, y: 5 })
    expect(el).toMatchObject({ x: 10, y: 5, width: 40, height: 35 })
  })

  it('moves only the named elements and bumps their version', () => {
    const [a, b] = moveElements([rect(), rect(0, 0, 'b')], ['a'], 5, -5)
    expect(a).toMatchObject({ x: 15, y: 15, version: 2 })
    expect(b).toMatchObject({ x: 0, y: 0, version: 1 })
  })

  it('keeps path points relative to the box', () => {
    const line = createPath('line', [{ x: 30, y: 10 }, { x: 10, y: 40 }])
    expect(line).toMatchObject({ x: 10, y: 10, width: 20, height: 30 })
    expect(line.points).toEqual([{ x: 20, y: 0 }, { x: 0, y: 30 }])
  })
})

describe('hit testing', () => {
  const outer = createElement('rectangle', { x: 0, y: 0 }, { x: 400, y: 400 }, { id: 'outer' })
  const inner = createElement('ellipse', { x: 100, y: 100 }, { x: 200, y: 200 }, { id: 'inner' })

  it('reaches a shape inside a bigger empty one, even when the big one is on top', () => {
    expect(hitTest([inner, outer], { x: 150, y: 150 })?.id).toBe('inner')
    expect(hitTest([inner, outer], { x: 0, y: 200 }, 4)?.id).toBe('outer')
  })

  it('lets a filled shape cover what is under it', () => {
    expect(hitTest([inner, { ...outer, fill: 'ink-1' }], { x: 150, y: 150 })?.id).toBe('outer')
  })

  it('picks lines by distance and skips deleted elements', () => {
    const line = createPath('line', [{ x: 0, y: 0 }, { x: 100, y: 100 }], { id: 'line' })
    expect(hitTest([line], { x: 52, y: 50 }, 4)?.id).toBe('line')
    expect(hitTest([line], { x: 90, y: 10 }, 4)).toBeNull()
    expect(hitTest(deleteElements([line], ['line']), { x: 50, y: 50 }, 4)).toBeNull()
  })

  it('selects only what a marquee fully contains', () => {
    expect(ids(elementsWithin([outer, inner], { x: 50, y: 50, width: 200, height: 200 }))).toEqual(['inner'])
  })
})

describe('resize and rotate', () => {
  it('drags a corner and keeps the opposite one fixed', () => {
    expect(resizeElement(rect(), 'se', { x: 210, y: 120 })).toMatchObject({ x: 10, y: 20, width: 200, height: 100 })
  })

  it('keeps the opposite corner fixed on a rotated element', () => {
    const el = { ...rect(), angle: Math.PI / 6 }
    const anchor = rotate({ x: el.x, y: el.y }, centre(el), el.angle)
    const next = resizeElement(el, 'se', { x: 260, y: 190 })
    const after = rotate({ x: next.x, y: next.y }, centre(next), next.angle)
    expect(after.x).toBeCloseTo(anchor.x)
    expect(after.y).toBeCloseTo(anchor.y)
  })

  it('mirrors path points when dragged past the other side', () => {
    const path = createPath('freedraw', [{ x: 0, y: 0 }, { x: 10, y: 10 }])
    const next = resizeElement(path, 'e', { x: -10, y: 0 })
    expect(next).toMatchObject({ x: -10, width: 10 })
    expect(next.points).toEqual([{ x: 10, y: 0 }, { x: 0, y: 10 }])
  })

  it('gives lines end handles and moves one end', () => {
    const line = createPath('line', [{ x: 0, y: 0 }, { x: 100, y: 0 }])
    expect(handlesFor([line]).map((h) => h.handle)).toEqual(['start', 'end'])
    expect(worldPoints(moveEnd(line, 'end', { x: 0, y: 50 }))).toEqual([{ x: 0, y: 0 }, { x: 0, y: 50 }])
  })

  it('scales a group from the opposite corner', () => {
    const [a, b] = scaleGroup([rect(0, 0), rect(100, 50, 'b')], 'se', { x: 400, y: 200 })
    expect(a).toMatchObject({ x: 0, y: 0, width: 200, height: 100 })
    expect(b).toMatchObject({ x: 200, y: 100, width: 200, height: 100 })
  })

  it('rotates around a shared centre', () => {
    const [a] = rotateElements([rect(0, 0)], { x: 0, y: 0 }, Math.PI)
    expect(a.x).toBeCloseTo(-100)
    expect(a.y).toBeCloseTo(-50)
    expect(a.angle).toBeCloseTo(Math.PI)
  })

  it('snaps a line to 15 degree steps', () => {
    expect(snapAngle({ x: 0, y: 0 }, { x: 100, y: 4 }).y).toBeCloseTo(0)
  })
})

describe('groups, copies and layers', () => {
  const three = [rect(0, 0, 'a'), rect(0, 0, 'b'), rect(0, 0, 'c')]

  it('selects a whole group and ungroups it', () => {
    const grouped = groupElements(three, ['a', 'b'])
    expect(expandGroups(grouped, ['a'])).toEqual(['a', 'b'])
    expect(expandGroups(ungroupElements(grouped, ['a', 'b']), ['a'])).toEqual(['a'])
  })

  it('gives copies new ids and a group of their own', () => {
    const grouped = groupElements(three, ['a', 'b'])
    const copies = cloneElements(grouped.slice(0, 2), { x: 10, y: 10 })
    expect(copies[0].id).not.toBe('a')
    expect(copies[0].groupIds).toEqual(copies[1].groupIds)
    expect(copies[0].groupIds).not.toEqual(grouped[0].groupIds)
  })

  it('reorders layers', () => {
    expect(ids(reorder(three, ['a'], 'front'))).toEqual(['b', 'c', 'a'])
    expect(ids(reorder(three, ['c'], 'back'))).toEqual(['c', 'a', 'b'])
    expect(ids(reorder(three, ['a', 'b'], 'forward'))).toEqual(['c', 'a', 'b'])
    expect(ids(reorder(three, ['b', 'c'], 'backward'))).toEqual(['b', 'c', 'a'])
  })
})

describe('history', () => {
  it('undoes and redoes', () => {
    const before = [rect()]
    const after = moveElements(before, ['a'], 5, 0)
    const back = undo(record(emptyHistory, before), after)!
    expect(back.elements).toBe(before)
    expect(redo(back.history, back.elements)!.elements).toBe(after)
    expect(undo(emptyHistory, after)).toBeNull()
  })

  it('forgets the redo branch after a new change', () => {
    const back = undo(record(emptyHistory, []), [rect()])!
    expect(record(back.history, back.elements).future).toEqual([])
  })
})

describe('serialise, restore, clipboard', () => {
  const text = createElement('text', { x: 0, y: 0 }, { x: 10, y: 10 }, { id: 't', text: 'hi', fontSize: 24 })
  const line = createPath('arrow', [{ x: 0, y: 0 }, { x: 5, y: 5 }], { id: 'l' })

  it('round-trips a scene', () => {
    const scene = createScene()
    scene.elements = [rect(), text, line]
    scene.appState = { scrollX: 12, scrollY: -3, zoom: 2 }
    expect(restore(serialize(scene))).toEqual({ scene, complete: true })
  })

  it('does not store deleted elements', () => {
    const scene = createScene()
    scene.elements = deleteElements([rect()], ['a'])
    expect(restore(serialize(scene))?.scene.elements).toEqual([])
  })

  it('does not store a text box with nothing in it', () => {
    const scene = createScene()
    scene.elements = [{ ...text, text: '  ' }]
    expect(restore(serialize(scene))?.scene.elements).toEqual([])
  })

  it('rejects what it cannot read', () => {
    expect(restore('not json')).toBeNull()
    expect(restore('null')).toBeNull()
    expect(restore(JSON.stringify({ ...createScene(), version: 2 }))).toBeNull()
  })

  it('drops broken elements and says so', () => {
    const broken = [rect(), { id: 'broken' }, { ...line, points: undefined }]
    const result = restore(JSON.stringify({ ...createScene(), elements: broken }))
    expect(ids(result!.scene.elements)).toEqual(['a'])
    expect(result?.complete).toBe(false)
  })

  it('reads back only its own clipboard text', () => {
    expect(fromClipboard(toClipboard([text]))).toEqual([text])
    expect(fromClipboard('hello')).toEqual([])
    expect(fromClipboard('{"elements":[]}')).toEqual([])
  })

  it('wraps text, splitting only words that cannot fit', () => {
    expect(wrapText('one two three\nabcdefghij', 7, (s) => s.length)).toEqual(['one two', 'three', 'abcdefg', 'hij'])
  })
})

describe('view', () => {
  it('keeps the point under the pointer still while zooming', () => {
    const view = panBy({ scrollX: 0, scrollY: 0, zoom: 1 }, 30, 40)
    const anchor = { x: 200, y: 100 }
    expect(screenToWorld(anchor, zoomAt(view, anchor, 3))).toEqual(screenToWorld(anchor, view))
  })

  it('limits the zoom', () => {
    const view = { scrollX: 0, scrollY: 0, zoom: 1 }
    expect(zoomAt(view, { x: 0, y: 0 }, 1000).zoom).toBe(30)
    expect(zoomAt(view, { x: 0, y: 0 }, 0).zoom).toBe(0.1)
  })
})
