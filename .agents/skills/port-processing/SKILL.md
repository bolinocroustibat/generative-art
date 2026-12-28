---
name: port-processing
description: Use when porting a Processing sketch to p5.js WEBGL, or when a sketch is off-center, too small, or stuck at the bottom because of camera, ortho, or Y-axis differences.
---

# Processing to p5.js WEBGL

Processing puts the origin at the top-left and +Y goes down. Fixed multipliers (`width * 1.0`, camera z of `-1000`) work there.

p5.js WEBGL puts the origin at the center and +Y goes up. Scale positions and sizes from the canvas. The canvas is already centered; do not add `width / 2`, `height / 2`.

## Camera

Orthographic projection with an explicit box. Move the camera up to compensate for the flipped Y axis, and scale its distance with the canvas.

```typescript
const zoom = 1.2
p.ortho(
	(-p.width / 2) * zoom,
	(p.width / 2) * zoom,
	(-p.height / 2) * zoom,
	(p.height / 2) * zoom,
	0,
	p.max(p.width, p.height) * 4,
)

const size = p.max(p.width, p.height)
p.translate(0, -p.height * 0.25, -size * 1.5)
```

Replace Processing's fixed multipliers with `size * multiplier`. Skip geometry below a canvas-relative threshold (`size * 0.1`) instead of a pixel constant. Initial object size is typically `size * 1.5`.

Create the canvas with `p.WEBGL`. p5.js `smooth()` takes no sample-count argument, so drop Processing's `smooth(8)`.

## When the picture is wrong

- Pattern sits at the bottom: add a vertical offset, `p.translate(0, -p.height * 0.25, z)`.
- Pattern is too small or too large: drive every size from `const size = p.max(p.width, p.height)`.
- Pattern is off-center: leave the origin at `(0, 0, z)`.

## 2D or 3D

A sketch that uses `size(w, h)` or `P2D` keeps the Processing origin: create the canvas with `p.P2D` (see `algorithms/oleone/index.ts`) and keep its coordinates. Only `P3D` sketches use `p.WEBGL` and the camera recipe above (see `algorithms/planetes/index.ts`).

Processing sketches have a fixed size (often 960×960). Ports take the size from `getCanvasDimensions(p)`. Express pixel constants relative to `p.width`, `p.height`, or `p.min(p.width, p.height)` so the piece fills any canvas.

## Palette

Replace `int colors[] = {#...}` with the active palette:

- Write the sketch's palettes to `data/palettes/algorithms/<piece>.ts`. The key is the target name: the active `int colors[]` goes under `<piece>`. A variant file `<piece>/<variant>.ts` uses the key `<variant>` in the same piece file. Each commented-out `//int colors[]` goes to `data/palettes/alternatives.ts` as the next `alt_<N>`, unless an identical palette is already in `data/palettes/` (`bun run check` refuses `<piece>_alt<N>` keys).

  ```typescript
  export default {
  	piece: ["#043387", "#0199DC"],
  } satisfies Record<string, string[]>
  ```

- Do not register a new palette file anywhere: `helpers/palettes.ts` loads every file of `data/palettes/` on its own.
- In the sketch, read colors from `getColorPalette()` in setup and pick with `getRandomColor(p, colors)` or `colors[i % colors.length]`. A palette may have fewer colors than the original: never index past its length.
- A sketch that builds its colors in code (HSB, fixed `color(...)` values) keeps them and gets no palette file.

## Keys and saving

Drop `saveFrame`, `keyPressed` save handlers, and `noLoop` toggles. Use `setupKeyboardControls(p, { generateFn, algorithmName })`, where space regenerates with a new seed and `s` saves. Keep `p.randomSeed(seed)` and `p.noiseSeed(seed)` at the top of `generate()`.

## Noise

toxiclibs `SimplexNoise.noise(x, y[, z[, w]])` becomes `simplexNoise(...)` from `helpers` (same values, range [-1, 1]). Processing `noise()` maps to `p.noise()`.

## Shaders

Copy the sketch's `data/*.glsl` next to the port as `<name>.frag` (a `.glsl` is shader source, not a `.pde`) and import it with `?raw`. Then use the helpers:

```typescript
import { applyProcessingFilter, createProcessingFilter } from "../../helpers"
import postSource from "./post.frag?raw"

const post = createProcessingFilter(p, postSource) // in setup
applyProcessingFilter(p, post) // where the sketch called filter(post)
```

The helper renames `texture`, `texOffset`, `vertTexCoord` and `vertColor`. WebGL GLSL is strict, so fix the shader source by hand where needed: float literals (`200` becomes `200.0`, `1-x` becomes `1.0-x`) and no implicit int-to-float conversion. Shaders that are not `filter()` passes (`shader(s)` on geometry) need p5's `createShader` with their own vertex shader.

## Checks

```bash
bunx biome check --write algorithms/<piece> data/palettes/algorithms/<piece>.ts
bunx tsc --noEmit -p .        # helpers/canvasDimensions.ts and helpers/saveImage.ts already have 2 errors; nothing else should fail
bun scripts/smoke.ts <piece>   # headless render; thumbnail in output/_smoke/<piece>.png
```

## Progressive rendering

If a still takes too long for one frame, draw it over several frames in `p.draw` like the original. Set `canvas.dataset.done = "false"` when `generate()` starts, and `"true"` plus `p.noLoop()` when it is finished (see `algorithms/arbolito/index.ts`). `scripts/smoke.ts` waits for that flag, up to `SMOKE_MAX_WAIT_MS` (5 min by default).
