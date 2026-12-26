# Animated variants for more algorithms

Status: todo

## Context

18 algorithms have an animated variant (`<folder>/<folder>Motion.ts`: spiral, order3, forms, montains…). About 90 more already move, or draw over several frames. About 820 are static, so `v` (an 8-second MP4) records a still picture for them. The goal: add motion variants in batches, starting with the ones that are cheap to write and look best moving, and write down which families will not get one, so nobody sorts them again.

The 28 gallery sheets were sorted (`docs/gallery/`) and the candidates' code read; the batches below come from scores: ease 1-3 and interest 1-3.

## Approach: one variant

Start from `algorithms/spiral/spiralMotion.ts`, the reference variant:

1. New file `algorithms/<folder>/<folder>Motion.ts`, a copy of `index.ts`. Never import from `index.ts`: it starts its own sketch with `new p5(sketch)`.
2. Split `generate()` into `build()`, which spends every `random()` call once and stores the shapes (angles, radii, colours, noise offsets) in arrays, and `p.draw`, which redraws the shapes from those arrays plus a time term and makes no random calls. Where the picture is complex, re-seeding with `p.randomSeed(seed)` at the start of every frame is an acceptable shortcut, as long as time is added only after the random draws.
3. Time comes from `p.millis() / 1000`, which `helpers/recordAnimation.ts` pins while recording, so the MP4 has the same motion on any machine. Use `p.pixelDensity(1)` and `p.frameRate(30)`, as in spiralMotion.
4. The kind of motion is chosen per algorithm:
   - **Seamless loop** for rotations, phases and pulses: the period is 8 s (the MP4's length) and every speed is a whole number of turns per period. A ring with N-fold symmetry only needs to turn by 2π/N in one period.
   - **Free drift** for noise fields (mountain2, horizontes, fieldop): time becomes a third noise coordinate. If a loop is easy to get, move the noise sample along a circle instead: `noise(x, y, r·cos φ, r·sin φ)`, or the 3D form.
5. Shared helper (new, because several variants need it): `helpers/loopTime.ts`, exported from `helpers/index.ts`, with `loopPhase(p, seconds = 8)` (0 to 2π) and `loopNoise(...)` (a circular path in `simplexNoise`). Reuse the existing `simplexNoise` and `boxRenderer`.
6. Heavy 3D (cubegrid, citys, fachada, escaleritas, starmod): build the geometry once with `p.buildGeometry` in `build()`, and only move the camera or the model in `draw`.
7. `generateFn` re-runs `build()` with a new seed. `algorithmName: "<folder>/<folder>Motion"`. The palette falls back to the folder's own one in `data/palettes/<folder>.ts`, so no palette change is needed.
8. Each variant should keep at least 30 fps at 1500 x 960. If it cannot, lower the sampling (vertex step, subdivision cap) rather than drop the variant.

## Batches (in order)

**Batch 1: rotations and existing angles (ease 3, interest 3)**
| id | motion |
|---|---|
| circulosdentrocirculos2 | each ring's `ang` + t·speed_i, the direction alternating from ring to ring (loop) |
| circulosdentrocirculos | same, rings turning against each other (loop) |
| spiral2 | each disc spins (a1/a2 + t·speed), the colour index slides (loop) |
| vavo | time in the 3rd `simplexNoise` argument of the jacks' rotations: a tumbling wave (loop through a circle) |
| nomaten | the 3 additive ray rings turn in opposite directions (loop) |
| el_arlequin_y_la_zebra | the bulge exponent breathes, plus a twist that fades with distance (loop) |
| fachada | rotation of the facade, already built with `buildGeometry` (loop) |
| linesspacerects | replace the fake `time = random()` with real time, geometry cached (loop) |

**Batch 2: noise and phase (ease 3, interest 3)**
tennis (wind in the grid of rectangles; cache the jitter, since `drawGrid` re-seeds), mountain2, horizontes (step `j` by 3-4), ostracity (fans spin), neonlights2017 (bands slide down the tube), neoncircles (rings spin; replace `p.filter(BLUR)` with a `ctx.filter`/`shadowBlur` pass).

**Batch 3: quick wins (ease 3, interest 2)**
arcos, arcss, consta, discos, opop, op, patio, plasma, taptap, puntas, gricula (cap `c1`/`c2`), gusanos, sand.

**Batch 4: worth it, but needs performance work (ease 2, interest 3)**
cubegrid, citys, cilindros, escaleritas, starmod, ttttt (cap the subdivisions around 10k), fieldop (fewer noise samples), repasador *or* toalla (one of the two meshes, sampled every 3-4 px), nu_moire (bake the grain once).

Later, if wanted: amoaluciana, cubenoises, circnoi, sheldon, spacee, violetica, telfi, popo, dricula, gridscircles, nu_spiralquads, nu_truchet, petalos.

## Not animated

These families get no motion variant; do not sort them again:
- Pixels, grain, watercolour, layered painting (`loadPixels`, `drawingContext` dots, `createGraphics` stacks): acid, bluurrr, dondon*, magik2-5, naif*, sogri*, texturas*, venas*, nu_marbling, nu_turing, nu_dither, nu_pixelsort…
- Simulations and slow accumulation, whose interest is the end state: nu_dla, nu_growth, nu_cracks, nu_rivers, nu_physarum, pelotas, the lavita family…
- Figurative scenes and text: caritas*, cuerpos, persons02/03, nu_ukiyo, nu_word, tokioo, sol…
- Dense subdivisions and collages whose interest is fine detail: quadis*, qqqud*, mosaic*, buibui*, carto*, subdivisionrect…
- Trees, fur and hair: arbolito*, arboles, bolaspeludas…

## Critical files

- New: `algorithms/<folder>/<folder>Motion.ts` (one per id), `helpers/loopTime.ts`
- Changed: `helpers/index.ts` (export), `scripts/smoke-results.json`, `docs/gallery/*`
- Reference: `algorithms/spiral/spiralMotion.ts`, `helpers/recordAnimation.ts`, `helpers/simplexNoise` (via `helpers/index.ts`)

## Verification (per batch)

- `bun run fix` then `bun run check`.
- `bun scripts/smoke.ts <folder>/<folder>Motion ...` on the new ids only (or `--changed`). Look at the thumbnails in `output/_smoke/`.
- Open `/dev.html?algorithm=<folder>/<folder>Motion&seed=<n>`. Check that it moves smoothly, at about 30 fps (p5's `frameRate()` in the console), and that Space gives a new picture.
- For a loop variant: press `v`, then play the MP4 on repeat; there should be no jump at the seam.
- After each batch: `uv run --project tools tools/gallery/main.py`, then one commit per batch, `smoke-results.json` included (`feat: animate <ids>`).

Tick off each id as it lands; delete this plan when the four batches are done.
