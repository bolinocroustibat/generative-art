# Explorer page: random algorithm and palette, with a plain HTML panel

Status: todo

## Context

Today the sketch on screen is fixed by `CURRENT_ALGORITHM` in `settings.ts` (or `?algorithm=` in dev).
The goal is a page that shows a random algorithm with a random palette on every reload, plus a small
panel to pick the algorithm and the palette, or draw them at random. `settings.ts` must keep working
by hand for local tests.

The panel is plain HTML rather than Tweakpane: Tweakpane's lists have no search, which matters with
~960 algorithms and thousands of palettes, while `<input list>` + `<datalist>` gives native
autocomplete with no dependency. Tweakpane would be worth it only if sketches later expose
parameters (sliders).

## Approach

**A separate page, `explorer.html`, rather than changing `index.html`.** `index.html`, `main.ts` and
`settings.ts` keep their behaviour (manual tests, smoke check). The new page has its own entry.

**One sketch per page load.** Every sketch starts itself with `new p5(sketch)` on import, and several
of them keep module state, so swapping sketches in place is fragile. The panel writes
`?algorithm=<id>&palette=<name>` into the URL and reloads. With no parameter, the page draws both at
random. A URL is then a shareable, bookmarkable piece.

### Files

- `explorer.html` (new) — same shell as `index.html`, loads `explorer.ts`.
- `explorer.ts` (new):
  - list of algorithm ids from `virtual:algorithms` (below); random pick when `?algorithm=` is
    missing or unknown, then `history.replaceState` so the URL shows what is on screen;
  - palette: `?palette=<name>`, `own` (the algorithm's palette), or random among
    `Object.keys(colorPalettes)` (`data/colorsPalettes.ts`) when missing;
  - loads the sketch with `loadAlgorithm(id)` (below);
  - plain HTML panel, no dependency (fixed top-right, collapsible, styled in a small
    `explorer.css`): two `<input list>` fields backed by `<datalist>` for the algorithm and the
    palette (`own` first), buttons "Random algorithm", "Random palette", "Random both",
    "Algorithm's own palette". Choosing a value (change event, only when it matches a known
    id or name) or clicking a button rewrites the query and reloads. "Random both" picks a palette
    only if the drawn algorithm uses one;
  - the panel's inputs stop `keydown` from reaching the sketch, so typing "s" or a space in a field
    doesn't save or regenerate.
- `vite.config.mts` — small plugin serving `virtual:algorithms`: `{ id, usesPalette }` for every
  `algorithms/*/*.ts` containing `new p5(sketch)` (same rule as `tools/gallery/main.py`); `index.ts`
  → folder name, other files → `<folder>/<file>`. `usesPalette` is true when the file calls
  `getColorPalette`, or imports a helper from `helpers/` that does (the plugin first lists those
  helpers: today `caritas`, `lavita`, `nata`, `orderco`, `sansa`, `tela`, `tratra`; `colorUtils` and
  `index` don't count). One level of imports is enough today. The plugin re-scans on file changes in
  dev (`server.watcher`). Add `explorer.html` to `build.rollupOptions.input` next to `index.html`.
- `helpers/loadAlgorithm.ts` (new, ~15 lines) — `loadAlgorithm(id)`: id → `algorithms/<id>/index.ts`
  or `algorithms/<folder>/<file>.ts` through a lazy `import.meta.glob("../algorithms/*/*.ts")`, so it
  works in `vite build` too. Shared by both pages.
- `main.ts` — keeps its logic (`?algorithm=` in dev, else `CURRENT_ALGORITHM`) but calls
  `loadAlgorithm()` instead of its `@vite-ignore` dynamic import, which only works in dev.
- `helpers/outputPath.ts` — nothing to change: `pageAlgorithm()` already reads `?algorithm=`, so
  `s` / `v` save under the right folder and the algorithm's own palette is found.
- `helpers/colorUtils.ts` (~10 lines) — `getColorPalette()` reads `?palette=` from the URL first:
  a name wins over `COLOR_PALETTE`; `own` skips `COLOR_PALETTE` and returns the algorithm's palette
  (then `default`); absent → current behaviour. `index.html` never passes `?palette=`, so
  `settings.ts` keeps full control there.
- `README.md` / `AGENTS.md` — one line each on `explorer.html` and `?palette=`.

### Who decides what

| | `index.html` (local tests) | `explorer.html` |
|---|---|---|
| Algorithm | `?algorithm=` (dev), else `CURRENT_ALGORITHM` | `?algorithm=`, else random |
| Palette | `COLOR_PALETTE`, else the algorithm's own | `?palette=`, else random; `own` = the algorithm's own |
| Canvas size, `s` / `v` | `settings.ts` | same |

Size: ~250 lines in all, no dependency. Everything explorer-specific sits in new files.

### Known limits

- ~150 sketches have fixed colors on purpose (~118 black and white or grayscale, ~27 hard-coded hex
  colors, ~7 image-based). They are not changed. For them (`usesPalette: false`) the panel disables
  the palette field and buttons and shows "fixed palette"; a random draw picks no palette, and any
  `?palette=` is dropped from the URL. See [fixed-colors-palettes.md](fixed-colors-palettes.md).
- The panel stays outside the canvas, so `s` saves the picture only.

### Working next to another agent

If another agent is using the main tree (for example regenerating the previews with
`scripts/smoke.ts`), work in a git worktree (`.claude/worktrees/explorer`, gitignored) on a branch
`feat/explorer`, with its own `bun install`: its Vite and Playwright then see no file change (no
reload in the middle of a render). Smoke-test only a handful of names, and merge once the other agent
is done. The overlap is limited to `main.ts`, `helpers/colorUtils.ts` and `vite.config.mts`.

## Verification

1. `bun run check` and `bunx tsc --noEmit`.
2. `bun scripts/smoke.ts paper oleone/oleoneMotion order/order3Motion` — `index.html` unchanged.
3. `bun run dev`, open `/explorer.html` several times:
   - a different algorithm and palette each time, and the URL updated;
   - typing in a field filters the list, picking a value reloads;
   - "s" or a space typed in a field doesn't trigger the sketch;
   - `?palette=own` gives the algorithm's palette, and `s` saves to `output/<folder>/`;
   - a fixed-palette sketch (`linetextures`, `nodines`) shows "fixed palette" with the field
     disabled; a helper-based one (`tratrab`) keeps it enabled.

   Check with Playwright (screenshot of `/explorer.html?algorithm=paper&palette=bauhaus`).
4. `bun run build && bun run preview`: `/explorer.html` and `/` both work outside dev.
5. With `CURRENT_ALGORITHM` and `COLOR_PALETTE` edited in `settings.ts`: `/` shows the hand-picked
   sketch and palette; `/explorer.html?palette=own` shows the algorithm's own palette, not
   `COLOR_PALETTE`.
