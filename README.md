# Sketchboard

A personal hand-drawn whiteboard that runs entirely in the browser. The plan is in [`replica/`](replica/).

## Run

Needs Node 22.12 or newer.

```
npm install
npm run dev
```

Open the address it prints. The component page is at `/design`.

| Action | How |
| --- | --- |
| Rectangle | `R` or `2`, then drag |
| Select and move | `V` or `1`, then click or drag |
| Delete | `Delete` or `Backspace`, or the bin button |
| Pan | Hold `Space` and drag, the hand tool (`H`), or middle-button drag |
| Zoom | Mouse wheel or pinch |

Drawings are saved in this browser only. Clearing site data deletes them.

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
