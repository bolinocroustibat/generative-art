# Explorer: canvas the size of the window

Status: todo

## Context

The canvas size comes from `getCanvasDimensions()` (`helpers/canvasDimensions.ts`), which returns
`CANVAS_WIDTH` x `CANVAS_HEIGHT` from `settings.ts` (1500 x 960 today), and the window size only when
those constants are missing. The explorer (`index.html`) therefore shows every sketch at 1500 x 960,
whatever the screen. It should fill the window instead, while `dev.html` and the smoke check keep
the size from `settings.ts` (thumbnails must not change).

Every sketch sizes its canvas through `getCanvasDimensions()`, directly or through a helper
(`caritas`, `lavita`, `nata`, `orderco`, `sansa`, `tela`, `tratra`, `kaiovodo/kaiovodo.ts`), so one
change in that helper reaches all of them.

## Approach

- `helpers/canvasDimensions.ts` — return `window.innerWidth` x `window.innerHeight` when the page
  asks for it, else today's behaviour. How the page asks: a flag that `explorer.ts` sets before
  `loadAlgorithm()` (for example `document.documentElement.dataset.canvas = "window"`), so the URL
  stays as it is; or a `?size=window` query, which `dev.html` could use too. Pick one.
- Pixel density: 920 sketches call `pixelDensity(2)`. On a 2560 x 1440 window that is ~15 million
  pixels, against ~5.8 million at 1500 x 960 x 2, and heavy sketches get much slower. Cap the pixel
  count in the explorer: a helper (`maxPixelDensity()` or a check inside `getCanvasDimensions`) that
  lowers the density to 1 above a threshold. Sketches pass a literal to `pixelDensity`, so this
  needs a shared entry point; find the smallest change before editing ~1000 files (for example,
  overriding `p.pixelDensity` once in `loadAlgorithm` or through a p5 hook, if p5 2.x allows it).
- Resizing: no sketch handles `windowResized`. In the explorer, reload the page after the window
  stops changing size (debounced `resize` listener, ~500 ms), keeping the URL.
- `style.css` / `explorer.css` — no scrollbars and no margin on the explorer page
  (`overflow: hidden` on its body), so the canvas fills the window exactly.
- `README.md` / `AGENTS.md` — one line: the explorer fills the window, `dev.html` uses `settings.ts`.

## Known limits

- Many sketches were tuned for 1500 x 960. Some draw in a fixed space (`960 x 960`) and will show
  margins or be cropped; others spread their elements over the width and height and will look
  different. Look at a sample before deciding whether some need a fixed size (a list in the plugin
  that builds `virtual:algorithms`, for example `fixedSize: true`).
- A sketch that saves with `s` saves at the window size, not at 1500 x 960.

## Verification

1. `bun run check`.
2. `bun scripts/smoke.ts paper tratrab gova kaiovodo` — `dev.html` unchanged, same thumbnails.
3. `bun run dev`, open `/` with a few window sizes (Playwright viewports 1280 x 800, 1920 x 1080,
   2560 x 1440): the canvas fills the window, no scrollbar, the panel stays on top.
4. Resize the window: the page reloads once the resize ends, with the same algorithm and palette.
5. Time a heavy sketch at 2560 x 1440 with and without the density cap.
6. Look at ~30 random algorithms at 1920 x 1080 and list the ones that look broken.
