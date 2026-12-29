/** Mermaid flowcharts turned into shapes and arrows. Other diagram kinds are not read. */
import { centre } from './geometry'
import { createElement, fitPoints } from './scene'
import type { Element, ElementType } from './types'

interface Node {
  id: string
  text: string
  type: ElementType
  rounded: boolean
}

interface Edge {
  from: string
  to: string
  label: string
  arrow: boolean
}

// Longer brackets first, so that "((" is not read as "("
const SHAPES: [string, string, ElementType, boolean][] = [
  ['((', '))', 'ellipse', false],
  ['([', '])', 'rectangle', true],
  ['[(', ')]', 'rectangle', true],
  ['[[', ']]', 'rectangle', false],
  ['{{', '}}', 'rectangle', false],
  ['{', '}', 'diamond', false],
  ['[', ']', 'rectangle', false],
  ['(', ')', 'rectangle', true],
  ['>', ']', 'rectangle', false],
]

const clean = (text: string) => text.trim().replace(/^"(.*)"$/, '$1').replace(/<br\s*\/?>/gi, '\n')

export function parseMermaid(source: string) {
  const lines = source
    .split(/\n|;/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('%%') && !line.startsWith('```'))
  const header = /^(?:graph|flowchart)(?:\s+(TB|TD|BT|LR|RL))?$/.exec(lines[0] ?? '')
  if (!header) return null

  const nodes = new Map<string, Node>()
  const edges: Edge[] = []
  let skipped = 0

  for (const line of lines.slice(1)) {
    if (/^(subgraph|end|style|classDef|class|click|linkStyle|direction)\b/.test(line)) {
      skipped++
      continue
    }
    let rest = line
    const readNode = () => {
      const id = /^\s*([\p{L}\p{N}_]+)/u.exec(rest)
      if (!id) return null
      rest = rest.slice(id[0].length)
      const node = nodes.get(id[1]) ?? { id: id[1], text: id[1], type: 'rectangle' as ElementType, rounded: false }
      for (const [open, close, type, rounded] of SHAPES) {
        if (!rest.startsWith(open)) continue
        const end = rest.indexOf(close, open.length)
        if (end < 0) continue
        Object.assign(node, { text: clean(rest.slice(open.length, end)), type, rounded })
        rest = rest.slice(end + close.length)
        break
      }
      rest = rest.replace(/^:::\w+/, '')
      nodes.set(node.id, node)
      return node
    }

    let from = readNode()
    while (from && rest.trim()) {
      // "-- words -->" and "-->|words|" are both ways of labelling
      const worded = /^\s*(?:--|==|-\.)\s+(.+?)\s+(-->|---|==>|===|\.->|\.-)/.exec(rest)
      const plain = /^\s*(<-->|-->|---|-\.->|-\.-|==>|===|--x|--o)\s*(?:\|([^|]*)\|)?/.exec(rest)
      const link = worded ?? plain
      if (!link) break
      rest = rest.slice(link[0].length)
      const to = readNode()
      if (!to) break
      const stem = worded ? worded[2] : plain![1]
      edges.push({ from: from.id, to: to.id, label: clean((worded ? worded[1] : plain![2]) ?? ''), arrow: /[>xo]$/.test(stem) })
      from = to
    }
    if (!from || rest.trim()) skipped++
  }
  return { direction: header[1] ?? 'TD', nodes: [...nodes.values()], edges, skipped }
}

/** Each node goes one rank past the furthest node leading to it; edges that close a loop are ignored. */
function ranks(nodes: Node[], edges: Edge[]) {
  const forward: Edge[] = []
  const state = new Map<string, 'open' | 'done'>()
  const visit = (id: string) => {
    state.set(id, 'open')
    for (const edge of edges.filter((e) => e.from === id)) {
      if (state.get(edge.to) === 'open') continue
      forward.push(edge)
      if (!state.has(edge.to)) visit(edge.to)
    }
    state.set(id, 'done')
  }
  for (const node of nodes) if (!state.has(node.id)) visit(node.id)

  const rank = new Map(nodes.map((n) => [n.id, 0]))
  for (let pass = 0; pass < nodes.length; pass++) {
    for (const e of forward) rank.set(e.to, Math.max(rank.get(e.to)!, rank.get(e.from)! + 1))
  }
  return rank
}

const FONT = 20
const GAP = 60

export function fromMermaid(source: string): { elements: Element[]; skipped: number } | null {
  const chart = parseMermaid(source)
  if (!chart?.nodes.length) return null
  const { nodes, edges, direction } = chart
  const across = direction === 'LR' || direction === 'RL'
  const rank = ranks(nodes, edges)
  const rows: Node[][] = []
  for (const node of nodes) (rows[rank.get(node.id)!] ??= []).push(node)
  if (direction === 'BT' || direction === 'RL') rows.reverse()

  const size = (node: Node) => {
    const lines = node.text.split('\n')
    const width = Math.max(140, Math.max(...lines.map((l) => l.length)) * FONT * 0.45 + 40)
    const height = Math.max(70, lines.length * FONT * 1.25 + 30)
    const roomy = node.type === 'diamond' || node.type === 'ellipse'
    return roomy ? { width: width * 1.3, height: height * 1.4 } : { width, height }
  }

  const shapes = new Map<string, Element>()
  let along = 0
  for (const row of rows.filter(Boolean)) {
    const sizes = row.map(size)
    const depth = Math.max(...sizes.map((s) => (across ? s.width : s.height)))
    const breadth = sizes.reduce((sum, s) => sum + (across ? s.height : s.width), 0) + GAP * (row.length - 1)
    let beside = -breadth / 2
    row.forEach((node, i) => {
      const { width, height } = sizes[i]
      const x = across ? along + (depth - width) / 2 : beside
      const y = across ? beside : along + (depth - height) / 2
      shapes.set(
        node.id,
        createElement(node.type, { x, y }, { x: x + width, y: y + height }, {
          text: node.text,
          fontSize: FONT,
          rounded: node.rounded,
        }),
      )
      beside += (across ? height : width) + GAP
    })
    along += depth + GAP * 1.5
  }

  const links = edges
    .filter((e) => e.from !== e.to)
    .flatMap((edge) => {
      const a = shapes.get(edge.from)!
      const b = shapes.get(edge.to)!
      const ends = [centre(a), centre(b)]
      const arrow: Element = {
        ...createElement(edge.arrow ? 'arrow' : 'line', ends[0], ends[1]),
        ...fitPoints(ends),
        startBinding: a.id,
        endBinding: b.id,
      }
      if (!edge.label) return [arrow]
      const x = (ends[0].x + ends[1].x) / 2 + 8
      const y = (ends[0].y + ends[1].y) / 2 - 12
      const width = edge.label.length * 8
      return [arrow, createElement('text', { x, y }, { x: x + width, y: y + 20 }, { text: edge.label, fontSize: 16 })]
    })
  return { elements: [...links, ...shapes.values()], skipped: chart.skipped }
}
