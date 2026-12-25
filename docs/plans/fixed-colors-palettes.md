# Palettes for fixed-color sketches

Status: todo

## Context

About 150 sketches don't call `getColorPalette()`, so their colors can't be changed (by
`COLOR_PALETTE` or by the [explorer page](explorer-page.md)). Most of them are black and white or
grayscale on purpose (~118) or image-based (~7), and stay as they are. About 27 have a few hard-coded
hex colors instead, for example `nodines` (background `#61C2C9`, accent `#9AE32E`) and `gridop`
(background `#80ff00`).

## Approach

Case by case, only for the sketches with hard-coded hex colors, and only where swapping colors makes
sense (each color often has a role: background, accent):

- move the original colors to `data/palettes/<folder>.ts` under the algorithm's id;
- read them with `getColorPalette()` in setup, and pick by index where a color has a fixed role, so
  the default picture stays identical;
- leave black-and-white, grayscale and image-based sketches alone.

To list the candidates: entry files (`new p5(sketch)`) that don't contain `getColorPalette`, don't
import a helper that calls it, and contain `"#rrggbb"` literals.

## Verification

- For each sketch changed, render before and after with a fixed-seed `Math.random` (see "Checking a
  change" in `AGENTS.md`) and compare the PNGs: the default picture must not change.
- `bun scripts/smoke.ts <names>` on the sketches changed only.
- With the explorer page, those sketches now have the palette field enabled.
