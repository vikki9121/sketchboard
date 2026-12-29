# Sketchboard

A personal hand-drawn whiteboard that runs entirely in the browser. The plan is in [`replica/`](replica/).

## Run

Needs Node 22.12 or newer.

```
npm install
npm run dev
```

Open the address it prints. The component page is at `/design`.

| Tool | Keys |
| --- | --- |
| Hand, Select | `H`, `V` or `1` |
| Rectangle, Diamond, Ellipse | `R` or `2`, `D` or `3`, `O` or `4` |
| Arrow, Line, Draw | `A` or `5`, `L` or `6`, `P` or `7` |
| Text, Sticky note, Eraser | `T` or `8`, `N` or `9`, `E` or `0` |
| Frame | `F`; moving a frame takes what is inside it |
| Bucket fill, laser pointer | `B`, `K` |
| Insert image | `I`, paste, or drop a file on the board |
| Keep the tool after using it | `Q` |

| Action | How |
| --- | --- |
| Edit text, a sticky note or a shape's label | Double-click it, or select it and press `Enter`; `Esc` or `Ctrl+Enter` to finish |
| Attach an arrow | Start or end it on a shape; it follows when the shape moves |
| Open, save to a file | `Ctrl+O`, `Ctrl+S` |
| Export PNG, SVG, PDF or PowerPoint, or copy | `Ctrl+Shift+E`; PDF and PowerPoint can have one page per frame |
| Draw to shape | With the pencil, turn on Draw to shape |
| Import a Mermaid flowchart, embed a web page | Main menu, More tools; double-click an embed to load and use it |
| Tamil or English | Main menu, Language |
| Grow a flowchart | Select a shape and press `Ctrl` with an arrow key |
| Present frames | Main menu, Present frames; arrow keys or `Space` move, `Esc` stops. Order: top row first, left to right |
| Command palette | `Ctrl+/` |
| Find text | `Ctrl+F`; `Enter` and `Shift+Enter` step through |
| Link to a web address or another element | `Ctrl+K`, then click the round badge to follow it |
| Grid and snap | `Ctrl+'`; hold `Ctrl` while dragging to place freely |
| Library, minimap | Button at the top right; main menu, View |
| Select several | Drag a box around them, `Shift`+click, or `Ctrl+A` |
| Resize, rotate | Drag the handles; `Shift` keeps proportions or snaps the angle |
| Undo, redo | `Ctrl+Z`, `Ctrl+Shift+Z` or `Ctrl+Y` |
| Copy, cut, paste, duplicate | `Ctrl+C`, `Ctrl+X`, `Ctrl+V`, `Ctrl+D` |
| Group, ungroup | `Ctrl+G`, `Ctrl+Shift+G` |
| Layer order | `Ctrl+[` and `Ctrl+]`; add `Shift` to go to the back or front |
| Delete | `Delete` or `Backspace` |
| Pan | Hold `Space` and drag, the hand tool, or middle-button drag |
| Zoom | Mouse wheel or pinch |

On a Mac, use `Cmd` for `Ctrl`.

Drawings are saved in this browser only, and clearing site data deletes them. Save to a file to keep a copy.

## Files

Save writes an `.excalidraw` file. Open reads that, and also PNG or SVG exports made with **Include drawing data** on.
Only the top level of the `.excalidraw` format is publicly documented, so the element fields have not been checked
against a specification or the original app. Dashed strokes, frames and embeds are not supported.

## Offline

A built copy (`npm run build`, then hosted or previewed) keeps itself in the browser and opens without a network.
The development server does not. Libraries are kept in the browser too; export them to keep a copy.

## Test

```
npm test
npx playwright install chromium
npm run test:e2e
```

The browser test builds the app itself and uses port 4173.

## Build

```
npm run build
npm run preview
```

The output is in `dist/`. `BASE_PATH` sets the folder the site is served from and defaults to `/`.

## Deploy

### GitHub Pages

1. Create a repository on GitHub and push the `main` branch to it.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Open **Actions → Deploy to GitHub Pages** and choose **Run workflow**. Later pushes to `main` deploy by themselves.

The workflow sets `BASE_PATH` for you.

### Netlify

Import the repository with build command `npm run build` and publish directory `dist`. Leave `BASE_PATH` unset.
