import { describe, expect, it } from 'vitest'
import { buildPptx } from '../src/export/pptx'
import { crc32, zip } from '../src/export/zip'
import { embedLink, playerUrl } from '../src/scene/embed'
import { fromExcalidraw, toExcalidraw } from '../src/scene/excalidraw'
import { fromMermaid, parseMermaid } from '../src/scene/mermaid'
import { recognise } from '../src/scene/recognize'
import { createElement } from '../src/scene/scene'
import type { Point } from '../src/scene/types'

/** A hand-drawn outline through the corners, with a little wobble. */
const through = (corners: [number, number][]): Point[] =>
  corners.slice(1).flatMap(([x, y], i) => {
    const [px, py] = corners[i]
    return Array.from({ length: 12 }, (_, j) => ({ x: px + ((x - px) * j) / 12 + (j % 2), y: py + ((y - py) * j) / 12 }))
  })

describe('draw to shape', () => {
  it('knows rectangles, diamonds, ellipses and straight lines', () => {
    expect(recognise(through([[0, 0], [200, 0], [200, 100], [0, 100], [0, 4]]))?.type).toBe('rectangle')
    expect(recognise(through([[100, 0], [200, 60], [100, 120], [0, 60], [97, 2]]))?.type).toBe('diamond')
    const oval = Array.from({ length: 50 }, (_, i) => ({
      x: 100 * Math.cos((i / 49) * 2 * Math.PI),
      y: 60 * Math.sin((i / 49) * 2 * Math.PI),
    }))
    expect(recognise(oval)?.type).toBe('ellipse')
    expect(recognise(through([[0, 0], [300, 40]]))?.type).toBe('line')
  })

  it('leaves scribbles and small marks alone', () => {
    expect(recognise(through([[0, 0], [100, 80], [200, 0], [300, 80]]))).toBeNull()
    expect(recognise(through([[0, 0], [5, 5]]))).toBeNull()
  })
})

describe('mermaid', () => {
  const source = `flowchart TD
    %% a comment
    A[Start] --> B{Works?}
    B -->|yes| C((Done))
    B -- no --> D["Fix it"] --> B
    style A fill:red`

  it('reads shapes, labels and chains', () => {
    const chart = parseMermaid(source)!
    expect(chart.nodes.map((n) => [n.id, n.text, n.type])).toEqual([
      ['A', 'Start', 'rectangle'],
      ['B', 'Works?', 'diamond'],
      ['C', 'Done', 'ellipse'],
      ['D', 'Fix it', 'rectangle'],
    ])
    expect(chart.edges.map((e) => `${e.from}${e.to}${e.label}`)).toEqual(['AB', 'BCyes', 'BDno', 'DB'])
    expect(chart.skipped).toBe(1)
  })

  it('lays ranks out without overlap, even with a loop', () => {
    const { elements } = fromMermaid(source)!
    const shapes = elements.filter((el) => el.type !== 'arrow' && !['yes', 'no'].includes(el.text ?? ''))
    const [a, b, c, d] = shapes
    expect(b.y).toBeGreaterThan(a.y + a.height)
    expect(c.y).toBeGreaterThan(b.y + b.height)
    expect(c.x + c.width <= d.x || d.x + d.width <= c.x).toBe(true)
    expect(elements.filter((el) => el.type === 'arrow')).toHaveLength(4)
  })

  it('refuses other text', () => {
    expect(fromMermaid('sequenceDiagram\n A->>B: hi')).toBeNull()
    expect(fromMermaid('')).toBeNull()
  })
})

describe('embed', () => {
  it('takes https pages from elsewhere only', () => {
    expect(embedLink('example.com/page')).toBe('https://example.com/page')
    for (const bad of ['http://example.com', 'javascript:alert(1)', 'data:text/html,x', 'words', '']) {
      expect(embedLink(bad)).toBeNull()
    }
    expect(embedLink('https://me.github.io/other', 'https://me.github.io')).toBeNull()
  })

  it('uses the video player for video pages', () => {
    for (const link of ['https://youtu.be/abc_1', 'https://www.youtube.com/watch?v=abc_1', 'https://youtube.com/shorts/abc_1']) {
      expect(playerUrl(link)).toBe('https://www.youtube-nocookie.com/embed/abc_1')
    }
    expect(playerUrl('https://vimeo.com/123')).toBe('https://player.vimeo.com/video/123')
  })

  it('is kept in .excalidraw files, and dropped when unsafe', () => {
    const el = createElement('embed', { x: 0, y: 0 }, { x: 10, y: 10 }, { link: 'https://example.com/' })
    const text = toExcalidraw({ elements: [el], files: {}, background: 'bg' })
    expect(JSON.parse(text).elements[0].type).toBe('embeddable')
    expect(fromExcalidraw(text)!.elements[0]).toMatchObject({ type: 'embed', link: el.link })
    expect(fromExcalidraw(text.replace('https://example.com/', 'mailto:a@b.co'))!.elements).toEqual([])
  })
})

describe('pptx', () => {
  it('stores entries with their checksums', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    const bytes = zip([{ name: 'a.txt', data: 'hello' }])
    expect(new TextDecoder().decode(bytes)).toContain('a.txthello')
  })

  it('has a slide for each picture', () => {
    const slide = { png: new Uint8Array([1, 2, 3]), width: 100, height: 100, background: 'FFFFFF' }
    const text = new TextDecoder().decode(buildPptx([slide, slide], ['000000', 'FFFFFF']))
    expect(text).toContain('ppt/slides/slide2.xml')
    expect(text).not.toContain('slide3.xml')
  })
})
