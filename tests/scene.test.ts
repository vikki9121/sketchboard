import { describe, expect, it } from 'vitest'
import { panBy, screenToWorld, zoomAt } from '../src/canvas/view'
import {
  addElement,
  createElement,
  createScene,
  deleteElement,
  hitTest,
  moveElement,
  restore,
  serialize,
} from '../src/scene/scene'

const rect = (x = 10, y = 20, id = 'a') => createElement('rectangle', { x, y }, { x: x + 100, y: y + 50 }, { id })

describe('add', () => {
  it('puts the element on top without changing the old list', () => {
    const before = [rect()]
    const after = addElement(before, rect(0, 0, 'b'))
    expect(after.map((el) => el.id)).toEqual(['a', 'b'])
    expect(before).toHaveLength(1)
  })

  it('normalises a drag up and to the left', () => {
    const el = createElement('rectangle', { x: 50, y: 40 }, { x: 10, y: 5 })
    expect(el).toMatchObject({ x: 10, y: 5, width: 40, height: 35 })
  })
})

describe('move', () => {
  it('moves only the named element and bumps its version', () => {
    const [a, b] = moveElement([rect(), rect(0, 0, 'b')], 'a', 5, -5)
    expect(a).toMatchObject({ x: 15, y: 15, version: 2 })
    expect(b).toMatchObject({ x: 0, y: 0, version: 1 })
  })
})

describe('delete and hit test', () => {
  const stack = [rect(0, 0, 'bottom'), rect(0, 0, 'top')]

  it('picks the topmost element', () => {
    expect(hitTest(stack, { x: 5, y: 5 })?.id).toBe('top')
    expect(hitTest(stack, { x: 500, y: 5 })).toBeNull()
  })

  it('skips deleted elements', () => {
    expect(hitTest(deleteElement(stack, 'top'), { x: 5, y: 5 })?.id).toBe('bottom')
  })
})

describe('serialise and restore', () => {
  it('round-trips a scene', () => {
    const scene = createScene()
    scene.elements = [rect()]
    scene.appState = { scrollX: 12, scrollY: -3, zoom: 2 }
    expect(restore(serialize(scene))).toEqual({ scene, complete: true })
  })

  it('does not store deleted elements', () => {
    const scene = createScene()
    scene.elements = deleteElement([rect()], 'a')
    expect(restore(serialize(scene))?.scene.elements).toEqual([])
  })

  it('rejects what it cannot read', () => {
    expect(restore('not json')).toBeNull()
    expect(restore('null')).toBeNull()
    expect(restore(JSON.stringify({ ...createScene(), version: 2 }))).toBeNull()
  })

  it('drops broken elements and says so', () => {
    const text = JSON.stringify({ ...createScene(), elements: [rect(), { id: 'broken' }] })
    const result = restore(text)
    expect(result?.scene.elements.map((el) => el.id)).toEqual(['a'])
    expect(result?.complete).toBe(false)
  })
})

describe('view', () => {
  it('keeps the point under the pointer still while zooming', () => {
    const view = panBy({ scrollX: 0, scrollY: 0, zoom: 1 }, 30, 40)
    const anchor = { x: 200, y: 100 }
    const zoomed = zoomAt(view, anchor, 3)
    expect(screenToWorld(anchor, zoomed)).toEqual(screenToWorld(anchor, view))
  })

  it('limits the zoom', () => {
    const view = { scrollX: 0, scrollY: 0, zoom: 1 }
    expect(zoomAt(view, { x: 0, y: 0 }, 1000).zoom).toBe(30)
    expect(zoomAt(view, { x: 0, y: 0 }, 0).zoom).toBe(0.1)
  })
})
