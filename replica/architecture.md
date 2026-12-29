# Architecture: Sketchboard

Written from `recon.md` (inferred data model), `features.csv` and the starter prompt, because the original
architecture file was not available. Edit it freely; the code follows it.

## 1. Stack

| Concern | Choice |
| --- | --- |
| Build | Vite, TypeScript (strict) |
| UI | React |
| Drawing | Canvas 2D, rough.js for the sketchy stroke |
| State | Zustand |
| Persistence | IndexedDB (no wrapper library) |
| Icons / fonts | Lucide, Inter and Caveat via `@fontsource` |
| Tests | Vitest (logic), Playwright (browser) |
| Hosting | Static files only: GitHub Pages or Netlify. No backend |

## 2. Data format

```ts
type ElementType =
  | 'rectangle' | 'diamond' | 'ellipse' | 'arrow' | 'line'
  | 'freedraw' | 'text' | 'sticky' | 'image' | 'frame'

interface Element {
  id: string
  type: ElementType
  x: number            // top left, world coordinates
  y: number
  width: number        // never negative
  height: number
  angle: number        // radians, around the centre
  stroke: string       // token name ('ink-1'..'ink-6') or a CSS colour
  fill: string         // same, or 'transparent'
  fillStyle: 'hachure' | 'cross-hatch' | 'solid'
  strokeWidth: number
  roughness: number
  opacity: number      // 0 to 100
  seed: number         // keeps the sketchy stroke stable between redraws
  version: number      // bumped on every change
  isDeleted: boolean
  groupIds: string[]   // innermost group first
  points?: { x: number; y: number }[]  // arrow, line, freedraw: relative to x and y
  text?: string        // text and sticky
  fontSize?: number    // text and sticky
  rounded?: boolean    // rectangle and diamond
  startBinding?: string  // arrow: id of the element the end is attached to
  endBinding?: string
  fileId?: string      // image: key in files
  link?: string        // web address, or '#element:<id>'; the page shown by an 'embed'
}

interface Scene {
  type: 'sketchboard'
  version: 1
  elements: Element[]  // array order is layer order, last is on top
  appState: { scrollX: number; scrollY: number; zoom: number }
  files: Record<string, { mimeType: string; dataURL: string }>
}
```

- Screen position = `(world + scroll) * zoom`.
- Colours are stored as token names so a drawing stays readable when the theme changes.
- A frame's `text` is its name. What lies wholly inside a frame belongs to it; nothing is stored on the elements.
- The library is stored under its own key as `.excalidrawlib` text. `build/offline.ts` writes the service worker.
- `text` and `fontSize` on a shape are its label. `appState.background` is the canvas colour.
- Save writes `.excalidraw`, converted in `src/scene/excalidraw.ts`.
- Colours may also be `tint-1`..`tint-6`: the ink mixed into the background.
- Undo keeps earlier element arrays in memory (100 steps); history is not saved.
- Deleted elements are not written to storage.

## 3. Modules

```
src/scene/      pure scene logic: types, add, move, delete, hit test, serialise, restore
src/canvas/     view maths, rendering, pointer and keyboard input
src/store/      Zustand stores (scene and tools, theme)
src/persist/    IndexedDB and debounced autosave
src/ui/         primitives from design/components.md
src/pages/      editor and /design
```

The scene logic imports nothing from React, the DOM or the store.

## 4. Persistence

One record in IndexedDB holds the serialised scene. It is saved shortly after the last change and again when the
page is hidden. A stored record that cannot be read is copied to a backup key before anything overwrites it.

## 5. Build order

| Phase | Contents |
| --- | --- |
| 1 | Design primitives and `/design`, infinite canvas with pan and zoom, rectangle, select and move, delete, autosave, welcome screen, light and dark theme, Pages deploy, tests |
| 2 | Diamond, ellipse, line, arrow, free-draw, text, sticky, eraser, resize and rotate, multi-select and group, undo/redo, copy/paste/duplicate, properties panel, lock tool, all tool shortcuts |
| 3 | Save and open a file, export PNG and SVG, copy image, export dialog, arrow binding, text inside shapes, images, reset canvas, canvas background |
| 4 | Library (with import/export), command palette, find, links, frames, grid and snap, minimap, offline (PWA) |
| Later | Remaining `could` rows |
| 5 | Sharing and live collaboration with end-to-end encryption. Kept for last (decided 2026-12-29). Needs a server, so it breaks "static only": decide first |

A phase starts only when asked for.

## 6. Risks

- **Browser storage is not permanent.** Clearing site data deletes drawings and the library; save or export to keep them.
- **Two tabs** on the same site share one record: the last save wins.
- **Hit testing and transforms** get harder with rotation and arrow binding; keep them in `src/scene/` with tests.
- **File compatibility:** `features.csv` asks for `.excalidraw` JSON in phase 3. `Scene` is Sketchboard's own shape, so
  opening and saving that format needs a converter, written from public documentation only.
- **Undo/redo** must be designed over `version` and `isDeleted` before collaboration.
